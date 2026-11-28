import { visitorService } from "@/lib/services/visitorService";

const originalFetch = global.fetch;
beforeEach(() => {
  window.history.replaceState({}, "", "/posts/hello?token=secret#heading");
  Object.defineProperty(document, "referrer", {
    configurable: true,
    value: "https://www.google.com/search?q=hello",
  });
  global.fetch = jest
    .fn()
    .mockResolvedValue({
      ok: true,
      json: async () => ({ todayVisitors: 1, totalVisitors: 10, counted: true }),
    });
});
afterEach(() => {
  global.fetch = originalFetch;
  window.history.replaceState({}, "", "/");
  Object.defineProperty(document, "referrer", { configurable: true, value: "" });
});
test("API 요청의 Referer 대신 문서의 외부 출처와 현재 페이지 경로를 전송한다", async () => {
  await visitorService.trackVisitor();
  expect(fetch).toHaveBeenCalledWith(
    "/api/visitor",
    expect.objectContaining({
      method: "POST",
      credentials: "include",
      body: JSON.stringify({ referrer: document.referrer, landingPath: "/posts/hello" }),
    })
  );
});
