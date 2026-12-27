/** @jest-environment node */
import { publishedPostWhere } from "@/lib/data/postStatus";
import { Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import { duplicateTagResponseSchema } from "@/lib/zod/tag";
import prisma from "@/lib/db/prisma";
import { getAuthSession } from "@/server/auth/session";
import { GET as listPosts, POST as createPost } from "@/app/api/posts/route";
import {
  GET as readPost,
  PUT as updatePost,
  DELETE as deletePost,
} from "@/app/api/posts/[slug]/route";
import {
  GET as listCategories,
  POST as createCategory,
  DELETE as deleteCategory,
} from "@/app/api/categories/route";
import { GET as listTags, POST as createTag } from "@/app/api/tags/route";
import { GET as readTag, DELETE as deleteTag } from "@/app/api/tags/[id]/route";
import { GET as readVisitor, POST as trackVisitor } from "@/app/api/visitor/route";
import { getPostData, getPosts } from "@/lib/data/post";
import {
  createPost as createServerPost,
  updatePost as updateServerPost,
  deletePost as deleteServerPost,
} from "@/server/posts/postService";

jest.mock("@/server/auth/session", () => ({ getAuthSession: jest.fn() }));
jest.mock("@/lib/db/prisma", () => ({
  __esModule: true,
  default: {
    post: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    category: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(), delete: jest.fn() },
    tag: { findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), delete: jest.fn() },
    postTag: { create: jest.fn(), deleteMany: jest.fn() },
    visitor: { findUnique: jest.fn(), upsert: jest.fn() },
    visitorAttribution: { upsert: jest.fn() },
    siteStats: { findUnique: jest.fn(), upsert: jest.fn() },
    $transaction: jest.fn(),
  },
}));

const db = prisma as unknown as {
  post: {
    findMany: jest.Mock;
    count: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    updateMany: jest.Mock;
    delete: jest.Mock;
  };
  category: { findUnique: jest.Mock; findMany: jest.Mock; create: jest.Mock; delete: jest.Mock };
  tag: { findMany: jest.Mock; findUnique: jest.Mock; create: jest.Mock; delete: jest.Mock };
  postTag: { create: jest.Mock; deleteMany: jest.Mock };
  visitor: { findUnique: jest.Mock; upsert: jest.Mock };
  siteStats: { findUnique: jest.Mock; upsert: jest.Mock };
  $transaction: jest.Mock;
};
const date = new Date("2026-01-02T03:04:05.000Z");
const author = {
  id: "user-1",
  email: "admin@example.test",
  name: "Admin",
  image: null,
  emailVerified: date,
  internal: "secret",
};
const tag = { id: "tag-1", name: "React", internal: "secret" };
const category = { id: "category-1", slug: "notes", title: "Notes", img: null, internal: "secret" };
const post = {
  id: "post-1",
  createdAt: date,
  slug: "hello",
  title: "Hello",
  desc: "Body",
  img: [],
  views: 1,
  isPublished: true,
  catSlug: "notes",
  userEmail: author.email,
  internal: "secret",
};
const relation = { id: "relation-1", postId: post.id, tagId: tag.id, tag };
const publicPostFields = {
  fontFamily: "serif",
  id: post.id,
  createdAt: date.toISOString(),
  slug: post.slug,
  title: post.title,
  desc: post.desc,
  img: [],
  views: 1,
  isPublished: true,
  catSlug: "notes",
};
const publicAuthor = { id: author.id, name: author.name, image: null };
const publicTag = { id: tag.id, name: tag.name };
const publicCategory = { id: category.id, slug: category.slug, title: category.title, img: null };
const fullPost = { ...post, user: author, tags: [relation] };
const slugParams = { params: Promise.resolve({ slug: post.slug }) };
const tagParams = { params: Promise.resolve({ id: tag.id }) };
const request = (method = "GET", body?: object) =>
  new NextRequest("http://localhost/api/test", {
    method,
    ...(body
      ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }
      : {}),
  });

const originalAdminEmail = process.env.MYEMAIL;
afterEach(() => {
  if (originalAdminEmail === undefined) delete process.env.MYEMAIL;
  else process.env.MYEMAIL = originalAdminEmail;
});

beforeEach(() => {
  process.env.MYEMAIL = "admin@example.test";
  jest.resetAllMocks();
  db.category.findUnique.mockResolvedValue(category);
  db.tag.findMany.mockImplementation(async ({ where }) =>
    where.id.in.map((id: string) => ({ id }))
  );
  jest
    .mocked(getAuthSession)
    .mockResolvedValue({ user: { email: author.email }, expires: "2099-01-01" });
  db.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(db) : Promise.all(arg)
  );
});

