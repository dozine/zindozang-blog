import { API_ENDPOINTS } from "@/lib/api/endpoints";
import {
  draftResponseSchema,
  draftListResponseSchema,
  deleteDraftResponseSchema,
} from "@/lib/zod/draft";
import type {
  DraftListResponse,
  DraftDetailResponse,
  SaveDraftRequest,
  SaveDraftResponse,
  PublishDraftRequest,
  PublishDraftResponse,
  DeleteDraftInput,
  DeleteDraftResponse,
} from "@/types/api/draft";
import { postResponseSchema } from "@/lib/zod/post";
import { parseApiResponse, readApiError } from "@/lib/zod/response";

export async function listDrafts(): Promise<DraftListResponse> {
  const response = await fetch(API_ENDPOINTS.drafts.list, { cache: "no-store" });

  if (!response.ok) {
    const message = await readApiError(response, "초안 요청에 실패했습니다.");
    throw new Error(message);
  }

  return parseApiResponse(response, draftListResponseSchema);
}

export async function loadDraft(id: string): Promise<DraftDetailResponse> {
  const response = await fetch(API_ENDPOINTS.drafts.detail(id), { cache: "no-store" });

  if (!response.ok) {
    const message = await readApiError(response, "초안 요청에 실패했습니다.");
    throw new Error(message);
  }

  return parseApiResponse(response, draftResponseSchema);
}

export async function saveDraft(body: SaveDraftRequest): Promise<SaveDraftResponse> {
  const response = await fetch(API_ENDPOINTS.drafts.list, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const message = await readApiError(response, "초안 요청에 실패했습니다.");
    throw new Error(message);
  }

  return parseApiResponse(response, draftResponseSchema);
}

export async function publishDraft(
  id: string,
  body: PublishDraftRequest
): Promise<PublishDraftResponse> {
  const response = await fetch(API_ENDPOINTS.drafts.publish(id), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const message = await readApiError(response, "초안 요청에 실패했습니다.");
    throw new Error(message);
  }

  return parseApiResponse(response, postResponseSchema);
}

export async function deleteDraft(draft: DeleteDraftInput): Promise<DeleteDraftResponse> {
  const response = await fetch(API_ENDPOINTS.drafts.detail(draft.id), {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ updatedAt: draft.updatedAt }),
  });

  if (!response.ok) {
    const message = await readApiError(response, "초안 요청에 실패했습니다.");
    throw new Error(message);
  }

  return parseApiResponse(response, deleteDraftResponseSchema);
}
