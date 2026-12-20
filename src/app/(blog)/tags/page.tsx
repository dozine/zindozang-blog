import { notFound } from "next/navigation";
import { POST_PER_PAGE } from "@/lib/constants/post";
import { createPageQuerySchema } from "@/lib/zod/pagination";
import styles from "./tagsPage.module.css";
import CardList from "@/components/cardList/CardList";
import TagsPageClient from "./tagsPageClient";
import { getAllTags } from "@/lib/data/tag";
import type { TagWithPostCount } from "@/types/tag";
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
  const allTags: TagWithPostCount[] = await getAllTags();
  return (
    <div className={styles.container}>
      <TagsPageClient selectedTags={selectedTags} allTags={allTags} />
      <div className={styles.content}>
        <CardList page={page} tags={selectedTags} />
      </div>
    </div>
  );
};

export default TagsPage;
