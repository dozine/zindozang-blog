import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";

import { errorResponse } from "@/server/errors/errorResponse";
import { ServerError } from "@/server/errors/serverError";

import { getDraft, deleteDraft } from "@/server/drafts/draftService";

import { toDraftResponse } from "@/lib/serializers/responses";

import { deleteDraftSchema, draftIdSchema } from "@/lib/zod/draft";
import { parseApiRequest } from "@/lib/zod/request";

import type { DraftIdRequest } from "@/types/api/draft";

interface DraftRouteContext {
  params: Promise<DraftIdRequest>;
}

export async function GET(_request: NextRequest, { params }: DraftRouteContext) {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;
    requireAdmin(userEmail);

    const parsedParams = draftIdSchema.safeParse(await params);
    if (!parsedParams.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 초안 ID입니다." });
    }

    const draft = await getDraft(parsedParams.data.id, userEmail);

    const data = toDraftResponse(draft);
    return NextResponse.json(data, { status: 200, headers: { "Cache-Control": "no-store" } });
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

    console.error("초안 조회 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}

export async function DELETE(request: NextRequest, { params }: DraftRouteContext) {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;
    requireAdmin(userEmail);

    const parsedParams = draftIdSchema.safeParse(await params);
    if (!parsedParams.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 초안 ID입니다." });
    }

    const parsedBody = await parseApiRequest(request, deleteDraftSchema);
    if (!parsedBody.success) {
      return parsedBody.response;
    }

    await deleteDraft(parsedParams.data.id, parsedBody.data, userEmail);

    return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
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

    console.error("초안 삭제 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}
