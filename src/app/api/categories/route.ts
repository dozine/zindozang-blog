import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";

import { errorResponse } from "@/server/errors/errorResponse";
import { ServerError } from "@/server/errors/serverError";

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
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    console.error("카테고리 조회 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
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

    const data = toCategoryResponse(category);
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return errorResponse("CATEGORY_ALREADY_EXISTS");
      }
    }

    console.error("카테고리 생성 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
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

    await deleteCategory(parsedQuery.data.id, userEmail);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return errorResponse("CATEGORY_NOT_FOUND");
      }
    }

    console.error("카테고리 삭제 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}
