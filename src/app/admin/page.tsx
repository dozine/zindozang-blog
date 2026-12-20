import { getAdminOverview } from "@/lib/data/admin/overview";
import AdminOverview from "@/components/admin/AdminOverview/AdminOverview";

export default async function AdminPage() {
  const data = await getAdminOverview();
  return <AdminOverview {...data} />;
}