test("post list and detail serialize their declared fields and dates", async () => {
  db.post.findMany.mockResolvedValue([fullPost]);
  db.post.count.mockResolvedValue(1);
  const list = await listPosts(request());
  expect(await list.json()).toEqual({
    posts: [{ ...publicPostFields, tags: [publicTag], user: { ...publicAuthor, image: "" } }],
    count: 1,
  });
  db.post.findUnique.mockResolvedValue(fullPost);
  db.post.update.mockResolvedValue(fullPost);
  const detail = await readPost(request(), slugParams);
  expect(await detail.json()).toEqual({
    ...publicPostFields,
    tags: [publicTag],
    user: publicAuthor,
  });
});

test("post creation and update preserve their response shapes", async () => {
  db.post.create.mockResolvedValue(post);
  db.post.findUnique.mockResolvedValue(fullPost);
  const created = await createPost(
    request("POST", { title: post.title, desc: post.desc, slug: post.slug })
  );
  expect(created.status).toBe(201);
  expect(await created.json()).toEqual({
    ...publicPostFields,
    tags: [publicTag],
    user: publicAuthor,
  });
  db.post.update.mockResolvedValue(post);
  const updated = await updatePost(
    request("PUT", { title: post.title, desc: post.desc }),
    slugParams
  );
  expect(updated.status).toBe(200);
  expect(await updated.json()).toEqual({
    ...publicPostFields,
    tags: [publicTag],
    user: publicAuthor,
  });
});

test("category list and creation expose only the declared fields", async () => {
  db.category.findUnique.mockResolvedValueOnce(null);
  db.category.findMany.mockResolvedValue([category]);
  db.category.create.mockResolvedValue(category);
  expect(await (await listCategories()).json()).toEqual([publicCategory]);
  const result = await createCategory(request("POST", { slug: "notes", title: "Notes" }));
  expect(result.status).toBe(201);
  expect(await result.json()).toEqual(publicCategory);
});

test("tag list, duplicate response and detail expose only declared fields", async () => {
  db.tag.findMany.mockResolvedValue([{ ...tag, _count: { posts: 1, internal: 3 } }]);
  expect(await (await listTags(request())).json()).toEqual([
    { ...publicTag, _count: { posts: 1 } },
  ]);
  db.tag.findUnique
    .mockResolvedValueOnce(tag)
    .mockResolvedValueOnce({ ...tag, posts: [{ ...relation, post }] });
  const duplicate = await createTag(request("POST", { name: " React " }));
  expect(duplicate.status).toBe(409);
  expect(await duplicate.json()).toEqual({
    code: "TAG_ALREADY_EXISTS",
    message: "이미 존재하는 태그 이름입니다.",
    data: { existingTag: publicTag },
  });
  const detail = await readTag(request(), tagParams);
  expect(await detail.json()).toEqual({
    ...publicTag,
    posts: [{ id: relation.id, postId: post.id, tagId: tag.id, post: publicPostFields }],
  });
  expect(db.tag.findUnique.mock.calls[1][0].include.posts.where).toEqual({
    post: { isPublished: true, AND: [publishedPostWhere] },
  });
});

test("server post views keep Date values and exclude database-only fields", async () => {
  db.post.findMany.mockResolvedValue([fullPost]);
  db.post.count.mockResolvedValue(1);
  const list = await getPosts({ page: 1 });
  if (!list) throw new Error("Expected posts");
  expect(list.posts[0]).toEqual({
    ...publicPostFields,
    createdAt: date,
    tags: [publicTag],
    user: { ...publicAuthor, image: "" },
  });
  db.post.findUnique.mockResolvedValue({ isPublished: true, userEmail: author.email });
  db.post.update.mockResolvedValue(fullPost);
  expect(await getPostData(post.slug)).toEqual({
    ...publicPostFields,
    createdAt: date,
    tags: [publicTag],
    user: publicAuthor,
    isAuthor: true,
  });
});

test("category deletion returns 204 without a body", async () => {
  db.category.findUnique.mockResolvedValueOnce(category);
  db.category.delete.mockResolvedValue(category);
  const response = await deleteCategory(
    new NextRequest("http://localhost/api/categories?id=category-1", { method: "DELETE" })
  );
  expect(response.status).toBe(204);
  expect(await response.text()).toBe("");
  expect(db.post.updateMany).toHaveBeenCalledWith({
    where: { catSlug: category.slug },
    data: { catSlug: null },
  });
  expect(db.category.delete).toHaveBeenCalledWith({ where: { id: "category-1" } });
});

