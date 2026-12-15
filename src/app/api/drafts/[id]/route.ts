import { requireUser } from "@/server/auth";
import { draftErrorResponse } from "@/server/errors/draftErrorResponse";
import { errorResponse } from "@/server/errors/errorResponse";
import { toDraftResponse } from "@/lib/serializers/responses";
import type { DraftIdRequest } from "@/types/api/draft";
import { parseApiRequest } from "@/lib/zod/request";
import { deleteDraftSchema, draftIdSchema } from "@/lib/zod/draft";
import { NextRequest, NextResponse } from "next/server";
import { getAuthSession } from "@/lib/services/authService";
import { getDraft, deleteDraft } from "@/server/drafts/draftService";

export async function GET(_req: NextRequest, { params }: { params: Promise<DraftIdRequest> }) {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireUser(email);
    const path = draftIdSchema.safeParse(await params);
    if (!path.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 초안 ID입니다." });
    }
    const { id } = path.data;
    const post = await getDraft(id, email);
    return NextResponse.json(toDraftResponse(post), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return draftErrorResponse(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<DraftIdRequest> }) {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireUser(email);
    const parsed = await parseApiRequest(req, deleteDraftSchema);
    if (!parsed.success) return parsed.response;
    const path = draftIdSchema.safeParse(await params);
    if (!path.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 초안 ID입니다." });
    }
    const { id } = path.data;
    await deleteDraft(id, parsed.data, email);
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return draftErrorResponse(error);
  }
}
