import { API_ERRORS, type ApiErrorCode } from "@/lib/api/errors/definitions";

/** 서버 작업 중 발생한 예상 가능한 실패. 트랜잭션 안에서는 throw하여 롤백한다. */
export class ServerError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode) {
    super(API_ERRORS[code].message);
    this.name = "ServerError";
    this.code = code;
  }
}
