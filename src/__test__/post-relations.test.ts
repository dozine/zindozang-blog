/** @jest-environment node */
import { NextRequest } from "next/server";
import prisma from "@/lib/db/prisma";
import { POST as create } from "@/app/api/posts/route";
import { PUT as update } from "@/app/api/posts/[slug]/route";
import { POST as save } from "@/app/api/drafts/route";
import { POST as publish } from "@/app/api/drafts/[id]/publish/route";

jest.mock("@/server/auth/session", () => ({
  getAuthSession: jest.fn(async () => ({ user: { email: "admin@example.test" } })),
}));
jest.mock("@/lib/db/prisma", () => ({
  __esModule: true,
  default: {
    post: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    category: { findUnique: jest.fn() },
    tag: { findMany: jest.fn() },
    postTag: { create: jest.fn(), deleteMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));
const db = prisma as unknown as {
  post: Record<string, jest.Mock>;
  category: { findUnique: jest.Mock };
  tag: { findMany: jest.Mock };
  postTag: Record<string, jest.Mock>;
  $transaction: jest.Mock;
};
const previousEmail = process.env.MYEMAIL;
afterEach(() => {
  if (previousEmail === undefined) delete process.env.MYEMAIL;
  else process.env.MYEMAIL = previousEmail;
});
const post = {
  id: "post-1",
  slug: "hello",
  draftSlug: null,
  status: "PUBLISHED",
  title: "Title",
  desc: "Body",
  createdAt: new Date(),
  updatedAt: new Date(),
  fontFamily: "serif",
  img: [],
  views: 0,
  userEmail: "admin@example.test",
  isPublished: true,
  catSlug: "notes",
  tags: [],
  user: { id: "user-1", name: "Admin", image: null },
};
function request(body: unknown) {
  return new NextRequest("http://localhost/api/test", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
const postBody = (tags: string[], catSlug: string | null) => ({
  title: "Title",
  desc: "Body",
  slug: "hello",
  tags,
  catSlug,
  updatedAt: post.updatedAt.toISOString(),
});
const draftBody = (tags: string[], catSlug: string | null) => ({
  content: {
    title: "",
    value: "",
    slugInput: "",
    fontFamily: "serif",
    uploadedImages: [],
    thumbnailImg: "",
    catSlug: catSlug ?? "",
    tags: tags.map((id) => ({ id, name: "Tag" })),
    isPublished: true,
    tagInput: "",
  },
});
const operations = [
  ["게시글 생성", (tags: string[], cat: string | null) => create(request(postBody(tags, cat)))],
  [
    "게시글 수정",
    (tags: string[], cat: string | null) =>
      update(request(postBody(tags, cat)), { params: Promise.resolve({ slug: "hello" }) }),
  ],
  ["초안 저장", (tags: string[], cat: string | null) => save(request(draftBody(tags, cat)))],
  [
    "초안 발행",
    (tags: string[], cat: string | null) =>
      publish(request(postBody(tags, cat)), { params: Promise.resolve({ id: "post-1" }) }),
  ],
] as const;
beforeEach(() => {
  jest.clearAllMocks();
  process.env.MYEMAIL = "admin@example.test";
  db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(db));
  db.post.findUnique.mockResolvedValue(post);
  db.post.findUniqueOrThrow.mockResolvedValue(post);
  db.post.create.mockResolvedValue(post);
  db.post.updateMany.mockResolvedValue({ count: 1 });
  db.category.findUnique.mockResolvedValue({ slug: "notes" });
  db.tag.findMany.mockImplementation(async ({ where }) =>
    where.id.in.map((id: string) => ({ id }))
  );
});
function expectNoWrites() {
  expect(db.post.create).not.toHaveBeenCalled();
  expect(db.post.update).not.toHaveBeenCalled();
  expect(db.post.updateMany).not.toHaveBeenCalled();
  expect(db.postTag.create).not.toHaveBeenCalled();
  expect(db.postTag.deleteMany).not.toHaveBeenCalled();
}
describe.each(operations)("%s 관계 검증", (name, run) => {
  const successStatus = name === "게시글 생성" || name === "초안 저장" ? 201 : 200;
  test("태그 6개는 DB 작업 전에 거절한다", async () => {
    const tags = Array.from({ length: 6 }, (_, i) => `tag-${i}`);
    const response = await run(tags, null);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: "INVALID_REQUEST",
      message: "태그는 최대 5개까지만 추가할 수 있습니다.",
    });
    expect(db.$transaction).not.toHaveBeenCalled();
    expectNoWrites();
  });

  test("태그 5개까지는 저장할 수 있다", async () => {
    const tags = Array.from({ length: 5 }, (_, i) => `tag-${i}`);
    const response = await run(tags, null);
    expect(response.status).toBe(successStatus);
    expect(db.postTag.create).toHaveBeenCalledTimes(5);
  });

  test("없는 카테고리는 쓰기 전에 CATEGORY_NOT_FOUND로 응답한다", async () => {
    db.category.findUnique.mockResolvedValue(null);
    const response = await run(["tag-1"], "missing");
    expect(response.status).toBe(404);
    expect((await response.json()).code).toBe("CATEGORY_NOT_FOUND");
    expectNoWrites();
  });
  test("일부 태그가 없으면 쓰기 전에 TAG_NOT_FOUND로 응답한다", async () => {
    db.tag.findMany.mockResolvedValue([{ id: "tag-1" }]);
    const response = await run(["tag-1", "missing"], "notes");
    expect(response.status).toBe(404);
    expect((await response.json()).code).toBe("TAG_NOT_FOUND");
    expectNoWrites();
  });
  test("중복 태그는 한 번만 조회하고 연결한다", async () => {
    const response = await run(["tag-1", "tag-1"], "notes");
    expect(response.status).toBe(successStatus);
    expect(db.tag.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["tag-1"] } },
      select: { id: true },
    });
    expect(db.postTag.create).toHaveBeenCalledTimes(1);
    expect(db.postTag.create).toHaveBeenCalledWith({ data: { postId: post.id, tagId: "tag-1" } });
  });
  test("미분류와 빈 태그 목록도 저장할 수 있다", async () => {
    expect((await run([], null)).status).toBe(successStatus);
    expect(db.category.findUnique).not.toHaveBeenCalled();
    expect(db.tag.findMany).not.toHaveBeenCalled();
    expect(db.postTag.create).not.toHaveBeenCalled();
  });
});

