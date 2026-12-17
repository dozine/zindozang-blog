import { z } from "zod";
import { requiredText } from "./common";

export const categoryTitleSchema = z
  .string({ error: "카테고리 이름을 입력해주세요." })
  .trim()
  .min(1, "카테고리 이름을 입력해주세요.")
  .regex(/^[A-Za-z0-9 -]+$/, "카테고리 이름은 영문, 숫자, 공백, 하이픈만 사용할 수 있습니다.")
  .regex(/[A-Za-z0-9]/, "카테고리 이름에 영문 또는 숫자를 포함해주세요.");

export const createCategorySchema = z.object({
  title: categoryTitleSchema,
  img: z.string({ error: "이미지 형식을 확인해주세요." }).nullable().optional(),
});

export const deleteCategorySchema = z.object({
  id: requiredText("카테고리 id가 없습니다."),
});

export const categoryResponseSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  img: z.string().nullable(),
});
export const categoryListResponseSchema = z.array(categoryResponseSchema);
export const createCategoryResponseSchema = z.object({
  message: z.string(),
  category: categoryResponseSchema,
});

export const deleteCategoryResponseSchema = z.object({
  message: z.string(),
  deleted: categoryResponseSchema,
});