test("tag creation returns data and deletion returns 204", async () => {
  db.tag.findUnique.mockResolvedValue(null);
  db.tag.create.mockResolvedValue(tag);
  expect(await (await createTag(request("POST", { name: "React" }))).json()).toEqual(publicTag);
  const deleted = await deleteTag(request("DELETE"), tagParams);
  expect(deleted.status).toBe(204);
  expect(await deleted.text()).toBe("");
});

test("visitor GET and both tracking outcomes match their contracts", async () => {
  db.visitor.findUnique.mockResolvedValue({ count: 2 });
  db.siteStats.findUnique.mockResolvedValue({ totalVisitors: 10 });
  expect(await (await readVisitor()).json()).toEqual({ todayVisitors: 2, totalVisitors: 10 });
  const visitedRequest = new NextRequest("http://localhost/api/visitor", {
    method: "POST",
    headers: { cookie: "visited=true" },
  });
  expect(await (await trackVisitor(visitedRequest)).json()).toEqual({
    todayVisitors: 2,
    totalVisitors: 10,
    counted: false,
  });
  db.visitor.upsert.mockResolvedValue({ count: 3 });
  db.siteStats.upsert.mockResolvedValue({ totalVisitors: 11 });
  const firstVisit = await trackVisitor(request("POST"));
  expect(await firstVisit.json()).toEqual({ todayVisitors: 3, totalVisitors: 11, counted: true });
  expect(firstVisit.cookies.get("visited")?.value).toBe("true");
});

test("unauthenticated users cannot create categories or tags", async () => {
  jest.mocked(getAuthSession).mockResolvedValue(null);
  expect((await createCategory(request("POST", { slug: "notes", title: "Notes" }))).status).toBe(
    401
  );
  expect((await createTag(request("POST", { name: "React" }))).status).toBe(401);
  expect(db.category.create).not.toHaveBeenCalled();
  expect(db.tag.create).not.toHaveBeenCalled();
});

test("private post detail is denied without returning its contents", async () => {
  jest.mocked(getAuthSession).mockResolvedValue(null);
  db.post.findUnique.mockResolvedValue({ ...fullPost, isPublished: false });
  const response = await readPost(request(), slugParams);
  expect(response.status).toBe(403);
  expect(await response.json()).toEqual({ code: "FORBIDDEN", message: "접근 권한이 없습니다." });
  expect(db.post.update).not.toHaveBeenCalled();
});

test("anonymous and other users do not receive author privileges or private author data", async () => {
  db.post.findUnique.mockResolvedValue({ isPublished: true, userEmail: author.email });
  db.post.update.mockResolvedValue(fullPost);

  jest.mocked(getAuthSession).mockResolvedValue(null);
  const anonymousView = await getPostData(post.slug);
  if (!anonymousView) throw new Error("Expected public post");
  expect(anonymousView.isAuthor).toBe(false);
  expect(JSON.stringify(anonymousView)).not.toContain(author.email);
  expect(JSON.stringify(anonymousView)).not.toContain("emailVerified");

  jest.mocked(getAuthSession).mockResolvedValue({
    user: { email: "reader@example.test" },
    expires: "2099-01-01",
  });
  const otherView = await getPostData(post.slug);
  if (!otherView) throw new Error("Expected public post");
  expect(otherView.isAuthor).toBe(false);
  expect(JSON.stringify(otherView)).not.toContain(author.email);
});

test("anonymous API responses omit author emails and verification dates, including nested tag posts", async () => {
  jest.mocked(getAuthSession).mockResolvedValue(null);
  db.post.findMany.mockResolvedValue([fullPost]);
  db.post.count.mockResolvedValue(1);
  db.post.findUnique.mockResolvedValue(fullPost);
  db.post.update.mockResolvedValue(fullPost);
  db.tag.findUnique.mockResolvedValue({ ...tag, posts: [{ ...relation, post }] });

  for (const response of [
    await listPosts(request()),
    await readPost(request(), slugParams),
    await readTag(request(), tagParams),
  ]) {
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(JSON.stringify(json)).not.toContain(author.email);
    expect(JSON.stringify(json)).not.toContain("userEmail");
    expect(JSON.stringify(json)).not.toContain("emailVerified");
  }
});

