import prisma from "@/lib/db/prisma";
import { getAdminEmail } from "@/lib/services/adminSession";
import AdminDashboard from "../AdminDashboard";

export default async function TaxonomiesPage() {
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
  return (
    <AdminDashboard
      view="taxonomies"
      posts={[]}
      categories={categories.map(({ id, title, slug, _count }) => ({
        id,
        title,
        slug,
        count: _count.Posts,
      }))}
      tags={tags.map(({ id, name, _count }) => ({ id, name, count: _count.posts }))}
      filters={{ q: "", status: "all", page: 1, pages: 1, count: 0 }}
    />
  );
}
