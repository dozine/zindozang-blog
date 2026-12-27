import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";

import { errorResponse } from "@/server/errors/errorResponse";
import { serverErrorResponse } from "@/server/errors/serverErrorResponse";

import { listTags, createTag, DuplicateTagError } from "@/server/tags/tagService";

import { toTagResponse, toTagWithPostCountResponse } from "@/lib/serializers/responses";

import { parseApiRequest } from "@/lib/zod/request";
import { createTagSchema } from "@/lib/zod/tag";

export async function GET(_request: NextRequest) {
  try {
    const tags = await listTags();

    const data = tags.map(toTagWithPostCountResponse);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return serverErrorResponse(error, { context: "태그 조회 오류:" });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;
    requireAdmin(userEmail);

    const parsedBody = await parseApiRequest(request, createTagSchema);
    if (!parsedBody.success) {
      return parsedBody.response;
    }

    const tag = await createTag(parsedBody.data, userEmail);

    const data = toTagResponse(tag);
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    if (error instanceof DuplicateTagError) {
      return errorResponse("TAG_ALREADY_EXISTS", {
        data: { existingTag: toTagResponse(error.existingTag) },
      });
    }

    return serverErrorResponse(error, {
      context: "태그 생성 오류:",
      prismaErrors: { P2002: "TAG_ALREADY_EXISTS" },
    });
  }
}
