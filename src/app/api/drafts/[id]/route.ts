import { requireAdmin } from "@/server/auth";
import { draftErrorResponse } from "@/server/errors/draftErrorResponse";
import { errorResponse } from "@/server/errors/errorResponse";
import { toDraftResponse } from "@/lib/serializers/responses";
import type { DraftIdRequest } from "@/types/api/draft";
import { parseApiRequest } from "@/lib/zod/request";
import { deleteDraftSchema, draftIdSchema } from "@/lib/zod/draft";
import { NextRequest, NextResponse } from "next/server";
import { getAuthSession } from "@/server/auth/session";
import { getDraft, deleteDraft } from "@/server/drafts/draftService";

interface DraftRouteContext {
  params: Promise<DraftIdRequest>;
}

export async function GET(_req: NextRequest, { params }: DraftRouteContext) {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireAdmin(email);
    const parsedParams = draftIdSchema.safeParse(await params);
    if (!parsedParams.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 초안 ID입니다." });
    }
    const { id } = parsedParams.data;
    const post = await getDraft(id, email);
    return NextResponse.json(toDraftResponse(post), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return draftErrorResponse(error);
  }
}

export async function DELETE(req: NextRequest, { params }: DraftRouteContext) {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireAdmin(email);
    const parsedBody = await parseApiRequest(req, deleteDraftSchema);
    if (!parsedBody.success) return parsedBody.response;
    const parsedParams = draftIdSchema.safeParse(await params);
    if (!parsedParams.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 초안 ID입니다." });
    }
    const { id } = parsedParams.data;
    await deleteDraft(id, parsedBody.data, email);
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return draftErrorResponse(error);
  }
}
