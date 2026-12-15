import { errorResponse } from "@/server/errors/errorResponse";
import { getVisitorStats, trackVisitor } from "@/server/visitors/visitorService";
import { serverErrorResponse } from "@/server/errors/serverErrorResponse";
import { NextRequest, NextResponse } from "next/server";
import type { GetVisitorStatsResponse, TrackVisitorResponse } from "@/types/api/visitor";

import { getVisitorDay } from "@/lib/utils/visitorAttribution";
import { trackVisitorRequestSchema } from "@/lib/zod/visitor";

export async function POST(req: NextRequest) {
  try {
    const { date: today, expires } = getVisitorDay();
    const hasVisited = req.cookies.get("visited");

    if (hasVisited) {
      const stats = await getVisitorStats(today);
      return NextResponse.json<TrackVisitorResponse>({ ...stats, counted: false });
    }

    const raw = await req.text();
    let input: unknown = {};
    try {
      input = raw ? JSON.parse(raw) : {};
    } catch {
      return errorResponse("INVALID_REQUEST", { message: "유효한 JSON을 입력해주세요." });
    }
    const parsed = trackVisitorRequestSchema.safeParse(input);
    if (!parsed.success) {
      return errorResponse("INVALID_REQUEST", { message: "유입 정보를 확인해주세요." });
    }
    const result = await trackVisitor(parsed.data, req.nextUrl.origin, today);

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
    return serverErrorResponse(error, { context: "Visitor tracking error:" });
  }
}

export async function GET() {
  try {
    const stats = await getVisitorStats();
    return NextResponse.json<GetVisitorStatsResponse>(stats);
  } catch (error) {
    return serverErrorResponse(error, { context: "Failed to get visitor stats:" });
  }
}
