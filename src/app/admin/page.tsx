import { getAdminOverview } from "@/server/admin/overviewQueries";
import AdminOverview from "@/components/admin/AdminOverview";

export default async function AdminPage() {
  const data = await getAdminOverview();
  return <AdminOverview {...data} />;
}
