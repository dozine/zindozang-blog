import { getAdminTaxonomies } from "@/server/admin/taxonomiesQueries";
import AdminTaxonomies from "@/components/admin/AdminTaxonomies";

export default async function TaxonomiesPage() {
  const data = await getAdminTaxonomies();
  return <AdminTaxonomies {...data} />;
}
