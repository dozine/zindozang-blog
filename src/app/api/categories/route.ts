import { serverErrorResponse } from "@/lib/api/serverError";
import { errorResponse } from "@/lib/api/errors";
import { requireAdmin } from "@/lib/services/requireAdmin";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { toCategoryResponse } from "@/lib/serializers/responses";
import { Category } from "@prisma/client";
import { createCategorySchema, deleteCategorySchema } from "@/lib/zod/category";
import { parseApiRequest } from "@/lib/zod/request";

// GET API 함수
export const GET = async () => {
  try {
    const categories: Category[] = await prisma.category.findMany({
      orderBy: {
        title: "asc",
      },
    });

    return NextResponse.json(categories.map(toCategoryResponse), { status: 200 });
  } catch (err) {
    console.error("카테고리 조회 오류:", err);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
};

// POST API 함수
export const POST = async (req: NextRequest) => {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;

    const validation = await parseApiRequest(req, createCategorySchema);
    if (validation.success === false) return validation.response;
    const { slug, title, img } = validation.data;

    const existingCategory: Category | null = await prisma.category.findUnique({
      where: { slug },
    });

    if (existingCategory) {
      return errorResponse("CATEGORY_ALREADY_EXISTS");
    }

    // 새 카테고리 생성
    const newCategory: Category = await prisma.category.create({
      data: {
        slug,
        title,
        img: img || null,
      },
    });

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
    const denied = await requireAdmin();
    if (denied) return denied;

    const { searchParams } = new URL(req.url);
    const validation = deleteCategorySchema.safeParse({ id: searchParams.get("id") });
    if (!validation.success) {
      return errorResponse("INVALID_REQUEST", { message: "카테고리 id가 없습니다." });
    }
    const { id } = validation.data;

    // 먼저 카테고리 정보 조회
    const categoryToDelete: Category | null = await prisma.category.findUnique({
      where: { id },
    });

    if (!categoryToDelete) {
      return errorResponse("CATEGORY_NOT_FOUND");
    }

    const deleted: Category = await prisma.$transaction(async (tx) => {
      await tx.post.updateMany({
        where: { catSlug: categoryToDelete.slug },
        data: { catSlug: null },
      });
      return await tx.category.delete({
        where: { id },
      });
    });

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
