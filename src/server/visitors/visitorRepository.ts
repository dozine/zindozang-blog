import prisma from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";

const SITE_STATS_ID = "main";

export function findVisitorsByDate(date: string) {
  return prisma.visitor.findUnique({ where: { date } });
}

export function findSiteStats() {
  return prisma.siteStats.findUnique({ where: { id: SITE_STATS_ID } });
}

export function incrementDailyVisitors(tx: Prisma.TransactionClient, date: string) {
  return tx.visitor.upsert({
    where: { date },
    update: { count: { increment: 1 } },
    create: { date, count: 1 },
  });
}

export function incrementTotalVisitors(tx: Prisma.TransactionClient) {
  return tx.siteStats.upsert({
    where: { id: SITE_STATS_ID },
    update: { totalVisitors: { increment: 1 } },
    create: { id: SITE_STATS_ID, totalVisitors: 1 },
  });
}

export function incrementVisitorAttribution(
  tx: Prisma.TransactionClient,
  date: string,
  attribution: { source: string; landingPath: string }
) {
  return tx.visitorAttribution.upsert({
    where: { date_source_landingPath: { date, ...attribution } },
    update: { count: { increment: 1 } },
    create: { date, ...attribution, count: 1 },
  });
}
