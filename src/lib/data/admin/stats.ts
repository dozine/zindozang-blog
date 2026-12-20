import { getAdminEmail } from "@/server/auth/adminSession";
import { getVisitorDay } from "@/lib/utils/visitorAttribution";
import { getPublicPostStats } from "@/server/posts/postService";
import { getVisitorPeriodStats } from "@/server/visitors/visitorService";

export async function getAdminStats(params: { days?: string | string[] }) {
  const email = await getAdminEmail();
  const days =
    typeof params.days === "string" && ["1", "7", "30", "90"].includes(params.days)
      ? Number(params.days)
      : 30;
  const { date: today } = getVisitorDay();
  const dates = Array.from({ length: days }, (_, index) => {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - days + index + 1);
    return date.toISOString().slice(0, 10);
  });
  const [postStats, visitorStats] = await Promise.all([
    getPublicPostStats(email),
    getVisitorPeriodStats(dates[0], today),
  ]);
  const { visitors } = visitorStats;
  const counts = new Map(visitors.map((visitor) => [visitor.date, visitor.count]));
  const series = dates.map((date) => ({ date, count: counts.get(date) ?? 0 }));
  const total = series.reduce((sum, day) => sum + day.count, 0);
  const peak = Math.max(1, ...series.map((day) => day.count));
  return { days, today, dates, ...postStats, ...visitorStats, counts, series, total, peak };
}
