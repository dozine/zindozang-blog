"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type Dispatch,
} from "react";
import { MAX_POST_TAGS } from "@/lib/constants/post";
import { useCreateTag } from "@/queries/tag";
import { createTagSchema } from "@/lib/zod/tag";
import { getErrorMessage } from "@/lib/utils/error";
import type { TagData, TagWithPostCount } from "@/types/tag";
import styles from "./postSettingModal.module.css";

interface TagSelectProps {
  isOpen: boolean;
  tagInput: string;
  setTagInput: Dispatch<string>;
  tags: TagData[];
  setTags: Dispatch<TagData[]>;
  availableTags: TagWithPostCount[];
  disabled?: boolean;
  onCreatingChange: Dispatch<boolean>;
}

export default function TagSelect({
  isOpen,
  tagInput,
  setTagInput,
  tags,
  setTags,
  availableTags,
  disabled = false,
  onCreatingChange,
}: TagSelectProps) {
  const { mutateAsync: createTag, isPending: isCreatingTag } = useCreateTag();

  useEffect(() => {
    onCreatingChange(isCreatingTag);
  }, [isCreatingTag, onCreatingChange]);

  useEffect(() => () => onCreatingChange(false), [onCreatingChange]);
  const [filteredTags, setFilteredTags] = useState<TagWithPostCount[]>([]);
  const [showTagSuggestions, setShowTagSuggestions] = useState<boolean>(false);
  const tagInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && tagInputRef.current && process.env.NODE_ENV !== "test") {
      setTimeout(() => tagInputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  useEffect(() => {
    if (tagInput.trim()) {
      const filtered = availableTags.filter(
        (tag) =>
          tag.name.toLowerCase().includes(tagInput.toLowerCase()) &&
          !tags.some((selectedTag) => selectedTag.id === tag.id)
      );
      setFilteredTags(filtered);
    } else {
      setFilteredTags([]);
    }
  }, [tagInput, availableTags, tags]);

  const addTag = (tag: TagWithPostCount): void => {
    if (tags.length >= MAX_POST_TAGS) {
      alert(`태그는 최대 ${MAX_POST_TAGS}개까지만 추가할 수 있습니다.`);
      return;
    }
    if (tag && !tags.some((t) => t.id === tag.id)) {
      setTags([...tags, tag]);
    }
    setTagInput("");
    setShowTagSuggestions(false);
    if (process.env.NODE_ENV !== "test") {
      tagInputRef.current?.focus();
    }
  };

  const createNewTag = async (): Promise<void> => {
    const parsed = createTagSchema.safeParse({ name: tagInput });
    if (!parsed.success) {
      alert(parsed.error.issues[0].message);
      return;
    }
    if (tags.length >= MAX_POST_TAGS) {
      alert(`태그는 최대 ${MAX_POST_TAGS}개까지만 추가할 수 있습니다.`);
      return;
    }
    try {
      const result = await createTag(parsed.data.name);
      const tagWithCount: TagWithPostCount = {
        ...result.tag,
        _count: { posts: 0 },
      };
      const foundTag =
        result.status === "existing"
          ? availableTags.find((tag) => tag.id === result.tag.id)
          : undefined;
      addTag(foundTag ?? tagWithCount);
    } catch (err) {
      console.error("태그 생성 실패:", err);
      alert(getErrorMessage(err, "태그 생성 중 오류가 발생했습니다."));
    } finally {
      setTagInput("");
      setShowTagSuggestions(false);
    }
  };

  const removeTag = (tagId: string): void => {
    setTags(tags.filter((tag) => tag.id !== tagId));
  };

  return (
    <div className={styles.tagsContainer}>
      <div className={styles.tagInputWrapper}>
        <input
          ref={tagInputRef}
          type="text"
          placeholder={
            tags.length >= MAX_POST_TAGS
              ? `태그 최대 ${MAX_POST_TAGS}개`
              : `태그 입력 (최대 ${MAX_POST_TAGS}개)`
          }
          className={styles.tagInput}
          value={tagInput}
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            setTagInput(e.target.value);
            setShowTagSuggestions(true);
          }}
          onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (filteredTags.length > 0) {
                addTag(filteredTags[0]);
              } else if (tagInput.trim()) {
                createNewTag();
              }
            }
          }}
          disabled={disabled || tags.length >= MAX_POST_TAGS || isCreatingTag}
        />
        {tags.length < MAX_POST_TAGS && tagInput && (
          <button
            type="button"
            aria-label="태그 추가"
            className={styles.addTagButton}
            onClick={createNewTag}
            disabled={disabled || isCreatingTag}
          >
            +
          </button>
        )}
      </div>

      {showTagSuggestions && filteredTags.length > 0 && (
        <div className={styles.tagSuggestions}>
          {filteredTags.slice(0, 5).map((tag: TagWithPostCount) => (
            <button
              type="button"
              key={tag.id}
              className={styles.tagSuggestion}
              onClick={() => {
                if (!disabled && !isCreatingTag) addTag(tag);
              }}
            >
              {tag.name}
            </button>
          ))}
        </div>
      )}

      <div className={styles.selectedTags}>
        {tags.map((tag: TagData) => (
          <span key={tag.id} className={styles.tagBadge}>
            {tag.name}
            <button
              type="button"
              aria-label={`${tag.name} 태그 제거`}
              className={styles.removeTagButton}
              onClick={() => removeTag(tag.id)}
            >
              ×
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}
