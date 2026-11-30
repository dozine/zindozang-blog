"use client";

import styles from "./editorImageList.module.css";

interface EditorImageListProps {
  images: readonly string[];
  thumbnail: string;
  captions: ReadonlyMap<string, string>;
  onCaptionChange: (url: string, caption: string) => void;
  onRemove: (index: number) => void;
}

export default function EditorImageList({
  images,
  thumbnail,
  captions,
  onCaptionChange,
  onRemove,
}: EditorImageListProps) {
  if (images.length === 0) return null;

  return (
    <div
      className={styles.imagePreviewList}
      role="region"
      aria-label={`업로드한 사진 ${images.length}장`}
      tabIndex={0}
    >
      {images.map((url, i) => (
        <div key={i} className={styles.imagePreviewItem}>
          <img src={url} alt="" />
          <div className={styles.imagePreviewInfo}>
            <span className={styles.imagePreviewIndex}>#{i + 1}</span>
            {thumbnail === url && <span className={styles.imagePreviewThumb}>썸네일</span>}
          </div>
          <label className={styles.imageCaptionLabel}>
            캡션
            <input
              aria-label={`사진 ${i + 1} 캡션`}
              placeholder={captions.has(url) ? "사진 아래에 표시할 설명" : "본문에 없는 사진입니다"}
              disabled={!captions.has(url)}
              value={captions.get(url) ?? ""}
              onChange={(event) => onCaptionChange(url, event.target.value)}
            />
          </label>
          <button
            type="button"
            aria-label={`사진 ${i + 1} 삭제`}
            className={styles.imagePreviewRemove}
            onClick={() => onRemove(i)}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