test("post edits and deletes continue checking ownership on the server", async () => {
  db.post.findUnique.mockResolvedValue(post);
  jest.mocked(getAuthSession).mockResolvedValue({
    user: { email: "reader@example.test" },
    expires: "2099-01-01",
  });
  const edit = await updatePost(request("PUT", { title: post.title, desc: post.desc }), slugParams);
  const deletion = await deletePost(request("DELETE"), slugParams);
  expect(edit.status).toBe(403);
  expect(deletion.status).toBe(403);
  expect(db.$transaction).not.toHaveBeenCalled();

  jest.mocked(getAuthSession).mockResolvedValue(null);
  expect(
    (await updatePost(request("PUT", { title: post.title, desc: post.desc }), slugParams)).status
  ).toBe(401);
  expect((await deletePost(request("DELETE"), slugParams)).status).toBe(401);
});

test("missing admin configuration does not expose unpublished posts to anonymous visitors", async () => {
  const originalAdminEmail = process.env.MYEMAIL;
  try {
    delete process.env.MYEMAIL;
    jest.mocked(getAuthSession).mockResolvedValue(null);
    db.post.findMany.mockResolvedValue([]);
    db.post.count.mockResolvedValue(0);

    await getPosts({ page: 1 });

    expect(db.post.findMany.mock.calls[0][0].where.OR).toEqual([{ isPublished: true }]);
  } finally {
    if (originalAdminEmail === undefined) delete process.env.MYEMAIL;
    else process.env.MYEMAIL = originalAdminEmail;
  }
});

test("a session without an email cannot remove the public-post filter", async () => {
  jest.mocked(getAuthSession).mockResolvedValue({
    user: { name: "No email" },
    expires: "2099-01-01",
  });
  db.post.findMany.mockResolvedValue([]);
  db.post.count.mockResolvedValue(0);

  const response = await listPosts(request());

  expect(response.status).toBe(200);
  expect(db.post.findMany.mock.calls[0][0].where.AND).toContainEqual(publishedPostWhere);
  expect(db.post.findMany.mock.calls[0][0].where.OR).toEqual([{ isPublished: true }]);
});

test("visitor tracking retries a transaction conflict and counts the visit", async () => {
  db.$transaction.mockRejectedValueOnce({ code: "P2034" });
  db.visitor.upsert.mockResolvedValue({ count: 3 });
  db.siteStats.upsert.mockResolvedValue({ totalVisitors: 11 });

  const response = await trackVisitor(request("POST"));

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ todayVisitors: 3, totalVisitors: 11, counted: true });
  expect(db.$transaction).toHaveBeenCalledTimes(2);
});

test("전체 글 조회는 미분류 글을 포함하고 카테고리 필터는 해당 글만 조회한다", async () => {
  const postWithoutCategory = { ...fullPost, catSlug: null };
  db.post.findMany.mockResolvedValue([postWithoutCategory]);
  db.post.count.mockResolvedValue(1);

  const all = await getPosts({ page: 1 });
  expect(all?.posts[0].catSlug).toBeNull();
  expect(db.post.findMany.mock.calls[0][0].where.catSlug).toBeUndefined();

  await getPosts({ page: 1, cat: "notes" });
  expect(db.post.findMany.mock.calls[1][0].where.catSlug).toBe("notes");
});

test("카테고리 없이 글을 생성하고 응답에도 null을 반환한다", async () => {
  const noCategory = { ...post, catSlug: null };
  db.post.create.mockResolvedValue(noCategory);
  db.post.findUnique.mockResolvedValue({ ...fullPost, catSlug: null });
  const response = await createPost(
    request("POST", { title: post.title, desc: post.desc, slug: post.slug, catSlug: null })
  );
  expect(response.status).toBe(201);
  expect((await response.json()).catSlug).toBeNull();
  expect(db.post.create.mock.calls[0][0].data.catSlug).toBeUndefined();
});

test("글 수정 시 null은 카테고리를 해제하고 생략은 기존 분류를 유지한다", async () => {
  db.post.findUnique.mockResolvedValue(fullPost);
  db.post.update.mockResolvedValue(post);
  const response = await updatePost(
    request("PUT", { title: post.title, desc: post.desc, catSlug: null }),
    slugParams
  );
  expect(response.status).toBe(200);
  expect(db.post.update.mock.calls[0][0].data.catSlug).toBeNull();

  await updatePost(request("PUT", { title: post.title, desc: post.desc }), slugParams);
  expect(db.post.update.mock.calls[1][0].data.catSlug).toBeUndefined();
});

