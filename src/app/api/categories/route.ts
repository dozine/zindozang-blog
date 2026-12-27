import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";

import { errorResponse } from "@/server/errors/errorResponse";
import { serverErrorResponse } from "@/server/errors/serverErrorResponse";

import {
  listCategories,
  createCategory,
  deleteCategory,
} from "@/server/categories/categoryService";

import { toCategoryResponse } from "@/lib/serializers/responses";

import { createCategorySchema, deleteCategorySchema } from "@/lib/zod/category";
import { parseApiRequest } from "@/lib/zod/request";

export async function GET() {
  try {
    const categories = await listCategories();

    const data = categories.map(toCategoryResponse);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return serverErrorResponse(error, { context: "카테고리 조회 오류:" });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;
    requireAdmin(userEmail);

    const parsedBody = await parseApiRequest(request, createCategorySchema);
    if (!parsedBody.success) {
      return parsedBody.response;
    }

    const category = await createCategory(parsedBody.data, userEmail);

    const data = { message: "카테고리 생성 완료", category: toCategoryResponse(category) };
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    return serverErrorResponse(error, {
      context: "카테고리 생성 오류:",
      prismaErrors: { P2002: "CATEGORY_ALREADY_EXISTS" },
    });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;
    requireAdmin(userEmail);

    const { searchParams } = new URL(request.url);
    const parsedQuery = deleteCategorySchema.safeParse({ id: searchParams.get("id") });
    if (!parsedQuery.success) {
      return errorResponse("INVALID_REQUEST", { message: "카테고리 id가 없습니다." });
    }

    const deleted = await deleteCategory(parsedQuery.data.id, userEmail);

    const data = { message: "카테고리 삭제 완료", deleted: toCategoryResponse(deleted) };
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return serverErrorResponse(error, {
      context: "카테고리 삭제 오류:",
      prismaErrors: { P2025: "CATEGORY_NOT_FOUND" },
    });
  }
}
