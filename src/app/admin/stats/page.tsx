import { getAdminStats } from "@/lib/data/admin/stats";
import AdminStats from "@/components/admin/AdminStats/AdminStats";

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string | string[] }>;
}) {
  const data = await getAdminStats(await searchParams);
  return <AdminStats {...data} />;
}