test("글 수정 시 선택한 카테고리를 연결한다", async () => {
  db.category.findUnique.mockResolvedValue({ ...category, slug: "life" });
  db.post.findUnique.mockResolvedValue(fullPost);
  db.post.update.mockResolvedValue(post);
  const response = await updatePost(
    request("PUT", { title: post.title, desc: post.desc, catSlug: "life" }),
    slugParams
  );
  expect(response.status).toBe(200);
  expect(db.post.update.mock.calls[0][0].data.catSlug).toBe("life");
});

test("기존 미분류 slug도 일반 카테고리로 생성할 수 있다", async () => {
  const other = { ...category, slug: "uncategorized", title: "Uncategorized" };
  db.category.findUnique.mockResolvedValue(null);
  db.category.create.mockResolvedValue(other);

  const response = await createCategory(request("POST", { slug: other.slug, title: other.title }));

  expect(response.status).toBe(201);
  expect((await response.json()).slug).toBe(other.slug);
});

test("draft posts stay hidden from the detail endpoint even for their author", async () => {
  db.post.findUnique.mockResolvedValue({ ...fullPost, status: "DRAFT", isPublished: true });
  const response = await readPost(request(), slugParams);
  expect(response.status).toBe(404);
  expect(db.post.update).not.toHaveBeenCalled();
});

test("draft posts cannot be edited through the published post update endpoint", async () => {
  db.post.findUnique.mockResolvedValue({ ...fullPost, status: "DRAFT" });
  const response = await updatePost(request("PUT", { title: "Changed", desc: "Body" }), slugParams);
  expect(response.status).toBe(404);
  expect(db.post.update).not.toHaveBeenCalled();
});

test("server rendered detail never increments views or displays draft content", async () => {
  db.post.findUnique.mockResolvedValue({ ...fullPost, status: "DRAFT" });
  expect(await getPostData("hello")).toBeNull();
  expect(db.post.update).not.toHaveBeenCalled();
});

test("administrators also exclude drafts from the ordinary post list", async () => {
  const previousEmail = process.env.MYEMAIL;
  process.env.MYEMAIL = author.email;
  try {
    db.post.findMany.mockResolvedValue([]);
    db.post.count.mockResolvedValue(0);
    await listPosts(request());
    expect(db.post.findMany.mock.calls[0][0].where.AND).toContainEqual(publishedPostWhere);
  } finally {
    if (previousEmail === undefined) delete process.env.MYEMAIL;
    else process.env.MYEMAIL = previousEmail;
  }
});

test("post creation and update persist the selected body font", async () => {
  db.post.create.mockResolvedValue({ ...post, fontFamily: "nanum" });
  db.post.findUnique.mockResolvedValue({ ...fullPost, fontFamily: "nanum" });
  const response = await createPost(
    request("POST", { title: post.title, desc: post.desc, slug: post.slug, fontFamily: "nanum" })
  );
  expect(response.status).toBe(201);
  expect((await response.json()).fontFamily).toBe("nanum");
  expect(db.post.create).toHaveBeenCalledWith({
    data: expect.objectContaining({ fontFamily: "nanum" }),
  });
  db.post.update.mockResolvedValue({ ...post, fontFamily: "sans" });
  await updatePost(
    request("PUT", { title: post.title, desc: post.desc, fontFamily: "sans" }),
    slugParams
  );
  expect(db.post.update).toHaveBeenCalledWith(
    expect.objectContaining({ data: expect.objectContaining({ fontFamily: "sans" }) })
  );
});

test("unknown body fonts are rejected before writing a post", async () => {
  const response = await createPost(
    request("POST", {
      title: post.title,
      desc: post.desc,
      slug: post.slug,
      fontFamily: "arbitrary-font",
    })
  );
  expect(response.status).toBe(400);
  expect(db.post.create).not.toHaveBeenCalled();
});

test.each([undefined, "", "   "])("an empty optional slug uses the title: %s", async (slug) => {
  db.post.create.mockResolvedValue(post);
  db.post.findUnique.mockResolvedValue(fullPost);
  const response = await createPost(
    request("POST", {
      title: " 새 글 제목 ",
      desc: "본문",
      ...(slug !== undefined ? { slug } : {}),
    })
  );
  expect(response.status).toBe(201);
  expect(db.post.create).toHaveBeenCalledWith({
    data: expect.objectContaining({ slug: "새-글-제목" }),
  });
});

