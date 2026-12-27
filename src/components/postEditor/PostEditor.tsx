"use client";
import { toast } from "sonner";
import { normalizePostFont } from "@/lib/utils/post";

import styles from "./postEditor.module.css";
import EditorImageList from "@/components/writeEditor/EditorImageList";
import ImageGridPicker from "@/components/imageGridPicker/ImageGridPicker";
import { useEditorImages } from "@/hooks/post/useEditorImages";
import { ThemeContext } from "@/context/ThemeContext";
import {
  formattingCommands,
  fontFamilyCommand,
  createImageCommands,
} from "@/components/writeEditor/toolbar";
import { useCallback, useContext, useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import ImageUploader from "@/components/imageUploader/ImageUploader";
import dynamic from "next/dynamic";
import { useModal } from "@/hooks/useModal";
import { useEditorSource } from "@/hooks/post/useEditorSource";
import { usePostSubmission } from "@/hooks/post/usePostSubmission";
import { useCategoriesQuery } from "@/queries/category";
import { useTagsQuery } from "@/queries/tag";
import { getErrorMessage } from "@/lib/utils/error";
import type { TagData } from "@/types/tag";
import { DEFAULT_POST_FONT, POST_FONTS } from "@/lib/constants/post";
import type { PostFont } from "@/types/post";
import WriteHeader from "@/components/writeHeader/WriteHeader";
import DraftPicker from "@/components/draftPicker/DraftPicker";
import type { DraftContent, DraftResponse } from "@/types/api/draft";
import PostSettingModal from "@/components/postSettingModal/PostSettingModal";
import PostContent from "@/components/post/PostContent";
import { usePostRecovery } from "@/hooks/post/usePostRecovery";

const MDEditor = dynamic(() => import("@uiw/react-md-editor"), { ssr: false });

const PostEditor = () => {
  const { theme } = useContext(ThemeContext);
  const { status, data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const draftId = searchParams.get("draft") || "";
  const detachedDraftContent = useRef<DraftContent | null>(null);
  const [draftMessage, setDraftMessage] = useState("");
  const [showDraftPicker, setShowDraftPicker] = useState(false);
  const [uploading, setUploading] = useState(false);

  const isEditing: boolean = searchParams.get("edit") === "true";
  const editSlug: string = searchParams.get("slug") || "";

  const isAuthenticated = status === "authenticated";
  const source = useEditorSource({
    account: session?.user?.email ?? "local",
    authenticated: isAuthenticated,
    editing: isEditing,
    slug: editSlug,
    draftId,
  });
  const { draft, setDraft, markInitialized, initialContent } = source;

  const {
    save,
    publish,
    isSubmitting,
    isSavingDraft: draftBusy,
  } = usePostSubmission({
    isEditing,
    editSlug,
    draft,
    uploading,
  });

  const {
    data: categories = [],
    isLoading: isCategoriesLoading,
    isError: isCategoriesError,
    error: categoriesError,
    refetch: refetchCategories,
  } = useCategoriesQuery(isAuthenticated);
  const {
    data: availableTags = [],
    isLoading: isTagsLoading,
    isError: isTagsError,
    error: tagsError,
    refetch: refetchTags,
  } = useTagsQuery(isAuthenticated);
  const isLoading = isAuthenticated && (!source.ready || isCategoriesLoading || isTagsLoading);
  const error = source.error || categoriesError || tagsError;
  const dataError = error ? getErrorMessage(error, "데이터를 불러올 수 없습니다.") : null;
  const retryData = () => {
    if (source.error) source.retry();
    if (isCategoriesError) void refetchCategories();
    if (isTagsError) void refetchTags();
  };

  useEffect(() => {
    if (isAuthenticated && isEditing && !editSlug) {
      alert("수정할 게시글의 slug가 없습니다.");
      router.push("/write");
    }
  }, [isAuthenticated, isEditing, editSlug, router]);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/");
  }, [status, router]);

  const [value, setValue] = useState<string>("");
  const {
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
  } = useEditorImages({ value, setValue });

  const [fontFamily, setFontFamily] = useState<PostFont>(DEFAULT_POST_FONT);
  const [title, setTitle] = useState<string>("");
  const [catSlug, setCatSlug] = useState<string>("");
  const [tags, setTags] = useState<TagData[]>([]);
  const [isPublished, setIsPublished] = useState<boolean>(false);
  const [slugInput, setSlugInput] = useState("");
  const [tagInput, setTagInput] = useState<string>("");

  const { isOpen: showSettingsModal, openModal, closeModal } = useModal();
  const settingsBeforeOpen = useRef<Pick<
    DraftContent,
    "slugInput" | "catSlug" | "tags" | "isPublished" | "thumbnailImg" | "tagInput"
  > | null>(null);

  useEffect(() => {
    settingsBeforeOpen.current = null;
    closeModal();
  }, [source.target.key, session?.user?.email, closeModal]);

  const editorContent: DraftContent = {
    slugInput,
    fontFamily,
    title,
    value,
    uploadedImages,
    thumbnailImg,
    catSlug,
    tags,
    isPublished,
    tagInput,
  };
  const applyRecoveredContent = useCallback(
    (restored: DraftContent) => {
      detachedDraftContent.current = null;
      setFontFamily(normalizePostFont(restored.fontFamily));
      setTitle(restored.title);
      setValue(restored.value);
      restoreImages(restored);
      setCatSlug(restored.catSlug);
      setTags(restored.tags);
      setIsPublished(restored.isPublished);
      setSlugInput(isEditing ? editSlug : (restored.slugInput ?? ""));
      setTagInput(restored.tagInput);
      markInitialized();
    },
    [isEditing, editSlug, restoreImages, markInitialized]
  );
  const notifyRecovered = useCallback(() => {
    toast.success("작성 중이던 내용을 복구했습니다.", { id: "post-recovery" });
  }, []);
  const {
    message: postRecoveryMessage,
    hasChanges,
    markDraftSaved,
    clearAfterPublish: clearPostRecovery,
    removeDraftRecovery,
  } = usePostRecovery({
    account: session?.user?.email ?? "local",
    target: source.target.key,
    enabled: source.ready,
    initialContent,
    content: editorContent,
    serverUpdatedAt: !isEditing ? draft?.updatedAt : undefined,
    replacementContent: !isEditing && !draftId ? detachedDraftContent.current : null,
    onRestore: applyRecoveredContent,
    onRecovered: notifyRecovered,
  });

  const handleSaveDraft = async () => {
    setDraftMessage("");
    try {
      const result = await save(editorContent);
      if (result.status === "invalid") {
        setDraftMessage(result.message);
        return;
      }
      if (result.status === "blocked") return;
      setDraft(result.draft);
      markDraftSaved(result.content);
      settingsBeforeOpen.current = null;
      closeModal();
      if (!draftId) router.replace(`/write?draft=${encodeURIComponent(result.draft.id)}`);
    } catch (error) {
      setDraftMessage(getErrorMessage(error, "초안을 저장하지 못했습니다."));
    }
  };

  const handleSelectDraft = (selected: DraftResponse) => {
    if (selected.id === draft?.id) {
      setShowDraftPicker(false);
      return;
    }
    if (
      hasChanges &&
      !window.confirm("저장하지 않은 변경사항이 있습니다. 선택한 초안을 불러올까요?")
    )
      return;
    setShowDraftPicker(false);
    router.replace(`/write?draft=${encodeURIComponent(selected.id)}`);
  };

  const handleDeletedDraft = (deleted: DraftResponse) => {
    removeDraftRecovery(deleted.id);
    if (deleted.id === draft?.id) {
      detachedDraftContent.current = editorContent;
      setDraft(null);
      setShowDraftPicker(false);
      router.replace("/write");
    }
  };

  const handleOpenSettings = () => {
    settingsBeforeOpen.current = {
      slugInput,
      catSlug,
      tags: [...tags],
      isPublished,
      thumbnailImg,
      tagInput,
    };
    setDraftMessage("");
    openModal();
  };

  const handleCancelSettings = () => {
    const previous = settingsBeforeOpen.current;
    if (previous) {
      setSlugInput(previous.slugInput);
      setCatSlug(previous.catSlug);
      setTags(previous.tags);
      setIsPublished(previous.isPublished);
      setThumbnailImg(previous.thumbnailImg);
      setTagInput(previous.tagInput);
    }
    settingsBeforeOpen.current = null;
    setDraftMessage("");
    closeModal();
  };

  const handleSubmitPost = async () => {
    try {
      const result = await publish(editorContent);
      if (result.status === "blocked") return;
      if (result.status === "invalid") return alert(result.message);
      clearPostRecovery();
      if (result.updated) alert("게시글이 성공적으로 수정되었습니다.");
      settingsBeforeOpen.current = null;
      closeModal();
      router.push(`/posts/${result.slug}`);
    } catch (err) {
      alert(getErrorMessage(err, "게시글 저장 중 오류가 발생했습니다."));
    }
  };

  const customCommands = createImageCommands({
    onUpload: requestImageUpload,
    onOpenGrid: openGrid,
  });

  const header = (
    <WriteHeader
      isEditing={isEditing}
      disabled={status !== "authenticated" || isLoading || !!dataError || isSubmitting || uploading}
      onOpenDrafts={() => setShowDraftPicker(true)}
      onOpenSettings={handleOpenSettings}
    />
  );

  if (status === "loading" || (isLoading && !dataError)) {
    return (
      <>
        {header}
        <main className={styles.loading}>Loading...</main>
      </>
    );
  }

  if (status === "unauthenticated") {
    return null;
  }

  if (dataError) {
    return (
      <>
        {header}
        <main className={styles.loading}>
          데이터를 불러오지 못했습니다: {dataError} <button onClick={retryData}>다시 시도</button>
        </main>
      </>
    );
  }

  return (
    <>
      {header}
      <main className={styles.container}>
        <fieldset className={styles.editorFields} disabled={isSubmitting}>
          <input
            type="text"
            placeholder="Title"
            className={styles.titleInput}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {!isEditing && draft && (
            <p role="status" className={styles.postRecoveryStatus}>
              초안 · 마지막 저장:{" "}
              {draft.updatedAt
                ? new Date(draft.updatedAt).toLocaleString("ko-KR")
                : "저장 시각 없음"}
            </p>
          )}
          {postRecoveryMessage && (
            <p role="status" className={styles.postRecoveryStatus}>
              {postRecoveryMessage}
            </p>
          )}
          <ImageUploader
            onUploadingChange={setUploading}
            onImagesUploaded={handleImagesUploaded}
            onUploadRequested={rememberImagePosition}
            triggerUpload={triggerImageUpload}
            onUploadTriggered={resetImageUploadTrigger}
          />

          <EditorImageList
            images={uploadedImages}
            thumbnail={thumbnailImg}
            captions={imageCaptions}
            onCaptionChange={changeCaption}
            onRemove={removeImage}
          />

          <div
            ref={editorContainerRef}
            data-color-mode={theme === "dark" ? "dark" : "light"}
            className={styles.editorContainer}
            style={{ "--post-font-family": POST_FONTS[fontFamily].family } as CSSProperties}
          >
            <MDEditor
              value={value}
              onChange={(val) => setValue(val || "")}
              height={560}
              minHeight={400}
              components={{
                preview: (source) => (
                  <PostContent desc={source} isDark={theme === "dark"} fontFamily={fontFamily} />
                ),
              }}
              textareaProps={{ "aria-label": "본문", placeholder: "여기에 이야기를 적어보세요…" }}
              commands={[
                fontFamilyCommand(fontFamily, setFontFamily),
                ...formattingCommands,
                ...customCommands,
              ]}
            />
          </div>

          {uploading && <p role="status">사진 업로드가 끝나면 저장할 수 있습니다.</p>}
          {draftMessage && <p role="status">{draftMessage}</p>}
        </fieldset>

        {showDraftPicker && (
          <DraftPicker
            currentId={draft?.id}
            onClose={() => setShowDraftPicker(false)}
            onDeleted={handleDeletedDraft}
            onSelect={handleSelectDraft}
          />
        )}

        {gridColumns !== null && (
          <ImageGridPicker
            columns={gridColumns}
            images={gridImages}
            onClose={closeGrid}
            onConfirm={insertGrid}
          />
        )}
        {showSettingsModal && (
          <PostSettingModal
            isOpen={showSettingsModal}
            postTitle={title}
            slugInput={slugInput}
            setSlugInput={setSlugInput}
            onClose={handleCancelSettings}
            catSlug={catSlug}
            setCatSlug={setCatSlug}
            isPublished={isPublished}
            setIsPublished={setIsPublished}
            tagInput={tagInput}
            setTagInput={setTagInput}
            tags={tags}
            setTags={setTags}
            categories={categories}
            availableTags={availableTags}
            onSaveDraft={isEditing ? undefined : handleSaveDraft}
            isEditing={isEditing}
            isSavingDraft={draftBusy}
            feedback={draftMessage}
            onPublish={handleSubmitPost}
            isSubmitting={isSubmitting || uploading}
            uploadedImages={uploadedImages}
            thumbnailImg={thumbnailImg}
            setThumbnailImg={setThumbnailImg}
          />
        )}
      </main>
    </>
  );
};

export default PostEditor;
