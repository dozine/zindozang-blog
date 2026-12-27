import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";

import { errorResponse } from "@/server/errors/errorResponse";
import { ServerError } from "@/server/errors/serverError";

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
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    console.error("태그 조회 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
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

    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return errorResponse("TAG_ALREADY_EXISTS");
      }
    }

    console.error("태그 생성 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}
