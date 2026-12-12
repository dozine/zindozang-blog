import { NextResponse } from "next/server";
import { COMMON_ERRORS } from "./errors/common";
import { CATEGORY_ERRORS } from "./errors/category";
import { TAG_ERRORS } from "./errors/tag";
import { POST_ERRORS } from "./errors/post";
import { DRAFT_ERRORS } from "./errors/draft";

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

/** 고정 메시지는 정의에서 관리하고, 입력 검증 실패에만 구체적인 메시지를 지정한다. */
export function errorResponse(
  code: ApiErrorCode,
  options: { message?: string; data?: unknown } = {}
) {
  const definition = API_ERRORS[code];
  const body: ApiErrorResponse = { code, message: options.message ?? definition.message };
  if (options.data !== undefined) body.data = options.data;
  return NextResponse.json(body, { status: definition.status });
}