const updateContext = { params: Promise.resolve({ slug: "hello" }) };

test("게시글 수정에서 태그와 이미지를 생략하면 기존 데이터를 보존한다", async () => {
  const existing = {
    ...post,
    img: ["old.png"],
    tags: [{ tag: { id: "tag-1", name: "React" } }],
  };
  db.post.findUnique.mockResolvedValue(existing);
  const response = await update(request({ title: "Updated", desc: "Updated body" }), updateContext);
  expect(response.status).toBe(200);
  expect(db.postTag.deleteMany).not.toHaveBeenCalled();
  expect(db.postTag.create).not.toHaveBeenCalled();
  expect(db.tag.findMany).not.toHaveBeenCalled();
  const data = db.post.update.mock.calls[0][0].data;
  expect(data).not.toHaveProperty("img");
  expect(data.title).toBe("Updated");
  expect(db.category.findUnique).toHaveBeenCalledWith({ where: { slug: "notes" } });
  expect(await response.json()).toMatchObject({
    img: ["old.png"],
    tags: [{ id: "tag-1", name: "React" }],
  });
});

test("게시글 수정에서 빈 태그 배열은 기존 연결을 전부 삭제한다", async () => {
  const response = await update(request({ title: "Title", desc: "Body", tags: [] }), updateContext);
  expect(response.status).toBe(200);
  expect(db.postTag.deleteMany).toHaveBeenCalledWith({ where: { postId: post.id } });
  expect(db.postTag.create).not.toHaveBeenCalled();
  expect(db.post.update.mock.calls[0][0].data).not.toHaveProperty("img");
});

test.each([
  [[], []],
  [null, []],
  ["", []],
  [["new.png"], ["new.png"]],
  ["new.png", ["new.png"]],
])("게시글 수정에서 명시한 이미지만 교체한다: %p", async (img, expected) => {
  const response = await update(request({ title: "Title", desc: "Body", img }), updateContext);
  expect(response.status).toBe(200);
  expect(db.post.update.mock.calls[0][0].data.img).toEqual(expected);
  expect(db.postTag.deleteMany).not.toHaveBeenCalled();
  expect(db.postTag.create).not.toHaveBeenCalled();
});

test("태그를 생략해도 변경한 카테고리의 존재 여부는 검증한다", async () => {
  db.category.findUnique.mockResolvedValue(null);
  const response = await update(
    request({ title: "Title", desc: "Body", catSlug: "missing" }),
    updateContext
  );
  expect(response.status).toBe(404);
  expect((await response.json()).code).toBe("CATEGORY_NOT_FOUND");
  expectNoWrites();
});
