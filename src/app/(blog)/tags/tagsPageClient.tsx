"use client";
import { useTagsQuery } from "@/queries/tag";
import TagList from "@/components/tagList/TagList";
import styles from "./tagsPage.module.css";
import type { TagWithPostCount } from "@/types/tag";
import { useTagSelection } from "@/hooks/tag/useTagSelection";

interface TagsPageClientProps {
  allTags: TagWithPostCount[];
  selectedTags: string[];
}

const TagsPageClient = ({ allTags, selectedTags }: TagsPageClientProps) => {
  const { handleTagClick } = useTagSelection();
  const { data: tags = allTags } = useTagsQuery(true, allTags);

  return (
    <div className={styles.container}>
      <TagList tags={tags} selectedTags={selectedTags} onTagClick={handleTagClick} />
    </div>
  );
};

export default TagsPageClient;
