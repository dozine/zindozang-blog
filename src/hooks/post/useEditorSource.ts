"use client";

import { useCallback, useState } from "react";
import { usePostQuery } from "@/queries/post";
import { useDraftQuery } from "@/queries/draft";
import { normalizePostFont } from "@/lib/utils/post";
import type { DraftContent, DraftResponse } from "@/types/api/draft";

type EditorTarget =
  | { mode: "new"; key: "new" }
  | { mode: "draft"; key: `draft:${string}`; id: string }
  | { mode: "edit"; key: `edit:${string}`; slug: string };

interface SourceOptions {
  account: string;
  authenticated: boolean;
  editing: boolean;
  slug: string;
  draftId: string;
}

/** 서버 원본 준비와 대상별 최초 적용 시점을 관리한다. 편집 중 값은 소유하지 않는다. */
export function useEditorSource({ account, authenticated, editing, slug, draftId }: SourceOptions) {
  const target: EditorTarget = editing
    ? { mode: "edit", key: `edit:${slug}`, slug }
    : draftId
      ? { mode: "draft", key: `draft:${draftId}`, id: draftId }
      : { mode: "new", key: "new" };
  const identity = JSON.stringify([account, target.key]);
  const [initializedIdentity, setInitializedIdentity] = useState<string | null>(null);
  const [draftSnapshot, setDraftSnapshot] = useState<{
    identity: string;
    draft: DraftResponse | null;
  } | null>(null);
  const initialized = initializedIdentity === identity;
  const postQuery = usePostQuery(slug, authenticated && target.mode === "edit" && !!slug);
  const draftQuery = useDraftQuery(draftId, authenticated && target.mode === "draft");
  const query = target.mode === "edit" ? postQuery : target.mode === "draft" ? draftQuery : null;
  const fresh = !!query?.isFetchedAfterMount && !query.isFetching && !query.isError && !!query.data;
  const ready = authenticated && (target.mode === "new" || initialized || fresh);
  const draft =
    initialized && draftSnapshot?.identity === identity
      ? draftSnapshot.draft
      : target.mode === "draft" && fresh
        ? (draftQuery.data ?? null)
        : null;

  const markInitialized = useCallback(() => {
    setInitializedIdentity(identity);
    // 최초 서버 버전을 고정해 백그라운드 재조회가 저장 버전을 바꾸지 않게 한다.
    setDraftSnapshot({
      identity,
      draft: target.mode === "draft" ? (draftQuery.data ?? null) : null,
    });
  }, [identity, target.mode, draftQuery.data]);
  const setDraft = useCallback(
    (saved: DraftResponse | null) => {
      setDraftSnapshot({ identity, draft: saved });
    },
    [identity]
  );

  const post = target.mode === "edit" && fresh ? postQuery.data : null;
  const images = post?.img ?? [];
  const initialContent: DraftContent = draft?.content ?? {
    fontFamily: normalizePostFont(post?.fontFamily),
    slugInput: post?.slug ?? "",
    title: post?.title ?? "",
    value: post?.desc ?? "",
    uploadedImages: images,
    thumbnailImg: images[0] ?? "",
    catSlug: post?.catSlug ?? "",
    tags: post?.tags ?? [],
    isPublished: Boolean(post?.isPublished),
    tagInput: "",
  };
  return {
    target,
    ready,
    initialContent,
    draft,
    setDraft,
    markInitialized,
    error: query?.error ?? null,
    retry: () => {
      if (query) void query.refetch();
    },
  };
}
