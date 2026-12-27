import { Prisma } from "@prisma/client";
import { createCategorySchema, deleteCategorySchema } from "@/lib/zod/category";
import { requireAdmin } from "@/server/auth";
import prisma from "@/lib/db/prisma";
import { ServerError } from "@/server/errors/serverError";
import type { CreateCategoryRequest } from "@/types/api/category";
import type { Category } from "@prisma/client";
import {
  findAllCategoriesWithPostCount,
  findAllCategories,
  findCategoryBySlug,
  findCategoryById,
  insertCategory,
  clearCategoryFromPosts,
  removeCategory,
} from "./categoryRepository";

export async function listCategories(): Promise<Category[]> {
  return findAllCategories();
}

export async function createCategory(
  input: CreateCategoryRequest,
  email?: string | null
): Promise<Category> {
  requireAdmin(email);

  const parsed = createCategorySchema.safeParse(input);
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");

  try {
    const { title, img } = parsed.data;
    const slug = title
      .toLowerCase()
      .replace(/[ -]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const existing = await findCategoryBySlug(slug);
    if (existing) throw new ServerError("CATEGORY_ALREADY_EXISTS");

    return await insertCategory({ slug, title, img: img || null });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        throw new ServerError("CATEGORY_ALREADY_EXISTS");
      }
    }

    throw error;
  }
}

/** 게시글을 보존하고 분류만 해제한다. */
export async function deleteCategory(id: string, email?: string | null): Promise<Category> {
  requireAdmin(email);
  const parsed = deleteCategorySchema.safeParse({ id });
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");

  try {
    const category = await findCategoryById(id);
    if (!category) throw new ServerError("CATEGORY_NOT_FOUND");

    return await prisma.$transaction(async (tx) => {
      await clearCategoryFromPosts(tx, category.slug);
      return removeCategory(tx, id);
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        throw new ServerError("CATEGORY_NOT_FOUND");
      }
    }

    throw error;
  }
}

export async function listCategoriesWithPostCount() {
  return findAllCategoriesWithPostCount();
}
