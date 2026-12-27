/** @jest-environment node */
import { Prisma } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { ServerError } from "@/server/errors/serverError";
import { createCategory, deleteCategory } from "@/server/categories/categoryService";
import { createTag, deleteTag, DuplicateTagError } from "@/server/tags/tagService";
import { getPost, createPost, updatePost, deletePost } from "@/server/posts/postService";
import {
  listDrafts,
  getDraft,
  saveDraft,
  deleteDraft,
  publishDraft,
} from "@/server/drafts/draftService";
import type { ApiErrorCode } from "@/lib/errors/definitions";

jest.mock("@/lib/db/prisma", () => ({
  __esModule: true,
  default: {
    category: { findUnique: jest.fn(), create: jest.fn(), delete: jest.fn() },
    tag: { findUnique: jest.fn(), create: jest.fn() },
    post: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

const email = "admin@example.test";
const originalAdminEmail = process.env.MYEMAIL;
const content = {
  title: "",
  value: "",
  slugInput: "",
  fontFamily: "serif" as const,
  uploadedImages: [],
  thumbnailImg: "",
  catSlug: "",
  tags: [],
  isPublished: false,
  tagInput: "",
};

beforeEach(() => {
  jest.resetAllMocks();
  process.env.MYEMAIL = email;
  jest.mocked(prisma.category.findUnique).mockResolvedValue(null);
  jest.mocked(prisma.tag.findUnique).mockResolvedValue(null);
  jest.mocked(prisma.post.findUnique).mockResolvedValue({
    id: "post-1",
    userEmail: email,
    isPublished: true,
    status: "PUBLISHED",
  } as never);
});
afterEach(() => {
  if (originalAdminEmail === undefined) delete process.env.MYEMAIL;
  else process.env.MYEMAIL = originalAdminEmail;
});

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError("private DB detail", {
    code,
    clientVersion: "test",
  });
}

const operations: Array<{
  name: string;
  run: () => Promise<unknown>;
  fail: (error: unknown) => void;
  mappings: Array<[string, ApiErrorCode]>;
}> = [
  {
    name: "카테고리 생성",
    run: () => createCategory({ title: "Notes" }, email),
    fail: (error) => {
      jest.mocked(prisma.category.create).mockRejectedValueOnce(error);
    },
    mappings: [["P2002", "CATEGORY_ALREADY_EXISTS"]],
  },
  {
    name: "카테고리 삭제",
    run: () => deleteCategory("category-1", email),
    fail: (error) => {
      jest
        .mocked(prisma.category.findUnique)
        .mockResolvedValue({ id: "category-1", slug: "notes" } as never);
      jest.mocked(prisma.$transaction).mockRejectedValueOnce(error);
    },
    mappings: [["P2025", "CATEGORY_NOT_FOUND"]],
  },
  {
    name: "태그 생성",
    run: () => createTag({ name: "React" }, email),
    fail: (error) => {
      jest.mocked(prisma.tag.create).mockRejectedValueOnce(error);
    },
    mappings: [["P2002", "TAG_ALREADY_EXISTS"]],
  },
  {
    name: "태그 삭제",
    run: () => deleteTag("tag-1", email),
    fail: (error) => {
      jest.mocked(prisma.$transaction).mockRejectedValueOnce(error);
    },
    mappings: [["P2025", "TAG_NOT_FOUND"]],
  },
  {
    name: "게시글 조회",
    run: () => getPost("hello", email),
    fail: (error) => {
      jest.mocked(prisma.post.update).mockRejectedValueOnce(error);
    },
    mappings: [["P2025", "POST_NOT_FOUND"]],
  },
  {
    name: "게시글 생성",
    run: () => createPost({ title: "Title", desc: "Body" }, email),
    fail: (error) => {
      jest.mocked(prisma.$transaction).mockRejectedValueOnce(error);
    },
    mappings: [["P2002", "POST_ALREADY_EXISTS"]],
  },
  {
    name: "게시글 수정",
    run: () => updatePost("hello", { title: "Title", desc: "Body" }, email),
    fail: (error) => {
      jest.mocked(prisma.$transaction).mockRejectedValueOnce(error);
    },
    mappings: [
      ["P2002", "POST_ALREADY_EXISTS"],
      ["P2025", "POST_NOT_FOUND"],
    ],
  },
  {
    name: "게시글 삭제",
    run: () => deletePost("hello", email),
    fail: (error) => {
      jest.mocked(prisma.$transaction).mockRejectedValueOnce(error);
    },
    mappings: [["P2025", "POST_NOT_FOUND"]],
  },

  {
    name: "초안 저장",
    run: () => saveDraft({ content }, email),
    fail: (error) => {
      jest.mocked(prisma.$transaction).mockRejectedValueOnce(error);
    },
    mappings: [
      ["P2002", "POST_ALREADY_EXISTS"],
      ["P2034", "DRAFT_CONFLICT"],
    ],
  },
  {
    name: "초안 삭제",
    run: () => deleteDraft("draft-1", { updatedAt: null }, email),
    fail: (error) => {
      jest.mocked(prisma.$transaction).mockRejectedValueOnce(error);
    },
    mappings: [["P2034", "DRAFT_CONFLICT"]],
  },
  {
    name: "초안 발행",
    run: () => publishDraft("draft-1", { title: "Title", desc: "Body", updatedAt: null }, email),
    fail: (error) => {
      jest.mocked(prisma.$transaction).mockRejectedValueOnce(error);
    },
    mappings: [
      ["P2002", "POST_ALREADY_EXISTS"],
      ["P2034", "DRAFT_CONFLICT"],
    ],
  },
];

describe.each(operations)("$name의 Prisma 오류 처리", ({ run, fail, mappings }) => {
  test.each(mappings)("%s를 %s로 변환한다", async (dbCode, code) => {
    fail(prismaError(dbCode));
    await expect(run()).rejects.toMatchObject({ name: "ServerError", code });
  });

  test.each([new Error("unexpected"), prismaError("P1001"), new ServerError("FORBIDDEN")])(
    "변환 대상이 아닌 오류는 원본 그대로 전달한다",
    async (error) => {
      fail(error);
      await expect(run()).rejects.toBe(error);
    }
  );
});

test("카테고리 삭제는 트랜잭션 콜백 이후의 실패도 변환한다", async () => {
  jest
    .mocked(prisma.category.findUnique)
    .mockResolvedValue({ id: "category-1", slug: "notes" } as never);
  const commitError = prismaError("P2025");
  jest.mocked(prisma.$transaction).mockImplementationOnce(async (callback: any) => {
    await callback(prisma);
    throw commitError;
  });
  await expect(deleteCategory("category-1", email)).rejects.toMatchObject({
    code: "CATEGORY_NOT_FOUND",
  });
  expect(prisma.category.delete).toHaveBeenCalled();
});

describe.each([
  ["초안 목록", () => listDrafts(email), () => jest.mocked(prisma.post.findMany)],
  ["초안 조회", () => getDraft("draft-1", email), () => jest.mocked(prisma.post.findFirst)],
])("%s의 오류 전달", (_name, run, query) => {
  test.each([
    prismaError("P2002"),
    prismaError("P2034"),
    new Error("unexpected"),
    new ServerError("FORBIDDEN"),
  ])("조회 오류를 원본 그대로 전달한다: %p", async (error) => {
    query().mockRejectedValueOnce(error);
    await expect(run()).rejects.toBe(error);
  });
});

test("초안 삭제는 P2002를 게시글 중복 오류로 변환하지 않는다", async () => {
  const error = prismaError("P2002");
  jest.mocked(prisma.$transaction).mockRejectedValueOnce(error);
  await expect(deleteDraft("draft-1", { updatedAt: null }, email)).rejects.toBe(error);
});

test("태그 동시 생성의 P2002는 재조회한 기존 태그를 담아 전달한다", async () => {
  const tag = { id: "tag-1", name: "React" };
  jest.mocked(prisma.tag.findUnique).mockResolvedValueOnce(null).mockResolvedValueOnce(tag);
  jest.mocked(prisma.tag.create).mockRejectedValueOnce(prismaError("P2002"));

  const failure = createTag({ name: " React " }, email);
  await expect(failure).rejects.toBeInstanceOf(DuplicateTagError);
  await expect(failure).rejects.toMatchObject({ code: "TAG_ALREADY_EXISTS", existingTag: tag });
  expect(prisma.tag.findUnique).toHaveBeenNthCalledWith(1, { where: { name: "React" } });
  expect(prisma.tag.findUnique).toHaveBeenNthCalledWith(2, { where: { name: "React" } });
  expect(prisma.tag.create).toHaveBeenCalledTimes(1);
});

test("P2002 이후 기존 태그가 사라졌으면 일반 중복 오류를 유지한다", async () => {
  jest.mocked(prisma.tag.create).mockRejectedValueOnce(prismaError("P2002"));
  const failure = createTag({ name: "React" }, email);
  await expect(failure).rejects.toMatchObject({ code: "TAG_ALREADY_EXISTS" });
  await expect(failure).rejects.not.toBeInstanceOf(DuplicateTagError);
  expect(prisma.tag.findUnique).toHaveBeenCalledTimes(2);
});

test("중복 태그 재조회 자체가 실패하면 해당 오류를 그대로 전달한다", async () => {
  const error = new Error("lookup failed");
  jest.mocked(prisma.tag.findUnique).mockResolvedValueOnce(null).mockRejectedValueOnce(error);
  jest.mocked(prisma.tag.create).mockRejectedValueOnce(prismaError("P2002"));
  await expect(createTag({ name: "React" }, email)).rejects.toBe(error);
});
