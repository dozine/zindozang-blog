import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { postResponseSchema } from "@/lib/zod/post";
import { parseApiResponse, readApiError } from "@/lib/zod/response";
import type {
  CreatePostRequest,
  CreatePostResponse,
  PostDetailResponse,
  UpdatePostRequest,
} from "@/types/api/post";

export async function fetchPostBySlug(slug: string): Promise<PostDetailResponse> {
  const response = await fetch(API_ENDPOINTS.posts.detail(slug), { cache: "no-store" });

  if (!response.ok) {
    const message = await readApiError(response, "게시글을 불러올 수 없습니다.");
    throw new Error(message);
  }

  return parseApiResponse(response, postResponseSchema);
}

export async function createPost(createBody: CreatePostRequest): Promise<CreatePostResponse> {
  const response = await fetch(API_ENDPOINTS.posts.list, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(createBody),
  });

  if (!response.ok) {
    const message = await readApiError(response, "게시글 작성에 실패했습니다.");
    throw new Error(message);
  }

  return parseApiResponse(response, postResponseSchema);
}

export async function updatePost(slug: string, updateBody: UpdatePostRequest): Promise<void> {
  const response = await fetch(API_ENDPOINTS.posts.detail(slug), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updateBody),
  });

  if (!response.ok) {
    const message = await readApiError(response, "게시글 수정에 실패했습니다.");
    throw new Error(message);
  }
}

export async function deletePost(slug: string): Promise<void> {
  if (!slug) throw new Error("Slug is required for deletion.");

  const response = await fetch(API_ENDPOINTS.posts.detail(slug), {
    method: "DELETE",
    cache: "no-store",
  });

  if (!response.ok) {
    const message = await readApiError(response, "Failed to delete post");
    throw new Error(message);
  }
}
