import { requireAdmin } from "@/server/auth";
import prisma from "@/lib/db/prisma";
import { ServerError } from "@/server/errors";
import type { CreateCategoryRequest } from "@/types/api/category";
import type { Category } from "@prisma/client";

export async function listCategories(): Promise<Category[]> {
  return prisma.category.findMany({ orderBy: { title: "asc" } });
}

export async function createCategory(
  input: CreateCategoryRequest,
  email?: string | null
): Promise<Category> {
  requireAdmin(email);
  const { slug, title, img } = input;
  const existing = await prisma.category.findUnique({ where: { slug } });
  if (existing) throw new ServerError("CATEGORY_ALREADY_EXISTS");

  return prisma.category.create({ data: { slug, title, img: img || null } });
}

/** 게시글을 보존하고 분류만 해제한다. */
export async function deleteCategory(id: string, email?: string | null): Promise<Category> {
  requireAdmin(email);
  const category = await prisma.category.findUnique({ where: { id } });
  if (!category) throw new ServerError("CATEGORY_NOT_FOUND");

  return prisma.$transaction(async (tx) => {
    await tx.post.updateMany({ where: { catSlug: category.slug }, data: { catSlug: null } });
    return tx.category.delete({ where: { id } });
  });
}
