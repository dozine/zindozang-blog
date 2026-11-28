import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { getAdminEmail } from "@/lib/services/adminSession";
import prisma from "@/lib/db/prisma";
import { publishedPostWhere } from "@/lib/data/postStatus";
import AdminDashboard from "../AdminDashboard";

export const metadata: Metadata = {
  title: "관리자",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    status?: string | string[];
    page?: string | string[];
  }>;
}) {
  const email = await getAdminEmail();

  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : "").trim().slice(0, 200);
  const requestedStatus = typeof params.status === "string" ? params.status : "";
  const status = ["published", "private", "draft"].includes(requestedStatus)
    ? requestedStatus
    : "all";
  const requestedPage = Number(typeof params.page === "string" ? params.page : "1");
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const owner = { userEmail: email };
  const where: Prisma.PostWhereInput = {
    ...owner,
    ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
    ...(status === "draft"
      ? { status: "DRAFT" }
      : status === "all"
        ? {}
        : { AND: [publishedPostWhere], isPublished: status === "published" }),
  };
  const count = await prisma.post.count({ where });
  const pages = Math.max(1, Math.ceil(count / 20));
  const currentPage = Math.min(page, pages);
  const posts = await prisma.post.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (currentPage - 1) * 20,
    take: 20,
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      isPublished: true,
      updatedAt: true,
      createdAt: true,
      views: true,
      cat: { select: { title: true } },
    },
  });
  return (
    <AdminDashboard
      view="posts"
      posts={posts.map((post) => ({
        ...post,
        updatedAt: post.updatedAt?.toISOString() ?? null,
        createdAt: post.createdAt.toISOString(),
      }))}
      categories={[]}
      tags={[]}
      filters={{ q, status, page: currentPage, pages, count }}
    />
  );
}
