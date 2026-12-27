import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";

import { errorResponse } from "@/server/errors/errorResponse";
import { serverErrorResponse } from "@/server/errors/serverErrorResponse";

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
    return serverErrorResponse(error, { context: "태그 조회 오류:" });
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

    const data = { message: "태그가 삭제되었습니다." };
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return serverErrorResponse(error, {
      context: "태그 삭제 오류:",
      prismaErrors: { P2025: "TAG_NOT_FOUND" },
    });
  }
}
