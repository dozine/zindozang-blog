import { serverErrorResponse } from "@/server/errors/serverErrorResponse";
import { errorResponse } from "@/server/errors/errorResponse";
import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/lib/services/authService";
import { NextRequest, NextResponse } from "next/server";
import {
  listCategories,
  createCategory,
  deleteCategory,
} from "@/server/categories/categoryService";
import { toCategoryResponse } from "@/lib/serializers/responses";
import { createCategorySchema, deleteCategorySchema } from "@/lib/zod/category";
import { parseApiRequest } from "@/lib/zod/request";

// GET API 함수
export const GET = async () => {
  try {
    const categories = await listCategories();
    return NextResponse.json(categories.map(toCategoryResponse), { status: 200 });
  } catch (err) {
    return serverErrorResponse(err, { context: "카테고리 조회 오류:" });
  }
};

// POST API 함수
export const POST = async (req: NextRequest) => {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireAdmin(email);

    const validation = await parseApiRequest(req, createCategorySchema);
    if (validation.success === false) return validation.response;
    const newCategory = await createCategory(validation.data, email);

    return NextResponse.json(
      { message: "카테고리 생성 완료", category: toCategoryResponse(newCategory) },
      { status: 201 }
    );
  } catch (err) {
    return serverErrorResponse(err, {
      context: "카테고리 생성 오류:",
      prismaErrors: { P2002: "CATEGORY_ALREADY_EXISTS" },
    });
  }
};

// DELETE API 함수 - 카테고리 삭제 및 게시글 분류 해제
export const DELETE = async (req: NextRequest) => {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireAdmin(email);

    const { searchParams } = new URL(req.url);
    const validation = deleteCategorySchema.safeParse({ id: searchParams.get("id") });
    if (!validation.success) {
      return errorResponse("INVALID_REQUEST", { message: "카테고리 id가 없습니다." });
    }
    const { id } = validation.data;

    const deleted = await deleteCategory(id, email);

    return NextResponse.json(
      { message: "카테고리 삭제 완료", deleted: toCategoryResponse(deleted) },
      { status: 200 }
    );
  } catch (err) {
    return serverErrorResponse(err, {
      context: "카테고리 삭제 오류:",
      prismaErrors: { P2025: "CATEGORY_NOT_FOUND" },
    });
  }
};
