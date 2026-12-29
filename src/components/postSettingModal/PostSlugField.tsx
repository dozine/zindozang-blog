"use client";

import type { Dispatch } from "react";
import { resolvePostSlug } from "@/lib/utils/slug";
import styles from "./postSettingModal.module.css";

interface PostSlugFieldProps {
  postTitle: string;
  value: string;
  onChange: Dispatch<string>;
  isEditing: boolean;
}

export default function PostSlugField({
  postTitle,
  value,
  onChange,
  isEditing,
}: PostSlugFieldProps) {
  const previewSlug = isEditing ? "" : resolvePostSlug(postTitle, value);

  return (
    <div className={styles.settingSection}>
      <h3>
        <label htmlFor="post-slug">게시글 주소{!isEditing && " (선택)"}</label>
      </h3>
      <div className={styles.slugField}>
        <span>/posts/</span>
        <input
          id="post-slug"
          name="slug"
          value={value}
          readOnly={isEditing}
          onChange={(event) => onChange(event.target.value)}
          placeholder="비워두면 제목으로 자동 생성"
          aria-describedby="post-slug-hint"
          autoCapitalize="none"
          spellCheck={false}
        />
      </div>
      <p id="post-slug-hint" className={styles.slugHint}>
        {isEditing
          ? "제목을 수정해도 게시글 주소는 유지됩니다."
          : "비워두면 제목으로 자동 생성됩니다. 공백은 하이픈으로 바뀝니다."}
      </p>
      {!isEditing && previewSlug && (
        <p className={styles.slugPreview}>예상 주소: /posts/{previewSlug}</p>
      )}
    </div>
  );
}
