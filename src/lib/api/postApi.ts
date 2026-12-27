import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { postResponseSchema } from "@/lib/zod/post";
import { parseApiResponse, readApiError } from "@/lib/zod/response";
import type {
  CreatePostRequest,
  CreatePostResponse,
  PostDetailResponse,
  UpdatePostRequest,
  UpdatePostResponse,
} from "@/types/api/post";

export async function fetchPostBySlug(slug: string): Promise<PostDetailResponse> {
  const response = await fetch(API_ENDPOINTS.posts.detail(slug), {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    const message = await readApiError(response, "게시글을 불러올 수 없습니다.");
    throw new Error(message);
  }

  const data = await parseApiResponse(response, postResponseSchema);
  return data;
}

export async function createPost(body: CreatePostRequest): Promise<CreatePostResponse> {
  const response = await fetch(API_ENDPOINTS.posts.list, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const message = await readApiError(response, "게시글 작성에 실패했습니다.");
    throw new Error(message);
  }

  const data = await parseApiResponse(response, postResponseSchema);
  return data;
}

export async function updatePost(
  slug: string,
  body: UpdatePostRequest
): Promise<UpdatePostResponse> {
  const response = await fetch(API_ENDPOINTS.posts.detail(slug), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const message = await readApiError(response, "게시글 수정에 실패했습니다.");
    throw new Error(message);
  }

  const data = await parseApiResponse(response, postResponseSchema);
  return data;
}

export async function deletePost(slug: string): Promise<void> {
  const response = await fetch(API_ENDPOINTS.posts.detail(slug), {
    method: "DELETE",
    cache: "no-store",
  });

  if (!response.ok) {
    const message = await readApiError(response, "게시글 삭제에 실패했습니다.");
    throw new Error(message);
  }
}
