import { Prisma } from "@prisma/client";
import { errorResponse, type ApiErrorCode } from "./errors";

import { ServerError } from "@/server/errors";

export { ServerError } from "@/server/errors";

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
