import prisma from "@/lib/db/prisma";
import { getVisitorDay, normalizeVisitorAttribution } from "@/lib/utils/visitorAttribution";
import type {
  GetVisitorStatsResponse,
  TrackVisitorRequest,
  TrackVisitorResponse,
} from "@/types/api/visitor";

const SITE_STATS_ID = "main";

async function withRetry<T>(fn: () => Promise<T>, retries = 3): Promise<T> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2034" &&
        i < retries - 1
      ) {
        await new Promise((res) => setTimeout(res, 50 * (i + 1)));
        continue;
      }
      throw error;
    }
  }
  throw new Error("Max retries exceeded");
}

export async function getVisitorStats(
  date = getVisitorDay().date
): Promise<GetVisitorStatsResponse> {
  const [todayVisitor, siteStats] = await Promise.all([
    prisma.visitor.findUnique({ where: { date } }),
    prisma.siteStats.findUnique({ where: { id: SITE_STATS_ID } }),
  ]);
  return {
    todayVisitors: todayVisitor?.count || 0,
    totalVisitors: siteStats?.totalVisitors || 0,
  };
}

export async function trackVisitor(
  input: TrackVisitorRequest,
  origin: string,
  today = getVisitorDay().date
): Promise<TrackVisitorResponse> {
  const attribution = normalizeVisitorAttribution(input, origin);
  const result: TrackVisitorResponse = await withRetry(() =>
    prisma.$transaction(async (tx) => {
      const todayVisitor = await tx.visitor.upsert({
        where: { date: today },
        update: { count: { increment: 1 } },
        create: { date: today, count: 1 },
      });

      const siteStats = await tx.siteStats.upsert({
        where: { id: SITE_STATS_ID },
        update: { totalVisitors: { increment: 1 } },
        create: { id: SITE_STATS_ID, totalVisitors: 1 },
      });

      await tx.visitorAttribution.upsert({
        where: { date_source_landingPath: { date: today, ...attribution } },
        update: { count: { increment: 1 } },
        create: { date: today, ...attribution, count: 1 },
      });

      return {
        todayVisitors: todayVisitor.count,
        totalVisitors: siteStats.totalVisitors,
        counted: true,
      };
    })
  );

  return result;
}
