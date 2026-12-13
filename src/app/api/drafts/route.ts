import { draftError } from "@/lib/api/draftError";
import { errorResponse } from "@/lib/api/errors";
import { toDraftResponse } from "@/lib/serializers/responses";
import { NextRequest, NextResponse } from "next/server";
import { getAuthSession } from "@/lib/services/authService";
import { parseApiRequest } from "@/lib/zod/request";
import { saveDraftSchema } from "@/lib/zod/draft";
import { listDrafts, saveDraft } from "@/server/drafts/draftService";

export async function GET() {
  try {
    const email = (await getAuthSession())?.user?.email;
    if (!email) return errorResponse("UNAUTHORIZED");
    const posts = await listDrafts(email);
    return NextResponse.json(posts.map(toDraftResponse), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return draftError(error);
  }
}
export async function POST(req: NextRequest) {
  try {
    const email = (await getAuthSession())?.user?.email;
    if (!email) return errorResponse("UNAUTHORIZED");
    const parsed = await parseApiRequest(req, saveDraftSchema);
    if (!parsed.success) return parsed.response;
    const post = await saveDraft(parsed.data, email);
    return NextResponse.json(toDraftResponse(post), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return draftError(error);
  }
}
