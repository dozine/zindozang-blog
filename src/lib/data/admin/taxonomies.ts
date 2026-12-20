import { getAdminEmail } from "@/server/auth/adminSession";
import { listCategoriesWithPostCount } from "@/server/categories/categoryService";
import { listTagsWithTotalPostCount } from "@/server/tags/tagService";

export async function getAdminTaxonomies() {
  await getAdminEmail();
  const [categories, tags] = await Promise.all([
    listCategoriesWithPostCount(),
    listTagsWithTotalPostCount(),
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
