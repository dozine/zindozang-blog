import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { trackVisitorResponseSchema, visitorStatsResponseSchema } from "@/lib/zod/visitor";
import { parseApiResponse, readApiError } from "@/lib/zod/response";
import type { GetVisitorStatsResponse, TrackVisitorResponse } from "@/types/api/visitor";

export const visitorApi = {
  trackVisitor: async (): Promise<TrackVisitorResponse> => {
    const response = await fetch(API_ENDPOINTS.visitor, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        referrer: typeof document === "undefined" ? "" : document.referrer.slice(0, 2048),
        landingPath:
          typeof window === "undefined" || window.location.pathname.length > 512
            ? "/"
            : window.location.pathname,
      }),
    });

    if (!response.ok) {
      const message = await readApiError(response, "방문 기록에 실패했습니다.");
      throw new Error(message);
    }

    return parseApiResponse(response, trackVisitorResponseSchema);
  },

  getStats: async (): Promise<GetVisitorStatsResponse> => {
    const response = await fetch(API_ENDPOINTS.visitor, {
      method: "GET",
    });

    if (!response.ok) {
      const message = await readApiError(response, "방문자 통계를 불러올 수 없습니다.");
      throw new Error(message);
    }

    return parseApiResponse(response, visitorStatsResponseSchema);
  },
};
