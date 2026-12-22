import { notFound } from "next/navigation";
import { POST_PER_PAGE } from "@/lib/constants/post";
import { createPageQuerySchema } from "@/lib/zod/pagination";
import styles from "./blogPage.module.css";
import CardList from "@/components/cardList/CardList";
import CategoryList from "@/components/categoryList/CategoryList";
import { getAllCategories } from "@/lib/data/category";

const pageQuerySchema = createPageQuerySchema(POST_PER_PAGE);

const BlogPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; cat?: string; tags?: string }>;
}) => {
  const params = await searchParams;
  const parsed = pageQuerySchema.safeParse({ page: params.page ?? "1" });
  if (!parsed.success) notFound();
  const { page } = parsed.data;
  const cat = params.cat || "";
  const tags = params.tags || "";
  const categories = await getAllCategories();

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>{cat ? cat.toUpperCase() : "BLOG"}</h1>
      <CategoryList initialCategories={categories} />
      <div className={styles.content}>
        <CardList page={page} cat={cat} tags={tags} />
      </div>
    </div>
  );
};

export default BlogPage;
