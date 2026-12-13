import { cache } from "react";
import { getAuthSession } from "@/lib/services/authService";
import { toPostView } from "@/lib/serializers/responses";
import { postSlugSchema } from "@/lib/zod/post";
import { getPost, listPosts, type ListPostsInput } from "@/server/posts/postService";
import type { PostDetailView, PostListData } from "@/types/post";

export const getPostData = cache(async (slug: string): Promise<PostDetailView | null> => {
  try {
    const decodedSlug = decodeURIComponent(slug);
    if (!postSlugSchema.safeParse({ slug: decodedSlug }).success) return null;
    const session = await getAuthSession();
    const userEmail = session?.user?.email;
    const post = await getPost(decodedSlug, userEmail);
    return { ...toPostView(post), isAuthor: Boolean(userEmail && userEmail === post.userEmail) };
  } catch (error) {
    console.error("Error fetching post data:", error);
    return null;
  }
});

export const getPosts = cache(async (input: ListPostsInput): Promise<PostListData | null> => {
  try {
    const session = await getAuthSession();
    const { posts, count } = await listPosts(input, session?.user?.email);
    return { posts: posts.map(toPostView), count };
  } catch (error) {
    console.error("Error fetching posts:", error);
    return null;
  }
});
