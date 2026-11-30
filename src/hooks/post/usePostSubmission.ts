"use client";

import { useRef } from "react";
import { useCreatePost, useUpdatePost } from "@/queries/post";
import { useSaveDraft, usePublishDraft } from "@/queries/draft";
import { postSlugInputSchema } from "@/lib/zod/post";
import type { DraftContent, DraftResponse } from "@/types/api/draft";
import type { UpdatePostRequest } from "@/types/api/post";

interface SubmissionOptions {
  isEditing: boolean;
  editSlug: string;
  draft: DraftResponse | null;
  uploading: boolean;
}

type PublishResult =
  | { status: "blocked" }
  | { status: "invalid"; message: string }
  | { status: "success"; slug: string; updated: boolean };

type SaveResult =
  | { status: "blocked" }
  | { status: "success"; draft: DraftResponse; content: DraftContent };

/** 편집 상태를 API의 공통 필드로 변환한다. 수정 요청에는 주소를 포함하지 않는다. */
function toPostFields(content: DraftContent): UpdatePostRequest {
  return {
    title: content.title,
    desc: content.value,
    fontFamily: content.fontFamily,
    // 첫 사진을 썸네일로 사용하는 계약을 유지하며 전체 관리 목록을 보존한다.
    img: [...new Set([content.thumbnailImg, ...content.uploadedImages].filter(Boolean))],
    catSlug: content.catSlug || null,
    tags: content.tags.map((tag) => tag.id),
    isPublished: content.isPublished,
  };
}

export function usePostSubmission({ isEditing, editSlug, draft, uploading }: SubmissionOptions) {
  const { mutateAsync: createPost, isPending: isCreating } = useCreatePost();
  const { mutateAsync: updatePost, isPending: isUpdating } = useUpdatePost();
  const { mutateAsync: publishDraft, isPending: isPublishing } = usePublishDraft();
  const { mutateAsync: saveDraft, isPending: isSavingDraft } = useSaveDraft();
  // 렌더링이 갱신되기 전의 연속 클릭과 초안 저장·발행 사이의 중복 요청도 막는다.
  const inProgress = useRef(false);
  const isSubmitting = isCreating || isUpdating || isPublishing || isSavingDraft;

  async function save(content: DraftContent): Promise<SaveResult> {
    if (isEditing || uploading || inProgress.current || isSubmitting) return { status: "blocked" };
    inProgress.current = true;
    try {
      const saved = await saveDraft({
        ...(draft ? { id: draft.id, updatedAt: draft.updatedAt } : {}),
        content,
      });
      return { status: "success", draft: saved, content };
    } finally {
      inProgress.current = false;
    }
  }

  async function publish(content: DraftContent): Promise<PublishResult> {
    if (uploading || inProgress.current || isSubmitting) return { status: "blocked" };
    if (!content.title.trim()) return { status: "invalid", message: "제목을 입력해주세요." };
    if (!content.value.trim()) return { status: "invalid", message: "내용을 입력해주세요." };
    if (isEditing && !editSlug)
      return { status: "invalid", message: "수정할 게시글의 slug가 없습니다." };
    if (!isEditing) {
      const validation = postSlugInputSchema.safeParse(content.slugInput);
      if (!validation.success)
        return { status: "invalid", message: validation.error.issues[0].message };
    }
    inProgress.current = true;
    try {
      const fields = toPostFields(content);
      if (isEditing) {
        await updatePost({ slug: editSlug, body: fields });
        return { status: "success", slug: editSlug, updated: true };
      }
      const body = { ...fields, slug: content.slugInput };
      const post = draft
        ? await publishDraft({ id: draft.id, body: { ...body, updatedAt: draft.updatedAt } })
        : await createPost(body);
      return { status: "success", slug: post.slug, updated: false };
    } finally {
      inProgress.current = false;
    }
  }

  return { save, publish, isSubmitting, isSavingDraft };
}