test("a custom slug overrides the title and is normalized", async () => {
  db.post.create.mockResolvedValue(post);
  db.post.findUnique.mockResolvedValue(fullPost);
  const response = await createPost(
    request("POST", { title: "원래 제목", desc: "본문", slug: "  My Custom 주소!  " })
  );
  expect(response.status).toBe(201);
  expect(db.post.create).toHaveBeenCalledWith({
    data: expect.objectContaining({ slug: "my-custom-주소" }),
  });
});

test("a duplicate slug returns a useful conflict response", async () => {
  db.post.create.mockRejectedValue(
    new Prisma.PrismaClientKnownRequestError("duplicate", {
      code: "P2002",
      clientVersion: "6.19.2",
      meta: { target: ["slug"] },
    })
  );
  const response = await createPost(
    request("POST", { title: "제목", desc: "본문", slug: "taken" })
  );
  expect(response.status).toBe(409);
  expect((await response.json()).message).toContain("다른 주소");
});

test.each(["!!!", "undefined"])("unusable custom slugs are rejected: %s", async (slug) => {
  expect((await createPost(request("POST", { title: "제목", desc: "본문", slug }))).status).toBe(
    400
  );
  expect(db.post.create).not.toHaveBeenCalled();
});

test("카테고리 중복은 공통 409 에러로 응답한다", async () => {
  db.category.findUnique.mockResolvedValue(category);
  const response = await createCategory(request("POST", { title: "Notes", slug: "notes" }));
  expect(response.status).toBe(409);
  expect(await response.json()).toEqual({
    code: "CATEGORY_ALREADY_EXISTS",
    message: "이미 사용 중인 slug입니다.",
  });
  expect(db.category.create).not.toHaveBeenCalled();
});

test("서버 오류는 내부 예외를 응답에 포함하지 않는다", async () => {
  const error = new Error("private database connection detail");
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    db.category.findMany.mockRejectedValueOnce(error);
    const response = await listCategories();
    expect(response.status).toBe(500);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({
      code: "INTERNAL_SERVER_ERROR",
      message: "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
    });
    expect(log).toHaveBeenCalledWith("카테고리 조회 오류:", error);
  } finally {
    log.mockRestore();
  }
});

test.each([
  ["게시글 목록", () => listPosts(request())],
  ["게시글 상세", () => readPost(request(), slugParams)],
  ["게시글 작성", () => createPost(request("POST", {}))],
  ["게시글 수정", () => updatePost(request("PUT", {}), slugParams)],
  ["게시글 삭제", () => deletePost(request("DELETE"), slugParams)],
] as const)("%s: 인증 조회 예외도 공통 JSON 오류로 응답한다", async (_name, handler) => {
  const error = new Error("private auth failure");
  jest.mocked(getAuthSession).mockRejectedValueOnce(error);
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    const response = await handler();
    expect(response.status).toBe(500);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({
      code: "INTERNAL_SERVER_ERROR",
      message: "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
    });
    expect(log).toHaveBeenCalled();
    expect(db.post.findMany).not.toHaveBeenCalled();
    expect(db.post.findUnique).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  } finally {
    log.mockRestore();
  }
});

test.each([
  ["카테고리 생성", () => createCategory(request("POST", {}))],
  ["카테고리 삭제", () => deleteCategory(request("DELETE"))],
  ["태그 생성", () => createTag(request("POST", {}))],
  ["태그 삭제", () => deleteTag(request("DELETE"), tagParams)],
] as const)("%s: 관리자 인증 조회 예외를 처리한다", async (_name, handler) => {
  jest.mocked(getAuthSession).mockRejectedValueOnce(new Error("private auth failure"));
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    const response = await handler();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      code: "INTERNAL_SERVER_ERROR",
      message: "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
    });
    expect(log).toHaveBeenCalled();
    expect(db.category.findUnique).not.toHaveBeenCalled();
    expect(db.tag.findUnique).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  } finally {
    log.mockRestore();
  }
});

