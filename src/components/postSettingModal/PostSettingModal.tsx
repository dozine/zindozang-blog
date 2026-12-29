"use client";

import PostSlugField from "./PostSlugField";

import { type ChangeEvent, type FormEvent, useRef, useState } from "react";
import CategorySelect from "./CategorySelect";
import styles from "./postSettingModal.module.css";
import type { CategoryData } from "@/types/category";
import type { TagData, TagWithPostCount } from "@/types/tag";
import TagSelect from "./TagSelect";

export interface PostSettingModalProps {
  postTitle: string;
  slugInput: string;
  setSlugInput: (value: string) => void;
  isOpen: boolean;
  onClose: () => void;
  catSlug: string;
  setCatSlug: (slug: string) => void;
  isPublished: boolean;
  setIsPublished: (published: boolean) => void;
  tagInput: string;
  setTagInput: (input: string) => void;
  tags: TagData[];
  setTags: (tags: TagData[]) => void;
  categories: CategoryData[];
  availableTags: TagWithPostCount[];
  onSaveDraft?: () => void | Promise<void>;
  isSavingDraft?: boolean;
  isEditing?: boolean;
  feedback?: string;
  onPublish: () => void | Promise<void>;
  isSubmitting?: boolean;
  uploadedImages: string[];
  thumbnailImg: string;
  setThumbnailImg: (url: string) => void;
}

const PostSettingModal = ({
  postTitle,
  slugInput,
  setSlugInput,
  isOpen,
  onClose,
  catSlug,
  setCatSlug,
  isPublished,
  setIsPublished,
  tagInput,
  setTagInput,
  tags,
  setTags,
  categories,
  availableTags,
  onSaveDraft,
  isSavingDraft = false,
  isEditing = false,
  feedback,
  onPublish,
  isSubmitting = false,
  uploadedImages,
  thumbnailImg,
  setThumbnailImg,
}: PostSettingModalProps) => {
  const [isCreatingTag, setIsCreatingTag] = useState(false);
  const [isActionPending, setIsActionPending] = useState(false);
  const submitting = useRef(false);
  const pending = isSubmitting || isCreatingTag || isActionPending;

  async function runAction(action: () => void | Promise<void>) {
    if (pending || submitting.current) return;
    submitting.current = true;
    setIsActionPending(true);
    try {
      await action();
    } finally {
      submitting.current = false;
      setIsActionPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runAction(onPublish);
  }

  if (!isOpen) return null;

  return (
    <div className={styles.modalOverlay}>
      <div
        className={styles.modalContent}
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-settings-title"
      >
        <h2 id="post-settings-title" className={styles.modalTitle}>
          {isEditing ? "게시글 수정" : "저장 및 게시"}
        </h2>
        <form aria-label={isEditing ? "게시글 수정" : "저장 및 게시"} onSubmit={submit} noValidate>
          <fieldset className={styles.settingsFields} disabled={pending}>
            {/* 썸네일 선택 */}
            {uploadedImages && uploadedImages.length > 0 && (
              <div className={styles.settingSection}>
                <h3>썸네일 선택</h3>
                <div className={styles.thumbnailGrid}>
                  {uploadedImages.map((url, i) => (
                    <div
                      key={i}
                      className={`${styles.thumbnailItem} ${
                        thumbnailImg === url ? styles.thumbnailSelected : ""
                      }`}
                      onClick={() => {
                        if (!pending) setThumbnailImg(url);
                      }}
                    >
                      <img src={url} alt={`thumbnail-${i}`} />
                      {thumbnailImg === url && <span className={styles.thumbnailCheck}>✓</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <PostSlugField
              postTitle={postTitle}
              value={slugInput}
              onChange={setSlugInput}
              isEditing={isEditing}
            />

            {/* 카테고리 */}
            <div className={styles.settingSection}>
              <h3>카테고리</h3>
              <CategorySelect
                value={catSlug}
                categories={categories}
                onChange={setCatSlug}
                disabled={pending}
              />
            </div>

            {/* 태그 */}
            <div className={styles.settingSection}>
              <h3>태그 설정</h3>
              <TagSelect
                isOpen={isOpen}
                tagInput={tagInput}
                setTagInput={setTagInput}
                tags={tags}
                setTags={setTags}
                availableTags={availableTags}
                disabled={pending}
                onCreatingChange={setIsCreatingTag}
              />
            </div>

            {/* 공개 설정 */}
            <div className={styles.settingSection}>
              <h3>공개 설정</h3>
              <label className={styles.toggleLabel}>
                <input
                  type="checkbox"
                  name="isPublished"
                  aria-label="공개 설정"
                  checked={isPublished}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => setIsPublished(e.target.checked)}
                  className={styles.toggleInput}
                />
                <span className={styles.toggleSlider}></span>
                <span className={styles.toggleText}>{isPublished ? "공개" : "비공개"}</span>
              </label>
            </div>
          </fieldset>
          {feedback && (
            <p role="status" className={styles.feedback}>
              {feedback}
            </p>
          )}
          <div className={styles.modalActions}>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={onClose}
              disabled={pending}
            >
              취소
            </button>
            {!isEditing && onSaveDraft && (
              <button
                type="button"
                className={styles.draftButton}
                onClick={() => void runAction(onSaveDraft)}
                disabled={pending}
              >
                {isSavingDraft ? "초안 저장 중…" : "초안 저장"}
              </button>
            )}
            <button type="submit" className={styles.publishButton} disabled={pending}>
              {isSubmitting && !isSavingDraft
                ? "저장 중..."
                : isEditing
                  ? "수정 반영"
                  : isPublished
                    ? "공개 게시"
                    : "비공개 게시"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PostSettingModal;
