import { Prisma } from "@prisma/client";
import { API_ERRORS, errorResponse, type ApiErrorCode } from "./errors";

/** 서버 작업 중 발생한 예상 가능한 실패. 트랜잭션 안에서는 throw하여 롤백한다. */
export class ServerError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode) {
    super(API_ERRORS[code].message);
    this.name = "ServerError";
    this.code = code;
  }
}

/** DB 오류의 의미는 도메인에서 지정하고, 응답 변환과 예상 밖 오류 처리는 공유한다. */
export function serverErrorResponse(
  error: unknown,
  options: {
    context: string;
    prismaErrors?: Readonly<Partial<Record<string, ApiErrorCode>>>;
  }
) {
  if (error instanceof ServerError) return errorResponse(error.code);
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const code = options.prismaErrors?.[error.code];
    if (code) return errorResponse(code);
  }
  console.error(options.context, error);
  return errorResponse("INTERNAL_SERVER_ERROR");
}
