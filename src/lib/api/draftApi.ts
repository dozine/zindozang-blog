import { API_ENDPOINTS } from "@/lib/api/endpoints";
import {
  draftResponseSchema,
  draftListResponseSchema,
  deleteDraftResponseSchema,
} from "@/lib/zod/draft";
import { postResponseSchema } from "@/lib/zod/post";
import { parseApiResponse, readApiError } from "@/lib/zod/response";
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

export async function listDrafts(): Promise<DraftListResponse> {
  const response = await fetch(API_ENDPOINTS.drafts.list, { method: "GET", cache: "no-store" });

  if (!response.ok) {
    const message = await readApiError(response, "초안 요청에 실패했습니다.");
    throw new Error(message);
  }

  const data = await parseApiResponse(response, draftListResponseSchema);
  return data;
}

export async function loadDraft(id: string): Promise<DraftDetailResponse> {
  const response = await fetch(API_ENDPOINTS.drafts.detail(id), {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    const message = await readApiError(response, "초안 요청에 실패했습니다.");
    throw new Error(message);
  }

  const data = await parseApiResponse(response, draftResponseSchema);
  return data;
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

  const data = await parseApiResponse(response, draftResponseSchema);
  return data;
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

  const data = await parseApiResponse(response, postResponseSchema);
  return data;
}

export async function deleteDraft(draft: DeleteDraftInput): Promise<DeleteDraftResponse> {
  const body: Pick<DeleteDraftInput, "updatedAt"> = { updatedAt: draft.updatedAt };
  const response = await fetch(API_ENDPOINTS.drafts.detail(draft.id), {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const message = await readApiError(response, "초안 요청에 실패했습니다.");
    throw new Error(message);
  }

  const data = await parseApiResponse(response, deleteDraftResponseSchema);
  return data;
}
