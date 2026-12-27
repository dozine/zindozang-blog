import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";

import { errorResponse } from "@/server/errors/errorResponse";
import { ServerError } from "@/server/errors/serverError";

import { listDrafts, saveDraft } from "@/server/drafts/draftService";

import { toDraftResponse } from "@/lib/serializers/responses";

import { saveDraftSchema } from "@/lib/zod/draft";
import { parseApiRequest } from "@/lib/zod/request";

export async function GET() {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;
    requireAdmin(userEmail);

    const drafts = await listDrafts(userEmail);

    const data = drafts.map(toDraftResponse);
    return NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return errorResponse("POST_ALREADY_EXISTS");
      }
      if (error.code === "P2034") {
        return errorResponse("DRAFT_CONFLICT");
      }
    }

    console.error("초안 목록 조회 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;
    requireAdmin(userEmail);

    const parsedBody = await parseApiRequest(request, saveDraftSchema);
    if (!parsedBody.success) {
      return parsedBody.response;
    }

    const draft = await saveDraft(parsedBody.data, userEmail);

    const data = toDraftResponse(draft);
    return NextResponse.json(data, {
      status: parsedBody.data.id ? 200 : 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return errorResponse("POST_ALREADY_EXISTS");
      }
      if (error.code === "P2034") {
        return errorResponse("DRAFT_CONFLICT");
      }
    }

    console.error("초안 저장 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}
