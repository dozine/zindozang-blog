import { z } from "zod";

export const visitorStatsResponseSchema = z.object({
  todayVisitors: z.number(),
  totalVisitors: z.number(),
});
export const trackVisitorResponseSchema = visitorStatsResponseSchema.extend({
  counted: z.boolean(),
});

export const trackVisitorRequestSchema = z.object({
  referrer: z.string().max(2048).optional(),
  landingPath: z.string().max(512).optional(),
});
