/** @jest-environment node */
import { Prisma } from "@prisma/client";
import { ServerError } from "@/server/errors/serverError";
import { serverErrorResponse } from "@/server/errors/serverErrorResponse";
import { draftErrorResponse } from "@/server/errors/draftErrorResponse";

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError("private database detail", {
    code,
    clientVersion: "test",
  });
}

test.each([
  ["CATEGORY_NOT_FOUND", 404, "카테고리를 찾을 수 없습니다."],
  ["DRAFT_CONFLICT", 409, "초안이 변경되었습니다. 다시 불러와주세요."],
] as const)(
  "공통 서버 예외는 도메인 코드와 정의된 메시지를 유지한다: %s",
  async (code, status, message) => {
    const error = new ServerError(code);
    expect(error).toBeInstanceOf(Error);
    const response = serverErrorResponse(error, { context: "test" });
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ code, message });
  }
);

test.each([
  ["P2002", "POST_ALREADY_EXISTS"],
  ["P2034", "DRAFT_CONFLICT"],
])("초안의 DB 오류 매핑을 유지한다: %s", async (dbCode, code) => {
  const response = draftErrorResponse(prismaError(dbCode));
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ code });
});

test("동일한 DB 오류도 호출 도메인의 매핑을 사용한다", async () => {
  const response = serverErrorResponse(prismaError("P2002"), {
    context: "category",
    prismaErrors: { P2002: "CATEGORY_ALREADY_EXISTS" },
  });
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ code: "CATEGORY_ALREADY_EXISTS" });
});

test.each([new Error("private detail"), prismaError("P2025"), { code: "DRAFT_CONFLICT" }])(
  "알 수 없거나 매핑되지 않은 예외는 상세 내용을 노출하지 않고 기록한다",
  async (error) => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = serverErrorResponse(error, { context: "test" });
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({
        code: "INTERNAL_SERVER_ERROR",
        message: "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
      });
      expect(log).toHaveBeenCalledWith("test", error);
    } finally {
      log.mockRestore();
    }
  }
);
