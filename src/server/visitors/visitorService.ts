import { trackVisitorRequestSchema } from "@/lib/zod/visitor";
import { ServerError } from "@/server/errors/serverError";
import {
  findVisitorsByDate,
  findVisitorsInRange,
  findVisitorSources,
  findVisitorLandingPages,
  sumAttributedVisitors,
  findSiteStats,
  incrementDailyVisitors,
  incrementTotalVisitors,
  incrementVisitorAttribution,
} from "./visitorRepository";
import prisma from "@/lib/db/prisma";
import { getVisitorDay, normalizeVisitorAttribution } from "@/lib/utils/visitorAttribution";
import type {
  GetVisitorStatsResponse,
  TrackVisitorRequest,
  TrackVisitorResponse,
} from "@/types/api/visitor";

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
  const [todayVisitor, siteStats] = await Promise.all([findVisitorsByDate(date), findSiteStats()]);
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
  const parsed = trackVisitorRequestSchema.safeParse(input);
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");

  const attribution = normalizeVisitorAttribution(parsed.data, origin);
  const result: TrackVisitorResponse = await withRetry(() =>
    prisma.$transaction(async (tx) => {
      const todayVisitor = await incrementDailyVisitors(tx, today);
      const siteStats = await incrementTotalVisitors(tx);
      await incrementVisitorAttribution(tx, today, attribution);

      return {
        todayVisitors: todayVisitor.count,
        totalVisitors: siteStats.totalVisitors,
        counted: true,
      };
    })
  );

  return result;
}

export async function getVisitorPeriodStats(startDate: string, endDate: string) {
  const [visitors, sources, landingPages, attributionTotal] = await Promise.all([
    findVisitorsInRange(startDate, endDate),
    findVisitorSources(startDate, endDate),
    findVisitorLandingPages(startDate, endDate),
    sumAttributedVisitors(startDate, endDate),
  ]);
  return {
    visitors,
    sources: sources.map((row) => ({ source: row.source, count: row._sum.count ?? 0 })),
    landingPages: landingPages.map((row) => ({
      landingPath: row.landingPath,
      count: row._sum.count ?? 0,
    })),
    trackedEntries: attributionTotal._sum.count ?? 0,
  };
}
