import { requireUser } from "@/server/auth";
import { draftErrorResponse } from "@/server/errors/draftErrorResponse";
import { errorResponse } from "@/server/errors/errorResponse";
import type { DraftIdRequest } from "@/types/api/draft";
import { NextRequest, NextResponse } from "next/server";
import { getAuthSession } from "@/lib/services/authService";
import { parseApiRequest } from "@/lib/zod/request";
import { publishDraftSchema, draftIdSchema } from "@/lib/zod/draft";
import { publishDraft } from "@/server/drafts/draftService";
import { toPostResponse } from "@/lib/serializers/responses";

export async function POST(req: NextRequest, { params }: { params: Promise<DraftIdRequest> }) {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireUser(email);
    const parsed = await parseApiRequest(req, publishDraftSchema);
    if (!parsed.success) return parsed.response;
    const path = draftIdSchema.safeParse(await params);
    if (!path.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 초안 ID입니다." });
    }
    const { id } = path.data;
    const post = await publishDraft(id, parsed.data, email);
    return NextResponse.json(toPostResponse(post));
  } catch (error) {
    return draftErrorResponse(error);
  }
}
