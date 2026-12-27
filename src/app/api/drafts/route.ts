import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";

import { draftErrorResponse } from "@/server/errors/draftErrorResponse";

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
    return draftErrorResponse(error);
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
    return draftErrorResponse(error);
  }
}
