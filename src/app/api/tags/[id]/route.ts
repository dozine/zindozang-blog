import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";

import { errorResponse } from "@/server/errors/errorResponse";
import { ServerError } from "@/server/errors/serverError";

import { getTag, deleteTag } from "@/server/tags/tagService";

import { toTagDetailResponse } from "@/lib/serializers/responses";

import { tagByIdSchema } from "@/lib/zod/tag";

import type { TagByIdRequest } from "@/types/api/tag";

interface TagRouteContext {
  params: Promise<TagByIdRequest>;
}

export async function GET(_request: NextRequest, { params }: TagRouteContext) {
  try {
    const parsedParams = tagByIdSchema.safeParse(await params);
    if (!parsedParams.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 태그 ID입니다." });
    }

    const tag = await getTag(parsedParams.data.id);

    const data = toTagDetailResponse(tag);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    console.error("태그 조회 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}

export async function DELETE(_request: NextRequest, { params }: TagRouteContext) {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;
    requireAdmin(userEmail);

    const parsedParams = tagByIdSchema.safeParse(await params);
    if (!parsedParams.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 태그 ID입니다." });
    }

    await deleteTag(parsedParams.data.id, userEmail);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return errorResponse("TAG_NOT_FOUND");
      }
    }

    console.error("태그 삭제 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}
