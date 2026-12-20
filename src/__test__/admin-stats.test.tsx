/** @jest-environment node */
const {
  renderToStaticMarkup,
}: { renderToStaticMarkup: (node: React.ReactNode) => string } = require("react-dom/server");
import StatsPage from "@/app/admin/stats/page";
import prisma from "@/lib/db/prisma";

jest.mock("@/server/auth/adminSession", () => ({
  getAdminEmail: async () => "admin@example.test",
}));
jest.mock("@/lib/db/prisma", () => ({
  __esModule: true,
  default: {
    visitor: { findMany: jest.fn() },
    visitorAttribution: { groupBy: jest.fn(), aggregate: jest.fn() },
    post: { findMany: jest.fn(), aggregate: jest.fn() },
  },
}));
beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(new Date("2026-12-31T16:00:00Z"));
  (prisma.visitor.findMany as jest.Mock).mockResolvedValue([{ date: "2027-01-01", count: 7 }]);
  (prisma.post.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.post.aggregate as jest.Mock).mockResolvedValue({ _sum: { views: 42 } });
  (prisma.visitorAttribution.groupBy as jest.Mock).mockResolvedValue([]);
  (prisma.visitorAttribution.aggregate as jest.Mock).mockResolvedValue({ _sum: { count: 0 } });
});
afterEach(() => jest.useRealTimers());
test("오늘을 선택하면 한국 시간 기준 당일 방문자와 유입 정보만 조회한다", async () => {
  const markup = renderToStaticMarkup(
    await StatsPage({ searchParams: Promise.resolve({ days: "1" }) })
  );
  const where = { date: { gte: "2027-01-01", lte: "2027-01-01" } };
  expect(prisma.visitor.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }));
  expect(prisma.visitorAttribution.groupBy).toHaveBeenCalledWith(
    expect.objectContaining({ by: ["source"], where })
  );
  expect(prisma.visitorAttribution.groupBy).toHaveBeenCalledWith(
    expect.objectContaining({ by: ["landingPath"], where })
  );
  expect(prisma.visitorAttribution.aggregate).toHaveBeenCalledWith(
    expect.objectContaining({ where })
  );
  expect(markup).toContain('<a aria-current="page" href="/admin/stats?days=1">오늘</a>');
  expect(markup).toContain("<strong>7</strong>");
  expect(markup).not.toContain('role="img"');
  expect(markup).not.toContain("시간별");
});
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

test("선택 기간의 유입 순위와 기록된 방문 수 기준 비율을 표시한다", async () => {
  (prisma.visitorAttribution.groupBy as jest.Mock)
    .mockResolvedValueOnce([
      { source: "google.com", _sum: { count: 2 } },
      { source: "direct-or-unknown", _sum: { count: 3 } },
    ])
    .mockResolvedValueOnce([{ landingPath: "/posts/hello", _sum: { count: 4 } }]);
  (prisma.visitorAttribution.aggregate as jest.Mock).mockResolvedValue({ _sum: { count: 5 } });
  const markup = renderToStaticMarkup(
    await StatsPage({ searchParams: Promise.resolve({ days: "7" }) })
  );
  expect(prisma.visitorAttribution.groupBy).toHaveBeenCalledWith(
    expect.objectContaining({
      by: ["source"],
      where: { date: { gte: "2026-12-26", lte: "2027-01-01" } },
      take: 10,
    })
  );
  expect(markup).toContain("google.com");
  expect(markup).toContain("40.0");
  expect(markup).toContain("직접 방문·출처 불명");
  expect(markup).toContain("/posts/hello");
});
