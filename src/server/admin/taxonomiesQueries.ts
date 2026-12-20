import prisma from "@/lib/db/prisma";
import { getAdminEmail } from "@/server/auth/adminSession";

export async function getAdminTaxonomies() {
  await getAdminEmail();
  const [categories, tags] = await Promise.all([
    prisma.category.findMany({
      orderBy: { title: "asc" },
      include: { _count: { select: { Posts: true } } },
    }),
    prisma.tag.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { posts: true } } },
    }),
  ]);
  return {
    categories: categories.map(({ id, title, slug, _count }) => ({
      id,
      title,
      slug,
      count: _count.Posts,
    })),
    tags: tags.map(({ id, name, _count }) => ({ id, name, count: _count.posts })),
  };
}
