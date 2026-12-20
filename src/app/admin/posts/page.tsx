import type { Metadata } from "next";
import AdminPosts from "@/components/admin/AdminPosts/AdminPosts";
import { getAdminPosts } from "@/lib/data/admin/posts";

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
  const data = await getAdminPosts(await searchParams);
  return <AdminPosts {...data} />;
}
