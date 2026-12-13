/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST, GET } from "@/app/api/visitor/route";
import prisma from "@/lib/db/prisma";
import { trackVisitor } from "@/server/visitors/visitorService";
import {
  DIRECT_SOURCE,
  getVisitorDay,
  normalizeVisitorAttribution,
} from "@/lib/utils/visitorAttribution";

jest.mock("@/lib/db/prisma", () => ({
  __esModule: true,
  default: {
    visitor: { upsert: jest.fn(), findUnique: jest.fn() },
    siteStats: { upsert: jest.fn(), findUnique: jest.fn() },
    visitorAttribution: { upsert: jest.fn() },
    $transaction: jest.fn(),
  },
}));
const request = (input?: unknown, cookie?: string) =>
  new NextRequest("https://www.zindozang.com/api/visitor", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) },
    ...(input === undefined ? {} : { body: JSON.stringify(input) }),
  });
beforeEach(() => {
  jest.resetAllMocks();
  jest.useFakeTimers().setSystemTime(new Date("2026-12-31T16:00:00Z"));
  (prisma.$transaction as jest.Mock).mockImplementation((fn) => fn(prisma));
  (prisma.visitor.upsert as jest.Mock).mockResolvedValue({ count: 1 });
  (prisma.siteStats.upsert as jest.Mock).mockResolvedValue({ totalVisitors: 10 });
  (prisma.visitor.findUnique as jest.Mock).mockResolvedValue({ count: 1 });
  (prisma.siteStats.findUnique as jest.Mock).mockResolvedValue({ totalVisitors: 10 });
});
afterEach(() => jest.useRealTimers());

test("첫 방문만 사이트 도메인과 쿼리 없는 첫 페이지를 방문 집계와 함께 저장한다", async () => {
  const result = await POST(
    request({
      referrer: "https://www.google.com/search?q=secret",
      landingPath: "/posts/hello?token=secret#heading",
    })
  );
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({ todayVisitors: 1, totalVisitors: 10, counted: true });
  expect(prisma.visitorAttribution.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      create: { date: "2027-01-01", source: "google.com", landingPath: "/posts/hello", count: 1 },
    })
  );
  expect(result.cookies.get("visited")?.expires).toEqual(new Date("2027-01-01T15:00:00Z"));
  const second = await POST(
    request({ referrer: "https://www.zindozang.com/", landingPath: "/blog" }, "visited=true")
  );
  expect((await second.json()).counted).toBe(false);
  expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  expect(prisma.visitorAttribution.upsert).toHaveBeenCalledTimes(1);
});
test("본문 없는 기존 클라이언트는 직접 방문과 루트 경로로 호환한다", async () => {
  expect((await POST(request())).status).toBe(200);
  expect(prisma.visitorAttribution.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      create: { date: "2027-01-01", source: DIRECT_SOURCE, landingPath: "/", count: 1 },
    })
  );
});
test.each([
  { referrer: "https://zindozang.com/posts/old", landingPath: "//external.test/path" },
  { referrer: "javascript:alert(1)", landingPath: "/\\external.test/path" },
  { referrer: "not-a-url", landingPath: "https://external.test/path" },
])("내부 출처와 잘못된 경로는 외부 유입으로 저장하지 않는다: %j", (input) => {
  expect(normalizeVisitorAttribution(input, "https://www.zindozang.com")).toEqual({
    source: DIRECT_SOURCE,
    landingPath: "/",
  });
});
test("잘못된 자료형이나 길이가 긴 입력은 집계 전에 거부한다", async () => {
  for (const input of [{ referrer: 123 }, { landingPath: "/".repeat(513) }, null]) {
    expect((await POST(request(input))).status).toBe(400);
  }
  expect(prisma.$transaction).not.toHaveBeenCalled();
});
test("한국 날짜와 자정 만료를 조회와 기록에서 동일하게 사용한다", async () => {
  expect(getVisitorDay()).toEqual({
    date: "2027-01-01",
    expires: new Date("2027-01-01T15:00:00Z"),
  });
  await GET();
  expect(prisma.visitor.findUnique).toHaveBeenCalledWith({ where: { date: "2027-01-01" } });
});

test("유입 저장에 실패하면 성공 쿠키를 발급하지 않는다", async () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  (prisma.visitorAttribution.upsert as jest.Mock).mockRejectedValue(new Error("write failed"));
  try {
    const response = await POST(request());
    expect(response.status).toBe(500);
    expect(response.cookies.get("visited")).toBeUndefined();
  } finally {
    log.mockRestore();
  }
});

test("서버 서비스는 트랜잭션 충돌을 세 번 시도한 뒤 실패를 전달한다", async () => {
  const conflict = { code: "P2034" };
  (prisma.$transaction as jest.Mock).mockRejectedValue(conflict);
  const failure = expect(trackVisitor({}, "https://www.zindozang.com")).rejects.toBe(conflict);
  await jest.runAllTimersAsync();
  await failure;
  expect(prisma.$transaction).toHaveBeenCalledTimes(3);
});

test("서버 서비스는 트랜잭션 충돌 이외의 실패를 재시도하지 않는다", async () => {
  const error = new Error("database unavailable");
  (prisma.$transaction as jest.Mock).mockRejectedValue(error);
  await expect(trackVisitor({}, "https://www.zindozang.com")).rejects.toBe(error);
  expect(prisma.$transaction).toHaveBeenCalledTimes(1);
});
