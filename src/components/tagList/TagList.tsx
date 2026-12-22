"use client";
import styles from "./tagList.module.css";
import type { TagWithPostCount } from "@/types/tag";
import { useTagsQuery } from "@/queries/tag";
import { useTagSelection } from "@/hooks/tag/useTagSelection";

interface TagListProps {
  initialTags: TagWithPostCount[];
  selectedTags: string[];
}

const TagList = ({ initialTags, selectedTags = [] }: TagListProps) => {
  const { data: tags = initialTags } = useTagsQuery(true, initialTags);
  const { handleTagClick } = useTagSelection();
  return (
    <div className={styles.container}>
      <div className={styles.tagRow}>
        {/* 왼쪽 레이블 */}
        <div className={styles.label}>
          <span>Tags</span>
        </div>

        {/* 구분선 */}
        <div className={styles.divider} />

        {/* 오른쪽 태그 목록 */}
        <div className={styles.tagGrid}>
          {tags && tags.length > 0 ? (
            tags.map((tag) => {
              const isActive = selectedTags.includes(tag.name);
              return (
                <button
                  key={tag.id || tag.name}
                  onClick={() => handleTagClick(tag.name)}
                  className={`${styles.tag} ${isActive ? styles.activeTag : ""}`}
                >
                  {tag.name} ({tag._count?.posts ?? 0})
                </button>
              );
            })
          ) : (
            <p className={styles.noTags}>사용 가능한 태그가 없습니다.</p>
          )}
        </div>
      </div>
    </div>
  );
};
export default TagList;
