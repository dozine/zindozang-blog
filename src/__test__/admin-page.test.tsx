/** @jest-environment node */
import AdminPage from "@/app/admin/posts/page";
import { getAuthSession } from "@/server/auth/session";
import prisma from "@/lib/db/prisma";
import OverviewPage from "@/app/admin/page";
import StatsPage from "@/app/admin/stats/page";
import TaxonomiesPage from "@/app/admin/taxonomies/page";

jest.mock("@/server/auth/session", () => ({ getAuthSession: jest.fn() }));
jest.mock("@/components/admin/AdminPosts/AdminPosts", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("@/components/admin/AdminTaxonomies/AdminTaxonomies", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("next/navigation", () => ({
  redirect: jest.fn(() => {
    throw new Error("redirect");
  }),
  notFound: jest.fn(() => {
    throw new Error("not-found");
  }),
}));
jest.mock("@/lib/db/prisma", () => ({
  __esModule: true,
  default: {
    post: { count: jest.fn(), findMany: jest.fn() },
    category: { findMany: jest.fn() },
    tag: { findMany: jest.fn() },
    visitor: { findUnique: jest.fn() },
    siteStats: { findUnique: jest.fn() },
  },
}));
const auth = jest.mocked(getAuthSession);
const originalEmail = process.env.MYEMAIL;
beforeEach(() => {
  jest.clearAllMocks();
  process.env.MYEMAIL = "admin@example.test";
  auth.mockResolvedValue({ user: { email: "admin@example.test" }, expires: "2099-01-01" });
  jest.mocked(prisma.post.count).mockResolvedValue(25);
  jest.mocked(prisma.post.findMany).mockResolvedValue([]);
  jest.mocked(prisma.category.findMany).mockResolvedValue([]);
  jest.mocked(prisma.tag.findMany).mockResolvedValue([]);
  jest.mocked(prisma.visitor.findUnique).mockResolvedValue(null);
  jest.mocked(prisma.siteStats.findUnique).mockResolvedValue(null);
});
afterAll(() => {
  if (originalEmail === undefined) delete process.env.MYEMAIL;
  else process.env.MYEMAIL = originalEmail;
});
test("로그인하지 않은 사용자는 데이터 조회 전에 로그인 화면으로 이동한다", async () => {
  auth.mockResolvedValue(null);
  await expect(AdminPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("redirect");
  expect(prisma.post.count).not.toHaveBeenCalled();
});
test("다른 계정이나 관리자 설정이 없으면 데이터를 노출하지 않는다", async () => {
  auth.mockResolvedValue({ user: { email: "other@example.test" }, expires: "2099-01-01" });
  await expect(AdminPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("not-found");
  auth.mockResolvedValue({ user: { email: "admin@example.test" }, expires: "2099-01-01" });
  delete process.env.MYEMAIL;
  await expect(AdminPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("not-found");
  expect(prisma.post.count).not.toHaveBeenCalled();
});
test("초안 검색은 관리자 소유 글에 제한하고 마지막 페이지를 넘지 않는다", async () => {
  const result = await AdminPage({
    searchParams: Promise.resolve({ q: " React ", status: "draft", page: "999" }),
  });
  expect(prisma.post.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        userEmail: "admin@example.test",
        title: { contains: "React", mode: "insensitive" },
        status: "DRAFT",
      },
      skip: 20,
      take: 20,
    })
  );
  expect(result.props.filters).toEqual({
    q: "React",
    status: "draft",
    page: 2,
    pages: 2,
    count: 25,
  });
});
test("공개 검색은 status 필드가 없던 기존 글도 포함한다", async () => {
  await AdminPage({ searchParams: Promise.resolve({ status: "published", page: "-1" }) });
  expect(prisma.post.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({
        isPublished: true,
        AND: [{ OR: [{ status: "PUBLISHED" }, { status: null }, { status: { isSet: false } }] }],
      }),
      skip: 0,
    })
  );
});

test("분리한 모든 화면에서 비로그인 데이터 조회를 차단한다", async () => {
  auth.mockResolvedValue(null);
  for (const renderPage of [
    () => OverviewPage(),
    () => StatsPage({ searchParams: Promise.resolve({}) }),
    () => TaxonomiesPage(),
  ]) {
    await expect(renderPage()).rejects.toThrow("redirect");
  }
  expect(prisma.post.findMany).not.toHaveBeenCalled();
  expect(prisma.category.findMany).not.toHaveBeenCalled();
});

test("분리한 모든 화면에서 다른 계정의 데이터 조회를 차단한다", async () => {
  auth.mockResolvedValue({ user: { email: "other@example.test" }, expires: "2099-01-01" });
  for (const renderPage of [
    () => AdminPage({ searchParams: Promise.resolve({}) }),
    () => OverviewPage(),
    () => StatsPage({ searchParams: Promise.resolve({}) }),
    () => TaxonomiesPage(),
  ]) {
    await expect(renderPage()).rejects.toThrow("not-found");
  }
  expect(prisma.post.count).not.toHaveBeenCalled();
  expect(prisma.post.findMany).not.toHaveBeenCalled();
  expect(prisma.category.findMany).not.toHaveBeenCalled();
  expect(prisma.tag.findMany).not.toHaveBeenCalled();
  expect(prisma.visitor.findUnique).not.toHaveBeenCalled();
  expect(prisma.siteStats.findUnique).not.toHaveBeenCalled();
});
