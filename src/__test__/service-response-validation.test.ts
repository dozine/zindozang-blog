import { fetchCategories, addCategory, deleteCategory } from "@/lib/api/categoryApi";
import { fetchAvailableTags, createTag, deleteTag } from "@/lib/api/tagApi";
import { createPost, fetchPostBySlug, updatePost, deletePost } from "@/lib/api/postApi";
import { deleteDraft } from "@/lib/api/draftApi";
import { trackVisitor, fetchVisitorStats } from "@/lib/api/visitorApi";

const mockFetch = jest.fn();
const originalFetch = global.fetch;
const jsonResponse = (data: unknown, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
});

const post = {
  fontFamily: "serif",
  id: "1",
  createdAt: "2026-01-01T00:00:00.000Z",
  slug: "hello",
  title: "Hello",
  desc: "Body",
  img: [],
  views: 1,
  isPublished: true,
  catSlug: null,
  tags: [],
  user: { id: "u", name: null, image: null },
};

beforeEach(() => {
  mockFetch.mockReset();
  global.fetch = mockFetch;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

test("카테고리 조회는 유효한 응답만 반환한다", async () => {
  mockFetch.mockResolvedValueOnce(
    jsonResponse([{ id: "1", slug: "note", title: "Note", img: null }])
  );
  await expect(fetchCategories()).resolves.toEqual([
    { id: "1", slug: "note", title: "Note", img: null },
  ]);
  mockFetch.mockResolvedValueOnce(jsonResponse([{ id: 1, title: "Note" }]));
  await expect(fetchCategories()).rejects.toThrow("서버 응답 형식이 올바르지 않습니다.");
});

test("카테고리 생성의 잘못된 성공 응답은 실패로 처리한다", async () => {
  mockFetch.mockResolvedValue(jsonResponse({ id: 1 }, 201));
  await expect(addCategory("notes")).rejects.toThrow("서버 응답 형식이 올바르지 않습니다.");
});

test("카테고리 생성은 전달받은 이름을 전송하고 응답 데이터를 반환한다", async () => {
  const category = { id: "1", slug: "notes", title: "notes", img: null };
  mockFetch.mockResolvedValueOnce(jsonResponse(category, 201));
  await expect(addCategory("notes")).resolves.toEqual(category);
  expect(mockFetch).toHaveBeenCalledWith(
    "/api/categories",
    expect.objectContaining({ body: JSON.stringify({ title: "notes" }) })
  );
});

test("카테고리 요청의 HTTP 실패는 서버 메시지를 담은 예외로 전달한다", async () => {
  for (const request of [fetchCategories, () => addCategory("notes"), () => deleteCategory("1")]) {
    mockFetch.mockResolvedValueOnce(jsonResponse({ message: "권한이 없습니다" }, 403));
    await expect(request()).rejects.toThrow("권한이 없습니다");
  }
});

test("태그 목록의 잘못된 개수는 거부하고 중복 태그 응답은 유지한다", async () => {
  mockFetch.mockResolvedValueOnce(
    jsonResponse([{ id: "1", name: "React", _count: { posts: "1" } }])
  );
  await expect(fetchAvailableTags()).rejects.toThrow("서버 응답 형식이 올바르지 않습니다.");
  mockFetch.mockResolvedValueOnce(
    jsonResponse(
      {
        code: "TAG_ALREADY_EXISTS",
        message: "이미 존재하는 태그 이름입니다.",
        data: { existingTag: { id: "1", name: "React" } },
      },
      409
    )
  );
  await expect(createTag("React")).resolves.toEqual({
    status: "existing",
    tag: { id: "1", name: "React" },
  });
});

test("태그 생성은 전달받은 이름을 전송하고 새 태그를 반환한다", async () => {
  mockFetch.mockResolvedValueOnce(jsonResponse({ id: "1", name: "React" }, 201));
  await expect(createTag("React")).resolves.toEqual({
    status: "created",
    tag: { id: "1", name: "React" },
  });
  expect(mockFetch).toHaveBeenCalledWith(
    "/api/tags",
    expect.objectContaining({ body: JSON.stringify({ name: "React" }) })
  );
});

test("유효한 기존 태그가 없는 중복 응답은 예외로 전달한다", async () => {
  mockFetch.mockResolvedValueOnce(jsonResponse({ message: "중복입니다" }, 409));
  await expect(createTag("React")).rejects.toThrow("중복입니다");
  mockFetch.mockResolvedValueOnce(jsonResponse({ data: { existingTag: { id: 1 } } }, 409));
  await expect(createTag("React")).rejects.toThrow("태그 생성에 실패했습니다.");
});

test("태그 삭제는 빈 성공 응답을 허용하고 HTTP 실패는 예외로 전달한다", async () => {
  mockFetch.mockResolvedValueOnce({ ok: true, status: 204 });
  await expect(deleteTag("1")).resolves.toBeUndefined();
  mockFetch.mockResolvedValueOnce(jsonResponse({ message: "권한이 없습니다" }, 403));
  await expect(deleteTag("1")).rejects.toThrow("권한이 없습니다");
});

test("게시글 조회와 생성은 응답의 필수 필드를 검사한다", async () => {
  mockFetch.mockResolvedValueOnce(jsonResponse(post));
  await expect(fetchPostBySlug("hello")).resolves.toEqual(post);
  mockFetch.mockResolvedValueOnce(jsonResponse({ slug: "hello" }, 201));
  await expect(createPost({ slug: "hello", title: "Hello", desc: "Body" })).rejects.toThrow(
    "서버 응답 형식이 올바르지 않습니다."
  );
});

test("게시글 수정은 응답 데이터를 검증해서 반환한다", async () => {
  mockFetch.mockResolvedValueOnce(jsonResponse(post));
  await expect(updatePost("hello", { title: "Hello", desc: "Body" })).resolves.toEqual(post);
  mockFetch.mockResolvedValueOnce(jsonResponse({ slug: "hello" }));
  await expect(updatePost("hello", { title: "Hello", desc: "Body" })).rejects.toThrow(
    "서버 응답 형식이 올바르지 않습니다."
  );
});

test("방문자 통계와 방문 기록의 응답을 각각 검증한다", async () => {
  mockFetch.mockResolvedValueOnce(jsonResponse({ todayVisitors: 1, totalVisitors: 2 }));
  await expect(fetchVisitorStats()).resolves.toEqual({ todayVisitors: 1, totalVisitors: 2 });
  mockFetch.mockResolvedValueOnce(
    jsonResponse({ todayVisitors: 1, totalVisitors: 2, counted: "true" })
  );
  await expect(trackVisitor()).rejects.toThrow("서버 응답 형식이 올바르지 않습니다.");
});

test("오류 응답 형식이 잘못되어도 요청별 기본 오류를 표시한다", async () => {
  mockFetch.mockResolvedValueOnce(jsonResponse({ message: 123 }, 500));
  await expect(fetchPostBySlug("hello")).rejects.toThrow("게시글을 불러올 수 없습니다.");
  mockFetch.mockResolvedValueOnce(jsonResponse({ message: "권한이 없습니다" }, 403));
  await expect(createTag("React")).rejects.toThrow("권한이 없습니다");
});

test("동적 경로와 쿼리 값의 특수 문자를 인코딩해 전송한다", async () => {
  mockFetch.mockResolvedValue(jsonResponse(post));

  await updatePost("한글/제목?#", { title: "제목", desc: "본문" });
  expect(mockFetch).toHaveBeenLastCalledWith(
    "/api/posts/%ED%95%9C%EA%B8%80%2F%EC%A0%9C%EB%AA%A9%3F%23",
    expect.objectContaining({ method: "PUT" })
  );

  await deletePost("a/b");
  expect(mockFetch).toHaveBeenLastCalledWith(
    "/api/posts/a%2Fb",
    expect.objectContaining({ method: "DELETE" })
  );

  await deleteTag("tag/1");
  expect(mockFetch).toHaveBeenLastCalledWith(
    "/api/tags/tag%2F1",
    expect.objectContaining({ method: "DELETE" })
  );

  await deleteCategory("a&b=1");
  expect(mockFetch).toHaveBeenLastCalledWith(
    "/api/categories?id=a%26b%3D1",
    expect.objectContaining({ method: "DELETE" })
  );
});

test("한글 게시글 삭제 URL은 한 번만 인코딩한다", async () => {
  mockFetch.mockResolvedValue({ ok: true, status: 200 });
  await deletePost("test-랑께");
  expect(mockFetch).toHaveBeenCalledWith(
    `/api/posts/${encodeURIComponent("test-랑께")}`,
    expect.objectContaining({ method: "DELETE" })
  );
  expect(mockFetch.mock.calls[0][0]).not.toContain("%25");
});

test.each([
  ["게시글 조회", () => fetchPostBySlug("hello")],
  ["게시글 생성", () => createPost({ slug: "hello", title: "Hello", desc: "Body" })],
  ["게시글 수정", () => updatePost("hello", { title: "Hello", desc: "Body" })],
  ["게시글 삭제", () => deletePost("hello")],
  ["방문 기록", () => trackVisitor()],
  ["방문자 통계", () => fetchVisitorStats()],
])("%s의 HTTP 실패는 서버 메시지를 전달한다", async (_name, request) => {
  mockFetch.mockResolvedValueOnce(jsonResponse({ message: "요청 권한이 없습니다." }, 403));
  await expect(request()).rejects.toThrow("요청 권한이 없습니다.");
});

test.each([
  [() => trackVisitor(), "방문 기록에 실패했습니다."],
  [() => fetchVisitorStats(), "방문자 통계를 불러올 수 없습니다."],
])("방문자 API의 잘못된 오류 응답은 기본 메시지를 사용한다", async (request, message) => {
  mockFetch.mockResolvedValueOnce(jsonResponse({ message: 123 }, 500));
  await expect(request()).rejects.toThrow(message);
});

test.each([
  ["카테고리", () => deleteCategory("1")],
  ["태그", () => deleteTag("1")],
  ["게시글", () => deletePost("hello")],
  ["초안", () => deleteDraft({ id: "1", updatedAt: null })],
])("%s 삭제는 204 본문을 JSON으로 읽지 않는다", async (_name, remove) => {
  const json = jest.fn().mockRejectedValue(new Error("204에는 본문이 없습니다."));
  mockFetch.mockResolvedValueOnce({ ok: true, status: 204, json });
  await expect(remove()).resolves.toBeUndefined();
  expect(json).not.toHaveBeenCalled();
});

test("다른 409 오류에 existingTag가 있어도 태그 중복 결과로 처리하지 않는다", async () => {
  mockFetch.mockResolvedValueOnce(
    jsonResponse(
      {
        code: "OTHER_CONFLICT",
        message: "다른 충돌입니다.",
        data: { existingTag: { id: "1", name: "React" } },
      },
      409
    )
  );
  await expect(createTag("React")).rejects.toThrow("다른 충돌입니다.");
});

test("기존 태그 정보 없는 표준 중복 응답은 서버 메시지를 전달한다", async () => {
  mockFetch.mockResolvedValueOnce(
    jsonResponse(
      {
        code: "TAG_ALREADY_EXISTS",
        message: "이미 존재하는 태그 이름입니다.",
      },
      409
    )
  );
  await expect(createTag("React")).rejects.toThrow("이미 존재하는 태그 이름입니다.");
});
