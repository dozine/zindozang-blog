import prisma from "@/lib/db/prisma";
import type { Category, Prisma } from "@prisma/client";

export function findAllCategories(): Promise<Category[]> {
  return prisma.category.findMany({ orderBy: { title: "asc" } });
}

export function findCategoryBySlug(
  slug: string,
  db: Prisma.TransactionClient = prisma
): Promise<Category | null> {
  return db.category.findUnique({ where: { slug } });
}

export function findCategoryById(id: string): Promise<Category | null> {
  return prisma.category.findUnique({ where: { id } });
}

export function insertCategory(data: Pick<Category, "slug" | "title" | "img">): Promise<Category> {
  return prisma.category.create({ data });
}

export function clearCategoryFromPosts(tx: Prisma.TransactionClient, slug: string) {
  return tx.post.updateMany({ where: { catSlug: slug }, data: { catSlug: null } });
}

export function removeCategory(tx: Prisma.TransactionClient, id: string): Promise<Category> {
  return tx.category.delete({ where: { id } });
}

export function findAllCategoriesWithPostCount() {
  return prisma.category.findMany({
    orderBy: { title: "asc" },
    include: { _count: { select: { Posts: true } } },
  });
}
