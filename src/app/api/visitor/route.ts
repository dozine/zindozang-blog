import prisma from "@/lib/db/prisma";
import { NextRequest, NextResponse } from "next/server";
import type { GetVisitorStatsResponse, TrackVisitorResponse } from "@/types/api/visitor";

import { getVisitorDay, normalizeVisitorAttribution } from "@/lib/utils/visitorAttribution";
import { trackVisitorRequestSchema } from "@/lib/zod/visitor";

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

export async function POST(req: NextRequest) {
  try {
    const { date: today, expires } = getVisitorDay();
    const hasVisited = req.cookies.get("visited");

    if (hasVisited) {
      const [todayVisitor, siteStats] = await Promise.all([
        prisma.visitor.findUnique({ where: { date: today } }),
        prisma.siteStats.findUnique({ where: { id: SITE_STATS_ID } }),
      ]);

      return NextResponse.json<TrackVisitorResponse>({
        todayVisitors: todayVisitor?.count || 0,
        totalVisitors: siteStats?.totalVisitors || 0,
        counted: false,
      });
    }

    const raw = await req.text();
    let input: unknown = {};
    try {
      input = raw ? JSON.parse(raw) : {};
    } catch {
      return NextResponse.json({ message: "유효한 JSON을 입력해주세요." }, { status: 400 });
    }
    const parsed = trackVisitorRequestSchema.safeParse(input);
    if (!parsed.success) {
      return NextResponse.json({ message: "유입 정보를 확인해주세요." }, { status: 400 });
    }
    const attribution = normalizeVisitorAttribution(parsed.data, req.nextUrl.origin);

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

    const response = NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set("visited", "true", {
      expires,
      path: "/",
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });

    return response;
  } catch (error) {
    console.error("Visitor tracking error:", error);
    return NextResponse.json({ error: "Failed to track visitor" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const { date: today } = getVisitorDay();

    const [todayVisitor, siteStats] = await Promise.all([
      prisma.visitor.findUnique({ where: { date: today } }),
      prisma.siteStats.findUnique({ where: { id: SITE_STATS_ID } }),
    ]);

    return NextResponse.json<GetVisitorStatsResponse>({
      todayVisitors: todayVisitor?.count || 0,
      totalVisitors: siteStats?.totalVisitors || 0,
    });
  } catch (error) {
    console.error("Failed to get visitor stats:", error);
    return NextResponse.json({ error: "Failed to get stats" }, { status: 500 });
  }
}
