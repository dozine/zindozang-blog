import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { tagListResponseSchema, tagResponseSchema } from "@/lib/zod/tag";
import { parseApiResponse, readApiError } from "@/lib/zod/response";
import type {
  CreateTagRequest,
  TagByIdRequest,
  TagListResponse,
  TagResponse,
} from "@/types/api/tag";

type CreateTagResult = {
  status: "created" | "existing";
  tag: TagResponse;
};

export async function fetchAvailableTags(): Promise<TagListResponse> {
  const response = await fetch(API_ENDPOINTS.tags.list, { cache: "no-store" });

  if (!response.ok) {
    const message = await readApiError(response, "태그를 불러올 수 없습니다.");
    throw new Error(message);
  }

  return parseApiResponse(response, tagListResponseSchema);
}

export async function createTag(name: string): Promise<CreateTagResult> {
  if (!name.trim()) {
    throw new Error("태그 이름을 입력해주세요.");
  }

  const body: CreateTagRequest = { name: name.trim() };
  const response = await fetch(API_ENDPOINTS.tags.list, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  // 중복 태그는 선택 화면에서 사용할 수 있도록 기존 태그를 반환한다.
  if (response.status === 409) {
    const body: unknown = await response.json().catch(() => null);
    const existing = tagResponseSchema.safeParse(
      typeof body === "object" &&
        body !== null &&
        "data" in body &&
        typeof body.data === "object" &&
        body.data !== null &&
        "existingTag" in body.data
        ? body.data.existingTag
        : undefined
    );
    if (existing.success) {
      return { status: "existing", tag: existing.data };
    }

    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : "태그 생성에 실패했습니다.";
    throw new Error(message);
  }

  if (!response.ok) {
    const message = await readApiError(response, "태그 생성에 실패했습니다.");
    throw new Error(message);
  }

  const tag = await parseApiResponse(response, tagResponseSchema);
  return { status: "created", tag };
}

export async function deleteTag(tagId: TagByIdRequest["id"]): Promise<void> {
  const response = await fetch(API_ENDPOINTS.tags.detail(tagId), {
    method: "DELETE",
    cache: "no-store",
  });

  if (!response.ok) {
    const message = await readApiError(response, "태그 삭제에 실패했습니다.");
    throw new Error(message);
  }
}
