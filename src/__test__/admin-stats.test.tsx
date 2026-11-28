/** @jest-environment node */
const {
  renderToStaticMarkup,
}: { renderToStaticMarkup: (node: React.ReactNode) => string } = require("react-dom/server");
import StatsPage from "@/app/admin/stats/page";
import prisma from "@/lib/db/prisma";

jest.mock("@/lib/services/adminSession", () => ({
  getAdminEmail: async () => "admin@example.test",
}));
jest.mock("@/lib/db/prisma", () => ({
  __esModule: true,
  default: {
    visitor: { findMany: jest.fn() },
    post: { findMany: jest.fn(), aggregate: jest.fn() },
  },
}));
beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(new Date("2026-12-31T16:00:00Z"));
  (prisma.visitor.findMany as jest.Mock).mockResolvedValue([{ date: "2027-01-01", count: 7 }]);
  (prisma.post.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.post.aggregate as jest.Mock).mockResolvedValue({ _sum: { views: 42 } });
});
afterEach(() => jest.useRealTimers());
test("한국 시간의 연도 경계를 넘는 기간을 조회하고 빈 날짜도 표시한다", async () => {
  const markup = renderToStaticMarkup(
    await StatsPage({ searchParams: Promise.resolve({ days: "7" }) })
  );
  expect(prisma.visitor.findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { date: { gte: "2026-12-26", lte: "2027-01-01" } } })
  );
  expect(markup).toContain("합계 7명");
  expect(markup).toContain("집계 기록 없음");
  expect(prisma.post.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({ userEmail: "admin@example.test", isPublished: true }),
      take: 10,
    })
  );
});
test("잘못된 기간은 30일로 처리하고 기록이 없으면 빈 상태를 표시한다", async () => {
  (prisma.visitor.findMany as jest.Mock).mockResolvedValue([]);
  const markup = renderToStaticMarkup(
    await StatsPage({ searchParams: Promise.resolve({ days: "999999" }) })
  );
  expect(prisma.visitor.findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { date: { gte: "2026-12-03", lte: "2027-01-01" } } })
  );
  expect(markup).toContain("선택 기간에 수집된 방문 기록이 없습니다.");
  expect(markup).toContain("공개된 글이 없습니다.");
});
