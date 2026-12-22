import { notFound } from "next/navigation";
import { POST_PER_PAGE } from "@/lib/constants/post";
import { createPageQuerySchema } from "@/lib/zod/pagination";
import styles from "./blogPage.module.css";
import CardList from "@/components/cardList/CardList";
import CategoryList from "@/components/categoryList/CategoryList";
import { getAllCategories } from "@/lib/data/category";
import { getPosts } from "@/lib/data/post";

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
  const [categories, data] = await Promise.all([
    getAllCategories(),
    getPosts({ page, cat, tags, postPerPage: POST_PER_PAGE }),
  ]);

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>{cat ? cat.toUpperCase() : "BLOG"}</h1>
      <CategoryList initialCategories={categories} />
      <div className={styles.content}>
        {data ? (
          <CardList page={page} posts={data.posts} count={data.count} />
        ) : (
          <p>포스트를 불러오는 데 실패했습니다.</p>
        )}
      </div>
    </div>
  );
};

export default BlogPage;
