/** @jest-environment node */
import { createPost, updatePost, deletePost } from "@/server/posts/postService";
import {
  listDrafts,
  getDraft,
  saveDraft,
  deleteDraft,
  publishDraft,
} from "@/server/drafts/draftService";
import type { SaveDraftRequest, PublishDraftRequest } from "@/types/api/draft";
import prisma from "@/lib/db/prisma";
import { createCategory, deleteCategory } from "@/server/categories/categoryService";
import { createTag, deleteTag } from "@/server/tags/tagService";

jest.mock("@/lib/db/prisma", () => ({
  __esModule: true,
  default: {
    category: { findUnique: jest.fn(), create: jest.fn() },
    tag: { findUnique: jest.fn(), create: jest.fn() },
    post: { updateMany: jest.fn() },
    postTag: { deleteMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));

const originalAdminEmail = process.env.MYEMAIL;
beforeEach(() => {
  jest.resetAllMocks();
  process.env.MYEMAIL = "admin@example.test";
});
afterEach(() => {
  if (originalAdminEmail === undefined) delete process.env.MYEMAIL;
  else process.env.MYEMAIL = originalAdminEmail;
});

const mutations = [
  ["게시글 생성", (email?: string | null) => createPost({ title: "Title", desc: "Body" }, email)],
  [
    "게시글 수정",
    (email?: string | null) => updatePost("hello", { title: "Title", desc: "Body" }, email),
  ],
  ["게시글 삭제", (email?: string | null) => deletePost("hello", email)],
  ["초안 목록", (email?: string | null) => listDrafts(email)],
  ["초안 조회", (email?: string | null) => getDraft("draft-1", email)],
  ["초안 저장", (email?: string | null) => saveDraft({} as SaveDraftRequest, email)],
  ["초안 삭제", (email?: string | null) => deleteDraft("draft-1", { updatedAt: null }, email)],
  [
    "초안 발행",
    (email?: string | null) => publishDraft("draft-1", {} as PublishDraftRequest, email),
  ],
  ["카테고리 생성", (email?: string | null) => createCategory({ title: "Notes" }, email)],
  ["카테고리 삭제", (email?: string | null) => deleteCategory("category-1", email)],
  ["태그 생성", (email?: string | null) => createTag({ name: "React" }, email)],
  ["태그 삭제", (email?: string | null) => deleteTag("tag-1", email)],
] as const;

function expectNoDatabaseAccess() {
  expect(prisma.category.findUnique).not.toHaveBeenCalled();
  expect(prisma.category.create).not.toHaveBeenCalled();
  expect(prisma.tag.findUnique).not.toHaveBeenCalled();
  expect(prisma.tag.create).not.toHaveBeenCalled();
  expect(prisma.post.updateMany).not.toHaveBeenCalled();
  expect(prisma.postTag.deleteMany).not.toHaveBeenCalled();
  expect(prisma.$transaction).not.toHaveBeenCalled();
}

describe.each(mutations)("%s 서버 서비스 권한 검사", (_name, mutate) => {
  test.each([undefined, null, ""])("로그인 정보 %s로 직접 호출하면 거절한다", async (email) => {
    await expect(mutate(email)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expectNoDatabaseAccess();
  });

  test("로그인했어도 관리자가 아니면 DB 접근 전에 거절한다", async () => {
    await expect(mutate("reader@example.test")).rejects.toMatchObject({ code: "FORBIDDEN" });
    expectNoDatabaseAccess();
  });

  test("관리자 설정이 없으면 로그인한 사용자도 거절한다", async () => {
    delete process.env.MYEMAIL;
    await expect(mutate("admin@example.test")).rejects.toMatchObject({ code: "FORBIDDEN" });
    expectNoDatabaseAccess();
  });
});

test("태그 생성은 서버에서 공백을 제거한 이름으로 중복 확인하고 저장한다", async () => {
  jest.mocked(prisma.tag.findUnique).mockResolvedValue(null);
  await createTag({ name: "  React  " }, "admin@example.test");
  expect(prisma.tag.findUnique).toHaveBeenCalledWith({ where: { name: "React" } });
  expect(prisma.tag.create).toHaveBeenCalledWith({ data: { name: "React" } });
});

test("앞뒤 공백만 다른 기존 태그는 중복으로 처리한다", async () => {
  const tag = { id: "tag-1", name: "React" };
  jest.mocked(prisma.tag.findUnique).mockResolvedValue(tag);
  await expect(createTag({ name: " React " }, "admin@example.test")).rejects.toMatchObject({
    code: "TAG_ALREADY_EXISTS",
    existingTag: tag,
  });
  expect(prisma.tag.create).not.toHaveBeenCalled();
});

test("서비스를 직접 호출해도 공백뿐인 태그는 저장하지 않는다", async () => {
  await expect(createTag({ name: " \t " }, "admin@example.test")).rejects.toMatchObject({
    code: "INVALID_REQUEST",
  });
  expectNoDatabaseAccess();
});

test("카테고리 주소는 이름에서 서버가 생성한다", async () => {
  jest.mocked(prisma.category.findUnique).mockResolvedValue(null);
  await createCategory({ title: "  Web -- Dev  " }, "admin@example.test");
  expect(prisma.category.findUnique).toHaveBeenCalledWith({ where: { slug: "web-dev" } });
  expect(prisma.category.create).toHaveBeenCalledWith({
    data: { title: "Web -- Dev", slug: "web-dev", img: null },
  });
});

test.each(["개발", "Next.js", "C++", "---", "   ", "Web_Dev", "Web\tDev"])(
  "잘못된 카테고리 이름 %s는 서버에서 거절한다",
  async (title) => {
    await expect(createCategory({ title }, "admin@example.test")).rejects.toMatchObject({
      code: "INVALID_REQUEST",
    });
    expectNoDatabaseAccess();
  }
);

test("표기가 달라도 생성된 주소가 같으면 중복 카테고리로 처리한다", async () => {
  jest
    .mocked(prisma.category.findUnique)
    .mockResolvedValue({ id: "category-1", title: "Web Dev", slug: "web-dev", img: null });
  await expect(createCategory({ title: "WEB-DEV" }, "admin@example.test")).rejects.toMatchObject({
    code: "CATEGORY_ALREADY_EXISTS",
  });
  expect(prisma.category.create).not.toHaveBeenCalled();
});
