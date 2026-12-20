import { getAdminEmail } from "@/server/auth/adminSession";
import { listManagedPosts } from "@/server/posts/postService";

export async function getAdminPosts(params: {
  q?: string | string[];
  status?: string | string[];
  page?: string | string[];
}) {
  const email = await getAdminEmail();
  const q = (typeof params.q === "string" ? params.q : "").trim().slice(0, 200);
  const requestedStatus = typeof params.status === "string" ? params.status : "";
  const status =
    requestedStatus === "published" || requestedStatus === "private" || requestedStatus === "draft"
      ? requestedStatus
      : "all";
  const requestedPage = Number(typeof params.page === "string" ? params.page : "1");
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const result = await listManagedPosts({ userEmail: email, q, status }, page);
  return {
    posts: result.posts.map((post) => ({
      ...post,
      updatedAt: post.updatedAt?.toISOString() ?? null,
      createdAt: post.createdAt.toISOString(),
    })),
    filters: { q, status, page: result.page, pages: result.pages, count: result.count },
  };
}
