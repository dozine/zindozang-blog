import { API_ENDPOINTS } from "@/lib/api/endpoints";
import {
  categoryTitleSchema,
  categoryListResponseSchema,
  createCategoryResponseSchema,
} from "@/lib/zod/category";
import { parseApiResponse, readApiError } from "@/lib/zod/response";
import type {
  CategoryListResponse,
  CategoryResponse,
  CreateCategoryRequest,
  DeleteCategoryRequest,
} from "@/types/api/category";

export async function fetchCategories(): Promise<CategoryListResponse> {
  const response = await fetch(API_ENDPOINTS.categories.list, { cache: "no-store" });

  if (!response.ok) {
    const message = await readApiError(response, "카테고리를 불러올 수 없습니다.");
    throw new Error(message);
  }

  return parseApiResponse(response, categoryListResponseSchema);
}

export async function addCategory(title: string): Promise<CategoryResponse> {
  const parsed = categoryTitleSchema.safeParse(title);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0].message);
  }

  const body: CreateCategoryRequest = { title: parsed.data };
  const response = await fetch(API_ENDPOINTS.categories.list, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const message = await readApiError(response, `카테고리 추가 실패 (${response.status})`);
    throw new Error(message);
  }

  const data = await parseApiResponse(response, createCategoryResponseSchema);
  return data.category;
}

export async function deleteCategory(categoryId: DeleteCategoryRequest["id"]): Promise<void> {
  const response = await fetch(API_ENDPOINTS.categories.byId(categoryId), {
    method: "DELETE",
  });

  if (!response.ok) {
    const message = await readApiError(response, `카테고리 삭제 실패 (${response.status})`);
    throw new Error(message);
  }

  // 삭제 성공 시 body가 비어있을 수 있으므로 JSON 파싱 생략
}
