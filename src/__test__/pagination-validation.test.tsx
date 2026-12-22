/** @jest-environment node */
const { renderToStaticMarkup } = require("react-dom/server");
import BlogPage from "@/app/(blog)/blog/page";
import TagsPage from "@/app/(blog)/tags/page";
import { notFound } from "next/navigation";
import { getAllTags } from "@/lib/data/tag";
import { getAllCategories } from "@/lib/data/category";
import { getPosts } from "@/lib/data/post";
import { listPosts } from "@/server/posts/postService";
import prisma from "@/lib/db/prisma";
import { createPageQuerySchema, isValidPagination } from "@/lib/zod/pagination";

jest.mock("next/navigation", () => ({
  notFound: jest.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));
jest.mock("@/components/cardList/CardList", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/categoryList/CategoryList", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("@/app/(blog)/tags/tagsPageClient", () => ({ __esModule: true, default: () => null }));
jest.mock("@/lib/data/category", () => ({ getAllCategories: jest.fn(async () => []) }));
jest.mock("@/lib/data/post", () => ({ getPosts: jest.fn(async () => ({ posts: [], count: 0 })) }));
jest.mock("@/lib/data/tag", () => ({ getAllTags: jest.fn(async () => []) }));
jest.mock("@/lib/db/prisma", () => ({ __esModule: true, default: { $transaction: jest.fn() } }));

beforeEach(() => jest.clearAllMocks());

describe.each([
  ["blog", BlogPage],
  ["tags", TagsPage],
] as const)("%s 페이지", (_name, pageComponent) => {
  test("페이지에서 선택한 필터로 글 목록을 조회한다", async () => {
    await pageComponent({
      searchParams: Promise.resolve({ page: "2", cat: "tech", tags: "React..Next." }),
    });
    expect(getPosts).toHaveBeenCalledWith({
      page: 2,
      ...(_name === "blog" ? { cat: "tech", tags: "React..Next." } : { tags: ["React", "Next"] }),
      postPerPage: 12,
    });
  });

  test("글 조회 실패는 빈 목록과 구분해 오류 안내를 표시한다", async () => {
    jest.mocked(getPosts).mockResolvedValueOnce(null);
    const markup = renderToStaticMarkup(await pageComponent({ searchParams: Promise.resolve({}) }));
    expect(markup).toContain("포스트를 불러오는 데 실패했습니다.");
    expect(markup).not.toContain("POST가 없습니다.");
  });

  test.each([
    "abc",
    "",
    "0",
    "-1",
    "1.5",
    "1e2",
    "Infinity",
    "178956972",
    "9007199254740992",
    ["1", "2"],
  ])("잘못된 페이지 번호 %s는 조회 전에 404로 처리한다", async (page) => {
    // 실제 URL에는 반복된 쿼리가 배열로 들어올 수도 있다.
    const searchParams = Promise.resolve({ page }) as Promise<{ page?: string }>;
    await expect(pageComponent({ searchParams })).rejects.toThrow("NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
    expect(getAllTags).not.toHaveBeenCalled();
    expect(getAllCategories).not.toHaveBeenCalled();
    expect(getPosts).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  test.each([undefined, "1", "2", "999", "178956971"])(
    "유효한 번호 %s는 렌더링한다",
    async (page) => {
      await expect(
        pageComponent({ searchParams: Promise.resolve({ page }) })
      ).resolves.toBeTruthy();
      expect(notFound).not.toHaveBeenCalled();
    }
  );
});

test.each([NaN, Infinity, 0, -1, 1.5, 178956972])(
  "Service는 잘못된 페이지 %s를 DB 접근 전에 거절한다",
  async (page) => {
    await expect(listPosts({ page, postPerPage: 12 })).rejects.toMatchObject({
      code: "INVALID_REQUEST",
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  }
);

test("페이지당 개수에 맞춰 DB 조회 범위의 경계를 계산한다", () => {
  expect(createPageQuerySchema(10).safeParse({ page: "214748365" }).success).toBe(true);
  expect(createPageQuerySchema(12).safeParse({ page: "214748365" }).success).toBe(false);
  expect(isValidPagination(178956971, 12)).toBe(true);
  expect(isValidPagination(1, 0)).toBe(false);
});