describe("DB 작업 도중 발생한 중복·대상 없음 응답", () => {
  const cases = [
    {
      name: "카테고리 생성 경쟁",
      dbCode: "P2002",
      code: "CATEGORY_ALREADY_EXISTS",
      message: "이미 사용 중인 slug입니다.",
      status: 409,
      run: (error: Error) => {
        db.category.findUnique.mockResolvedValue(null);
        db.category.create.mockRejectedValueOnce(error);
        return createCategory(request("POST", { title: "Notes", slug: "notes" }));
      },
    },
    {
      name: "카테고리 삭제 경쟁",
      dbCode: "P2025",
      code: "CATEGORY_NOT_FOUND",
      message: "카테고리를 찾을 수 없습니다.",
      status: 404,
      run: (error: Error) => {
        db.category.findUnique.mockResolvedValue(category);
        db.category.delete.mockRejectedValueOnce(error);
        return deleteCategory(
          new NextRequest("http://localhost/api/categories?id=category-1", { method: "DELETE" })
        );
      },
    },
    {
      name: "게시글 조회수 갱신 중 삭제",
      dbCode: "P2025",
      code: "POST_NOT_FOUND",
      message: "게시글을 찾을 수 없습니다.",
      status: 404,
      run: (error: Error) => {
        db.post.findUnique.mockResolvedValue(fullPost);
        db.post.update.mockRejectedValueOnce(error);
        return readPost(request(), slugParams);
      },
    },
    {
      name: "게시글 삭제 경쟁",
      dbCode: "P2025",
      code: "POST_NOT_FOUND",
      message: "게시글을 찾을 수 없습니다.",
      status: 404,
      run: (error: Error) => {
        db.post.findUnique.mockResolvedValue(fullPost);
        db.post.delete.mockRejectedValueOnce(error);
        return deletePost(request("DELETE"), slugParams);
      },
    },
  ];

  test.each(cases)(
    "$name: 예상 가능한 DB 오류를 매핑한다",
    async ({ dbCode, code, message, status, run }) => {
      const error = new Prisma.PrismaClientKnownRequestError("private DB detail", {
        code: dbCode,
        clientVersion: "test",
      });
      const response = await run(error);
      expect(response.status).toBe(status);
      expect(response.headers.get("content-type")).toContain("application/json");
      expect(await response.json()).toEqual({ code, message });
    }
  );

  test.each(cases)("$name: 알 수 없는 DB 오류는 500으로 기록한다", async ({ run }) => {
    const error = new Prisma.PrismaClientKnownRequestError("private DB detail", {
      code: "P2010",
      clientVersion: "test",
    });
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = await run(error);
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({
        code: "INTERNAL_SERVER_ERROR",
        message: "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
      });
      expect(log).toHaveBeenCalledWith(expect.any(String), error);
    } finally {
      log.mockRestore();
    }
  });
});

test.each(["", "abc", "2abc", "0", "-1", "1.5", "1e2", " 2", "9007199254740992", "214748366"])(
  "잘못된 page=%s는 DB 조회 전에 거부한다",
  async (page) => {
    const response = await listPosts(
      new NextRequest(`http://localhost/api/posts?page=${encodeURIComponent(page)}`)
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "INVALID_REQUEST" });
    expect(db.post.findMany).not.toHaveBeenCalled();
    expect(db.post.count).not.toHaveBeenCalled();
  }
);

test.each([
  ["", 0],
  ["?page=1", 0],
  ["?page=2", 12],
  ["?page=178956971", 2147483640],
] as const)("유효한 페이지는 올바른 skip으로 조회한다: %s", async (query, skip) => {
  db.post.findMany.mockResolvedValue([]);
  db.post.count.mockResolvedValue(0);
  const response = await listPosts(new NextRequest(`http://localhost/api/posts${query}`));
  expect(response.status).toBe(200);
  expect(db.post.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip, take: 12 }));
});

test("글 수정 시 없는 카테고리는 게시글 없음과 구분한다", async () => {
  db.post.findUnique.mockResolvedValue(fullPost);
  db.category.findUnique.mockResolvedValue(null);
  const response = await updatePost(
    request("PUT", { title: post.title, desc: post.desc, catSlug: "missing" }),
    slugParams
  );
  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({
    code: "CATEGORY_NOT_FOUND",
    message: "카테고리를 찾을 수 없습니다.",
  });
  expect(db.post.update).not.toHaveBeenCalled();
  expect(db.postTag.deleteMany).not.toHaveBeenCalled();
});

test("카테고리가 있어도 수정 도중 게시글이 사라지면 게시글 없음으로 응답한다", async () => {
  db.post.findUnique.mockResolvedValue(fullPost);
  db.category.findUnique.mockResolvedValue({ ...category, slug: "life" });
  db.post.update.mockRejectedValueOnce(
    new Prisma.PrismaClientKnownRequestError("private detail", {
      code: "P2025",
      clientVersion: "test",
    })
  );
  const response = await updatePost(
    request("PUT", { title: post.title, desc: post.desc, catSlug: "life" }),
    slugParams
  );
  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({
    code: "POST_NOT_FOUND",
    message: "게시글을 찾을 수 없습니다.",
  });
});

