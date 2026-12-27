import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";

import { draftErrorResponse } from "@/server/errors/draftErrorResponse";
import { errorResponse } from "@/server/errors/errorResponse";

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
    return draftErrorResponse(error);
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

    const data = { success: true };
    return NextResponse.json(data, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return draftErrorResponse(error);
  }
}
