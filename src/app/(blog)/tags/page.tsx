import { notFound } from "next/navigation";
import { POST_PER_PAGE } from "@/lib/constants/post";
import { createPageQuerySchema } from "@/lib/zod/pagination";
import styles from "./tagsPage.module.css";
import CardList from "@/components/cardList/CardList";
import TagList from "@/components/tagList/TagList";
import { getAllTags } from "@/lib/data/tag";
import { getPosts } from "@/lib/data/post";
const pageQuerySchema = createPageQuerySchema(POST_PER_PAGE);

const TagsPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; tags?: string }>;
}) => {
  const params = await searchParams;
  const parsed = pageQuerySchema.safeParse({ page: params.page ?? "1" });
  if (!parsed.success) notFound();
  const { page } = parsed.data;
  const selectedTags = params.tags?.split(".").filter(Boolean) || [];
  const [allTags, data] = await Promise.all([
    getAllTags(),
    getPosts({ page, tags: selectedTags, postPerPage: POST_PER_PAGE }),
  ]);
  return (
    <div className={styles.container}>
      <TagList selectedTags={selectedTags} initialTags={allTags} />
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

export default TagsPage;
