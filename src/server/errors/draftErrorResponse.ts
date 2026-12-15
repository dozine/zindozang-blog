import { serverErrorResponse } from "./serverErrorResponse";

/** 초안 작업에서 발생한 DB 예외의 도메인 의미를 지정한다. */
export function draftErrorResponse(error: unknown) {
  return serverErrorResponse(error, {
    context: "Draft error:",
    prismaErrors: {
      P2002: "POST_ALREADY_EXISTS",
      P2034: "DRAFT_CONFLICT",
    },
  });
}
