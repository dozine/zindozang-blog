import { requireAdmin } from "@/server/auth";
import prisma from "@/lib/db/prisma";
import { ServerError } from "@/server/errors/serverError";
import type { CreateCategoryRequest } from "@/types/api/category";
import type { Category } from "@prisma/client";
import {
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
  const { slug, title, img } = input;
  const existing = await findCategoryBySlug(slug);
  if (existing) throw new ServerError("CATEGORY_ALREADY_EXISTS");

  return insertCategory({ slug, title, img: img || null });
}

/** 게시글을 보존하고 분류만 해제한다. */
export async function deleteCategory(id: string, email?: string | null): Promise<Category> {
  requireAdmin(email);
  const category = await findCategoryById(id);
  if (!category) throw new ServerError("CATEGORY_NOT_FOUND");

  return prisma.$transaction(async (tx) => {
    await clearCategoryFromPosts(tx, category.slug);
    return removeCategory(tx, id);
  });
}
