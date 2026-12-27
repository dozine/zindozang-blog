/** @jest-environment node */
import prisma from "@/lib/db/prisma";
import { createCategory, deleteCategory } from "@/server/categories/categoryService";
import { createTag, getTag, deleteTag } from "@/server/tags/tagService";
import { createPost, getPost, updatePost, deletePost } from "@/server/posts/postService";
import { saveDraft, getDraft, deleteDraft, publishDraft } from "@/server/drafts/draftService";
import { trackVisitor } from "@/server/visitors/visitorService";
import type { CreateTagRequest } from "@/types/api/tag";
import type { CreatePostRequest } from "@/types/api/post";
import type { SaveDraftRequest } from "@/types/api/draft";

jest.mock("@/lib/db/prisma", () => ({
  __esModule: true,
  default: {
    category: { findUnique: jest.fn(), create: jest.fn() },
    tag: { findUnique: jest.fn(), create: jest.fn() },
    post: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
    $transaction: jest.fn(),
  },
}));
const email = "admin@example.test";
const originalAdminEmail = process.env.MYEMAIL;
beforeEach(() => {
  jest.resetAllMocks();
  process.env.MYEMAIL = email;
});
afterEach(() => {
  if (originalAdminEmail === undefined) delete process.env.MYEMAIL;
  else process.env.MYEMAIL = originalAdminEmail;
});

const tooManyTags = Array.from({ length: 6 }, (_, i) => `tag-${i}`);
const draftContent = {
  title: "",
  value: "",
  slugInput: "",
  fontFamily: "serif" as const,
  uploadedImages: [],
  thumbnailImg: "",
  catSlug: "",
  isPublished: false,
  tagInput: "",
  tags: tooManyTags.map((id) => ({ id, name: id })),
};

const invalidCases: Array<[string, () => Promise<unknown>]> = [
  [
    "게시글 생성: 태그 6개",
    () => createPost({ title: "Title", desc: "Body", tags: tooManyTags }, email),
  ],
  [
    "게시글 수정: 태그 6개",
    () => updatePost("hello", { title: "Title", desc: "Body", tags: tooManyTags }, email),
  ],
  ["초안 저장: 태그 6개", () => saveDraft({ content: draftContent }, email)],
  [
    "초안 발행: 태그 6개",
    () =>
      publishDraft(
        "draft-1",
        { title: "Title", desc: "Body", tags: tooManyTags, updatedAt: null },
        email
      ),
  ],
  ["카테고리 생성: 빈 이름", () => createCategory({ title: " " }, email)],
  ["카테고리 삭제: 빈 ID", () => deleteCategory(" ", email)],
  ["태그 생성: 빈 이름", () => createTag({ name: " " }, email)],
  ["태그 생성: null 입력", () => createTag(null as unknown as CreateTagRequest, email)],
  ["태그 조회: 잘못된 ID", () => getTag("undefined")],
  ["태그 삭제: 빈 ID", () => deleteTag(" ", email)],
  ["게시글 생성: 빈 제목", () => createPost({ title: " ", desc: "Body" }, email)],
  [
    "게시글 생성: 잘못된 본문 타입",
    () => createPost({ title: "Title", desc: 42 } as unknown as CreatePostRequest, email),
  ],
  [
    "게시글 생성: 잘못된 주소",
    () => createPost({ title: "Title", desc: "Body", slug: "!!!" }, email),
  ],
  [
    "게시글 생성: 잘못된 태그 ID",
    () => createPost({ title: "Title", desc: "Body", tags: [""] }, email),
  ],
  ["게시글 조회: 빈 주소", () => getPost(" ", email)],
  ["게시글 수정: 빈 본문", () => updatePost("hello", { title: "Title", desc: " " }, email)],
  [
    "게시글 수정: 잘못된 주소",
    () => updatePost("undefined", { title: "Title", desc: "Body" }, email),
  ],
  ["게시글 삭제: 빈 주소", () => deletePost(" ", email)],
  ["초안 저장: content 누락", () => saveDraft({} as SaveDraftRequest, email)],
  ["초안 조회: 빈 ID", () => getDraft(" ", email)],
  ["초안 삭제: 잘못된 ID", () => deleteDraft("undefined", { updatedAt: null }, email)],
  ["초안 삭제: 잘못된 버전", () => deleteDraft("draft-1", { updatedAt: "invalid" }, email)],
  [
    "초안 발행: 빈 제목",
    () => publishDraft("draft-1", { title: " ", desc: "Body", updatedAt: null }, email),
  ],
  [
    "초안 발행: 잘못된 버전",
    () => publishDraft("draft-1", { title: "Title", desc: "Body", updatedAt: "invalid" }, email),
  ],
  [
    "방문 기록: 너무 긴 경로",
    () => trackVisitor({ landingPath: "/".repeat(513) }, "https://example.test"),
  ],
  [
    "방문 기록: 너무 긴 유입 주소",
    () => trackVisitor({ referrer: "a".repeat(2049) }, "https://example.test"),
  ],
];

test.each(invalidCases)(
  "Service 직접 호출은 잘못된 입력을 DB 접근 전에 차단한다: %s",
  async (_name, run) => {
    await expect(run()).rejects.toMatchObject({ name: "ServerError", code: "INVALID_REQUEST" });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.category.findUnique).not.toHaveBeenCalled();
    expect(prisma.category.create).not.toHaveBeenCalled();
    expect(prisma.tag.findUnique).not.toHaveBeenCalled();
    expect(prisma.tag.create).not.toHaveBeenCalled();
    expect(prisma.post.findUnique).not.toHaveBeenCalled();
    expect(prisma.post.findFirst).not.toHaveBeenCalled();
    expect(prisma.post.update).not.toHaveBeenCalled();
  }
);

test("관리자 권한은 null 입력의 검증보다 먼저 확인한다", async () => {
  await expect(createTag(null as unknown as CreateTagRequest, null)).rejects.toMatchObject({
    code: "UNAUTHORIZED",
  });
  expect(prisma.tag.findUnique).not.toHaveBeenCalled();
});
