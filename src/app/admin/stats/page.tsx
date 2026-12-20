import { getAdminStats } from "@/server/admin/statsQueries";
import AdminStats from "@/components/admin/AdminStats";

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string | string[] }>;
}) {
  const data = await getAdminStats(await searchParams);
  return <AdminStats {...data} />;
}
