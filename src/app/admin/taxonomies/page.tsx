import { getAdminTaxonomies } from "@/lib/data/admin/taxonomies";
import AdminTaxonomies from "@/components/admin/AdminTaxonomies/AdminTaxonomies";

export default async function TaxonomiesPage() {
  const data = await getAdminTaxonomies();
  return <AdminTaxonomies {...data} />;
}
