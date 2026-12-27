import { NextRequest, NextResponse } from "next/server";

import { errorResponse } from "@/server/errors/errorResponse";
import { ServerError } from "@/server/errors/serverError";

import { getVisitorStats, trackVisitor } from "@/server/visitors/visitorService";

import { trackVisitorRequestSchema } from "@/lib/zod/visitor";

import { getVisitorDay } from "@/lib/utils/visitorAttribution";

import type { GetVisitorStatsResponse, TrackVisitorResponse } from "@/types/api/visitor";

export async function GET() {
  try {
    const stats = await getVisitorStats();

    const data: GetVisitorStatsResponse = stats;
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    console.error("방문자 통계 조회 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { date: today, expires } = getVisitorDay();
    const hasVisited = request.cookies.get("visited");

    if (hasVisited) {
      const stats = await getVisitorStats(today);
      const data: TrackVisitorResponse = { ...stats, counted: false };
      return NextResponse.json(data, { status: 200 });
    }

    // 방문 기록은 빈 본문도 허용하므로 JSON을 직접 읽는다.
    const raw = await request.text();
    let input: unknown = {};
    try {
      input = raw ? JSON.parse(raw) : {};
    } catch {
      return errorResponse("INVALID_REQUEST", { message: "유효한 JSON을 입력해주세요." });
    }
    const parsedBody = trackVisitorRequestSchema.safeParse(input);
    if (!parsedBody.success) {
      return errorResponse("INVALID_REQUEST", { message: "유입 정보를 확인해주세요." });
    }

    const result = await trackVisitor(parsedBody.data, request.nextUrl.origin, today);

    const data: TrackVisitorResponse = result;
    const response = NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
    response.cookies.set("visited", "true", {
      expires,
      path: "/",
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });

    return response;
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }
    console.error("방문 기록 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}
