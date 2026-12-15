import { COMMON_ERRORS } from "./common";
import { CATEGORY_ERRORS } from "./category";
import { TAG_ERRORS } from "./tag";
import { POST_ERRORS } from "./post";
import { DRAFT_ERRORS } from "./draft";

/** 도메인별 정의를 모아 공통 응답 함수에서 사용한다. */
export const API_ERRORS = {
  ...COMMON_ERRORS,
  ...CATEGORY_ERRORS,
  ...TAG_ERRORS,
  ...POST_ERRORS,
  ...DRAFT_ERRORS,
} as const;

export type ApiErrorCode = keyof typeof API_ERRORS;

export type ApiErrorResponse = { code: ApiErrorCode; message: string; data?: unknown };
