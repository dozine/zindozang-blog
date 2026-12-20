import prisma from "@/lib/db/prisma";
import { getVisitorDay } from "@/lib/utils/visitorAttribution";
import { getAdminEmail } from "@/server/auth/adminSession";
import { publishedPostWhere } from "@/lib/data/postStatus";

export async function getAdminOverview() {
  const email = await getAdminEmail();
  const owner = { userEmail: email };
  const { date: today } = getVisitorDay();
  const [published, privateCount, drafts, visitor, total, recent] = await Promise.all([
    prisma.post.count({ where: { ...owner, AND: [publishedPostWhere], isPublished: true } }),
    prisma.post.count({ where: { ...owner, AND: [publishedPostWhere], isPublished: false } }),
    prisma.post.count({ where: { ...owner, status: "DRAFT" } }),
    prisma.visitor.findUnique({ where: { date: today } }),
    prisma.siteStats.findUnique({ where: { id: "main" } }),
    prisma.post.findMany({
      where: owner,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: 5,
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        isPublished: true,
        updatedAt: true,
      },
    }),
  ]);
  return {
    published,
    privateCount,
    drafts,
    todayVisitors: visitor?.count ?? 0,
    totalVisitors: total?.totalVisitors ?? 0,
    recent,
  };
}
