import { errorResponse } from "@/server/errors/errorResponse";
import { serverErrorResponse } from "@/server/errors/serverErrorResponse";
import { tagByIdSchema } from "@/lib/zod/tag";
import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";
import { getTag, deleteTag } from "@/server/tags/tagService";
import { toTagDetailResponse } from "@/lib/serializers/responses";
import type { TagByIdRequest } from "@/types/api/tag";
import { NextRequest, NextResponse } from "next/server";

interface TagRouteContext {
  params: Promise<TagByIdRequest>;
}

export async function GET(_req: NextRequest, { params }: TagRouteContext) {
  const { id } = await params;
  if (!tagByIdSchema.safeParse({ id }).success) {
    return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 태그 ID입니다." });
  }
  try {
    const tag = await getTag(id);

    return NextResponse.json(toTagDetailResponse(tag), { status: 200 });
  } catch (error) {
    return serverErrorResponse(error, { context: "태그 조회 중 오류 발생:" });
  }
}

// DELETE: 태그 삭제
export async function DELETE(_req: NextRequest, { params }: TagRouteContext) {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireAdmin(email);

    const { id } = await params;
    if (!tagByIdSchema.safeParse({ id }).success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 태그 ID입니다." });
    }
    await deleteTag(id, email);

    return NextResponse.json({ message: "태그가 삭제되었습니다." }, { status: 200 });
  } catch (error) {
    return serverErrorResponse(error, {
      context: "태그 삭제 중 오류 발생:",
      prismaErrors: { P2025: "TAG_NOT_FOUND" },
    });
  }
}
