/** @jest-environment node */
import { Prisma } from "@prisma/client";
import { API_ERRORS } from "@/lib/errors/definitions";
import type { ApiErrorCode } from "@/lib/errors/definitions";
import { errorResponse } from "@/server/errors/errorResponse";
import { ServerError } from "@/server/errors/serverError";
import { NextRequest } from "next/server";
import { POST as createCategory } from "@/app/api/categories/route";
import { GET as readDrafts } from "@/app/api/drafts/route";
import { createCategory as createCategoryService } from "@/server/categories/categoryService";
import { listDrafts } from "@/server/drafts/draftService";
import { getAuthSession } from "@/server/auth/session";

jest.mock("@/server/auth/session", () => ({ getAuthSession: jest.fn() }));
jest.mock("@/server/categories/categoryService", () => ({ createCategory: jest.fn() }));
jest.mock("@/server/drafts/draftService", () => ({ listDrafts: jest.fn() }));

const originalAdminEmail = process.env.MYEMAIL;
beforeEach(() => {
  jest.resetAllMocks();
  process.env.MYEMAIL = "admin@example.test";
  jest.mocked(getAuthSession).mockResolvedValue({
    user: { email: "admin@example.test" },
    expires: "2099-01-01",
  });
});
afterEach(() => {
  if (originalAdminEmail === undefined) delete process.env.MYEMAIL;
  else process.env.MYEMAIL = originalAdminEmail;
});

async function categoryFailure(error: unknown) {
  jest.mocked(createCategoryService).mockRejectedValueOnce(error);
  return createCategory(
    new NextRequest("http://localhost/api/categories", {
      method: "POST",
      body: JSON.stringify({ title: "Notes" }),
    })
  );
}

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
    const response = await categoryFailure(error);
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ code, message });
  }
);

test.each([
  ["P2002", "POST_ALREADY_EXISTS"],
  ["P2034", "DRAFT_CONFLICT"],
])("Service에서 변환한 초안 오류를 HTTP 응답으로 보낸다: %s", async (_dbCode, code) => {
  jest.mocked(listDrafts).mockRejectedValueOnce(new ServerError(code as ApiErrorCode));
  const response = await readDrafts();
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ code });
});

test("Service에서 변환한 카테고리 중복 오류를 HTTP 응답으로 보낸다", async () => {
  const response = await categoryFailure(new ServerError("CATEGORY_ALREADY_EXISTS"));
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ code: "CATEGORY_ALREADY_EXISTS" });
});

test.each([
  new Error("private detail"),
  prismaError("P2025"),
  prismaError("P2002"),
  { code: "DRAFT_CONFLICT" },
])("알 수 없거나 매핑되지 않은 예외는 상세 내용을 노출하지 않고 기록한다", async (error) => {
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    const response = await categoryFailure(error);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      code: "INTERNAL_SERVER_ERROR",
      message: "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
    });
    expect(log).toHaveBeenCalledWith("카테고리 생성 오류:", error);
  } finally {
    log.mockRestore();
  }
});

test.each(Object.keys(API_ERRORS) as ApiErrorCode[])(
  "정의된 서버 오류는 HTTP 상태와 code·message를 유지한다: %s",
  async (code) => {
    const response = await categoryFailure(new ServerError(code));
    expect(response.status).toBe(API_ERRORS[code].status);
    expect(response.headers.get("Content-Type")).toContain("application/json");
    expect(await response.json()).toEqual({ code, message: API_ERRORS[code].message });
  }
);

test("입력 검증 오류는 상세 안내를 사용하고 중복 오류는 추가 데이터를 유지한다", async () => {
  const invalid = errorResponse("INVALID_REQUEST", { message: "태그 이름을 입력해주세요." });
  expect(invalid.status).toBe(400);
  expect(await invalid.json()).toEqual({
    code: "INVALID_REQUEST",
    message: "태그 이름을 입력해주세요.",
  });

  const data = { existingTag: { id: "tag-1", name: "React" } };
  const duplicate = errorResponse("TAG_ALREADY_EXISTS", { data });
  expect(duplicate.status).toBe(409);
  expect(await duplicate.json()).toEqual({
    code: "TAG_ALREADY_EXISTS",
    message: API_ERRORS.TAG_ALREADY_EXISTS.message,
    data,
  });
});
