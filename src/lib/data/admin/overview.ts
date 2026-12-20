import { getAdminEmail } from "@/server/auth/adminSession";
import { getPostManagementOverview } from "@/server/posts/postService";
import { getVisitorStats } from "@/server/visitors/visitorService";

export async function getAdminOverview() {
  const email = await getAdminEmail();
  const [posts, visitors] = await Promise.all([
    getPostManagementOverview(email),
    getVisitorStats(),
  ]);
  return { ...posts, ...visitors };
}
