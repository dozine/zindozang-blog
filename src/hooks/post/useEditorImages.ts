"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { arrangeImageGrid } from "@/lib/utils/imageGrid";
import {
  findMarkdownImages,
  removeMarkdownImage,
  updateImageCaption,
} from "@/lib/utils/markdownImage";

interface EditorImages {
  uploadedImages: string[];
  thumbnailImg: string;
}
interface UseEditorImagesOptions {
  value: string;
  setValue: Dispatch<SetStateAction<string>>;
}

export function useEditorImages({ value, setValue }: UseEditorImagesOptions) {
  const [{ uploadedImages, thumbnailImg }, setImages] = useState<EditorImages>({
    uploadedImages: [],
    thumbnailImg: "",
  });
  const [triggerImageUpload, setTriggerImageUpload] = useState(false);
  const [gridColumns, setGridColumns] = useState<2 | 3 | null>(null);
  const gridPosition = useRef(0);
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const imageAnchor = useRef<number | null>(null);
  const previousValue = useRef(value);
  const [imageCaret, setImageCaret] = useState<number | null>(null);

  // 업로드 중 편집된 구간 앞뒤의 공통 부분을 비교해 삽입 위치를 보정한다.
  useEffect(() => {
    const before = previousValue.current;
    if (imageAnchor.current !== null && before !== value) {
      let start = 0;
      while (start < before.length && start < value.length && before[start] === value[start])
        start++;
      let oldEnd = before.length;
      let newEnd = value.length;
      while (oldEnd > start && newEnd > start && before[oldEnd - 1] === value[newEnd - 1]) {
        oldEnd--;
        newEnd--;
      }
      if (imageAnchor.current > oldEnd) imageAnchor.current += newEnd - oldEnd;
      else if (imageAnchor.current >= start) imageAnchor.current = newEnd;
    }
    previousValue.current = value;
  }, [value]);

  useEffect(() => {
    if (imageCaret === null) return;
    const textarea = editorContainerRef.current?.querySelector("textarea");
    textarea?.focus();
    textarea?.setSelectionRange(imageCaret, imageCaret);
    setImageCaret(null);
  }, [value, imageCaret]);

  const rememberImagePosition = useCallback(() => {
    const textarea = editorContainerRef.current?.querySelector("textarea");
    imageAnchor.current = textarea?.selectionStart ?? previousValue.current.length;
  }, []);

  const handleImagesUploaded = useCallback(
    (imageUrls: string[]) => {
      if (!imageUrls.length) return;
      const markdownImage = imageUrls.map((url) => `\n\n![](${url})\n\n`).join("");
      const position = Math.min(
        imageAnchor.current ?? previousValue.current.length,
        previousValue.current.length
      );
      imageAnchor.current = null;
      setValue(
        (prevValue) => prevValue.slice(0, position) + markdownImage + prevValue.slice(position)
      );
      setImageCaret(position + markdownImage.length);

      setImages((previous) => ({
        uploadedImages: [...previous.uploadedImages, ...imageUrls],
        thumbnailImg: previous.uploadedImages.length === 0 ? imageUrls[0] : previous.thumbnailImg,
      }));
    },
    [setValue]
  );

  const resetImageUploadTrigger = useCallback(() => {
    setTriggerImageUpload(false);
  }, []);

  const restoreImages = useCallback((images: EditorImages) => {
    setImages({ uploadedImages: images.uploadedImages, thumbnailImg: images.thumbnailImg });
    imageAnchor.current = null;
    setImageCaret(null);
  }, []);

  const setThumbnailImg = useCallback((url: string) => {
    setImages((previous) => ({ ...previous, thumbnailImg: url }));
  }, []);

  const removeImage = useCallback(
    (index: number) => {
      const url = uploadedImages[index];
      if (url === undefined) return;
      setImages((previous) => {
        const next = previous.uploadedImages.filter((_, i) => i !== index);
        return {
          uploadedImages: next,
          thumbnailImg: previous.thumbnailImg === url ? (next[0] ?? "") : previous.thumbnailImg,
        };
      });
      setValue((previous) => removeMarkdownImage(previous, url));
    },
    [uploadedImages, setValue]
  );

  const changeCaption = useCallback(
    (url: string, caption: string) => {
      setValue((previous) => updateImageCaption(previous, url, caption));
    },
    [setValue]
  );

  const requestImageUpload = useCallback(() => setTriggerImageUpload(true), []);
  const openGrid = useCallback((columns: 2 | 3, position: number) => {
    gridPosition.current = position;
    setGridColumns(columns);
  }, []);
  const closeGrid = useCallback(() => setGridColumns(null), []);
  const insertGrid = useCallback(
    (urls: string[]) => {
      if (gridColumns === null) return;
      const result = arrangeImageGrid(value, urls, gridColumns, gridPosition.current);
      setValue(result.value);
      setImageCaret(result.caret);
      closeGrid();
    },
    [value, gridColumns, setValue, closeGrid]
  );

  const markdownImages = findMarkdownImages(value);
  const imageCaptions = new Map(markdownImages.map((image) => [image.url, image.caption]));
  const gridImages = [...new Set([...uploadedImages, ...markdownImages.map((image) => image.url)])];

  return {
    uploadedImages,
    thumbnailImg,
    setThumbnailImg,
    restoreImages,
    editorContainerRef,
    rememberImagePosition,
    handleImagesUploaded,
    triggerImageUpload,
    requestImageUpload,
    resetImageUploadTrigger,
    imageCaptions,
    removeImage,
    changeCaption,
    gridColumns,
    gridImages,
    openGrid,
    closeGrid,
    insertGrid,
  };
}
