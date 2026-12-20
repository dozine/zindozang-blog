import prisma from "@/lib/db/prisma";
import { getVisitorDay } from "@/lib/utils/visitorAttribution";
import { getAdminEmail } from "@/server/auth/adminSession";
import { publishedPostWhere } from "@/lib/data/postStatus";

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
  const dateRange = { date: { gte: dates[0], lte: today } };
  const [visitors, popular, views, sources, landingPages, attributionTotal] = await Promise.all([
    prisma.visitor.findMany({
      where: { date: { gte: dates[0], lte: today } },
      orderBy: { date: "asc" },
      select: { date: true, count: true },
    }),
    prisma.post.findMany({
      where: { userEmail: email, AND: [publishedPostWhere], isPublished: true },
      orderBy: [{ views: "desc" }, { id: "asc" }],
      take: 10,
      select: { id: true, slug: true, title: true, views: true },
    }),
    prisma.post.aggregate({
      where: { userEmail: email, AND: [publishedPostWhere], isPublished: true },
      _sum: { views: true },
    }),
    prisma.visitorAttribution.groupBy({
      by: ["source"],
      where: dateRange,
      _sum: { count: true },
      orderBy: [{ _sum: { count: "desc" } }, { source: "asc" }],
      take: 10,
    }),
    prisma.visitorAttribution.groupBy({
      by: ["landingPath"],
      where: dateRange,
      _sum: { count: true },
      orderBy: [{ _sum: { count: "desc" } }, { landingPath: "asc" }],
      take: 10,
    }),
    prisma.visitorAttribution.aggregate({ where: dateRange, _sum: { count: true } }),
  ]);
  const trackedEntries = attributionTotal._sum.count ?? 0;
  const counts = new Map(visitors.map((visitor) => [visitor.date, visitor.count]));
  const series = dates.map((date) => ({ date, count: counts.get(date) ?? 0 }));
  const total = series.reduce((sum, day) => sum + day.count, 0);
  const peak = Math.max(1, ...series.map((day) => day.count));
  return {
    days,
    today,
    dates,
    visitors,
    popular,
    totalViews: views._sum.views ?? 0,
    sources: sources.map((row) => ({ source: row.source, count: row._sum.count ?? 0 })),
    landingPages: landingPages.map((row) => ({
      landingPath: row.landingPath,
      count: row._sum.count ?? 0,
    })),
    trackedEntries,
    counts,
    series,
    total,
    peak,
  };
}
