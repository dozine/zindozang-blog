import { NextResponse } from "next/server";

import { API_ERRORS, type ApiErrorCode, type ApiErrorResponse } from "@/lib/errors/definitions";

/** 고정 메시지는 정의에서 관리하고, 입력 검증 실패에만 구체적인 메시지를 지정한다. */
export function errorResponse(
  code: ApiErrorCode,
  options: { message?: string; data?: unknown } = {}
): NextResponse<ApiErrorResponse> {
  const definition = API_ERRORS[code];
  const body: ApiErrorResponse = { code, message: options.message ?? definition.message };
  if (options.data !== undefined) {
    body.data = options.data;
  }

  return NextResponse.json(body, { status: definition.status });
}
