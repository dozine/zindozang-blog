import { requireAdmin } from "@/server/auth";
import { draftErrorResponse } from "@/server/errors/draftErrorResponse";
import { errorResponse } from "@/server/errors/errorResponse";
import type { DraftIdRequest } from "@/types/api/draft";
import { NextRequest, NextResponse } from "next/server";
import { getAuthSession } from "@/server/auth/session";
import { parseApiRequest } from "@/lib/zod/request";
import { publishDraftSchema, draftIdSchema } from "@/lib/zod/draft";
import { publishDraft } from "@/server/drafts/draftService";
import { toPostResponse } from "@/lib/serializers/responses";

interface DraftRouteContext {
  params: Promise<DraftIdRequest>;
}

export async function POST(req: NextRequest, { params }: DraftRouteContext) {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireAdmin(email);
    const parsedBody = await parseApiRequest(req, publishDraftSchema);
    if (!parsedBody.success) return parsedBody.response;
    const parsedParams = draftIdSchema.safeParse(await params);
    if (!parsedParams.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 초안 ID입니다." });
    }
    const { id } = parsedParams.data;
    const post = await publishDraft(id, parsedBody.data, email);
    return NextResponse.json(toPostResponse(post));
  } catch (error) {
    return draftErrorResponse(error);
  }
}