test("분류를 유지할 때는 존재 여부를 확인하고 해제할 때는 조회하지 않는다", async () => {
  db.post.findUnique.mockResolvedValue(fullPost);
  db.post.update.mockResolvedValue(post);
  for (const catSlug of [undefined, post.catSlug, null]) {
    const response = await updatePost(
      request("PUT", { title: post.title, desc: post.desc, catSlug }),
      slugParams
    );
    expect(response.status).toBe(200);
  }
  expect(db.category.findUnique).toHaveBeenCalledTimes(2);
  expect(db.category.findUnique).toHaveBeenCalledWith({ where: { slug: post.catSlug } });
});

test.each([null, author.email, "reader@example.test"])(
  "API and server-rendered lists share visibility and filtering for %s",
  async (email) => {
    jest
      .mocked(getAuthSession)
      .mockResolvedValue(email ? { user: { email }, expires: "2099-01-01" } : null);
    db.post.findMany.mockResolvedValue([fullPost]);
    db.post.count.mockResolvedValue(1);
    const response = await listPosts(
      new NextRequest("http://localhost/api/posts?page=2&cat=notes&tags=React.TypeScript")
    );
    const rendered = await getPosts({ page: 2, cat: "notes", tags: ["React", "TypeScript"] });
    expect(response.status).toBe(200);
    expect(rendered?.count).toBe(1);
    expect(db.post.findMany.mock.calls[0][0]).toEqual(db.post.findMany.mock.calls[1][0]);
  }
);

test("server mutations require authentication even without an API handler", async () => {
  const input = { title: "Title", desc: "Body" };
  await expect(createServerPost(input)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  await expect(updateServerPost(post.slug, input)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  await expect(deleteServerPost(post.slug)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  expect(db.post.findUnique).not.toHaveBeenCalled();
  expect(db.$transaction).not.toHaveBeenCalled();
});

test("server mutations reject another author before writing", async () => {
  db.post.findUnique.mockResolvedValue(post);
  await expect(
    updateServerPost(post.slug, { title: "Title", desc: "Body" }, "other@example.test")
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(deleteServerPost(post.slug, "other@example.test")).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  expect(db.$transaction).not.toHaveBeenCalled();
});

test.each([
  ["카테고리 생성", () => createCategory(request("POST", {}))],
  ["카테고리 삭제", () => deleteCategory(request("DELETE"))],
  ["태그 생성", () => createTag(request("POST", {}))],
  ["태그 삭제", () => deleteTag(request("DELETE"), { params: Promise.resolve({ id: "" }) })],
] as const)("%s: 일반 사용자는 입력 검증 전에 거절한다", async (_name, handler) => {
  jest
    .mocked(getAuthSession)
    .mockResolvedValue({ user: { email: "reader@example.test" }, expires: "2099-01-01" });
  const response = await handler();
  expect(response.status).toBe(403);
  expect((await response.json()).code).toBe("FORBIDDEN");
  expect(db.category.findUnique).not.toHaveBeenCalled();
  expect(db.tag.findUnique).not.toHaveBeenCalled();
  expect(db.$transaction).not.toHaveBeenCalled();
});

test("게시글 삭제는 204와 빈 본문을 반환한다", async () => {
  db.post.findUnique.mockResolvedValue(fullPost);
  const response = await deletePost(request("DELETE"), slugParams);
  expect(response.status).toBe(204);
  expect(response.body).toBeNull();
  expect(await response.text()).toBe("");
  expect(db.post.delete).toHaveBeenCalled();
});

test("태그 동시 생성 충돌도 409 응답에 기존 태그의 공개 필드를 담는다", async () => {
  db.tag.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(tag);
  db.tag.create.mockRejectedValueOnce(
    new Prisma.PrismaClientKnownRequestError("duplicate", {
      code: "P2002",
      clientVersion: "test",
    })
  );

  const response = await createTag(request("POST", { name: " React " }));
  expect(response.status).toBe(409);
  const body = await response.json();
  expect(duplicateTagResponseSchema.parse(body)).toEqual(body);
  expect(body).toEqual({
    code: "TAG_ALREADY_EXISTS",
    message: "이미 존재하는 태그 이름입니다.",
    data: { existingTag: publicTag },
  });
  expect(db.tag.findUnique).toHaveBeenCalledTimes(2);
  expect(db.tag.create).toHaveBeenCalledTimes(1);
});
