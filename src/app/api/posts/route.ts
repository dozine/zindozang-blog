import { requireUser } from "@/server/auth";
import { errorResponse } from "@/server/errors/errorResponse";
import { serverErrorResponse } from "@/server/errors/serverErrorResponse";
import { getAuthSession } from "@/lib/services/authService";
import { toPostResponse } from "@/lib/serializers/responses";
import { createPostSchema, postListQuerySchema } from "@/lib/zod/post";
import { parseApiRequest } from "@/lib/zod/request";
import { createPost, listPosts } from "@/server/posts/postService";
import { NextRequest, NextResponse } from "next/server";

export const GET = async (req: NextRequest) => {
  try {
    const session = await getAuthSession();
    const { searchParams } = new URL(req.url);
    const parsed = postListQuerySchema.safeParse({ page: searchParams.get("page") ?? "1" });
    if (!parsed.success) {
      return errorResponse("INVALID_REQUEST", {
        message: "페이지는 조회 가능한 범위의 양의 정수로 입력해주세요.",
      });
    }
    const { posts, count } = await listPosts(
      {
        page: parsed.data.page,
        cat: searchParams.get("cat") ?? undefined,
        tags: searchParams.get("tags") ?? undefined,
      },
      session?.user?.email
    );
    return NextResponse.json({ posts: posts.map(toPostResponse), count });
  } catch (error) {
    return serverErrorResponse(error, { context: "Error listing posts:" });
  }
};

export const POST = async (req: NextRequest) => {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireUser(email);
    const validation = await parseApiRequest(req, createPostSchema);
    if (validation.success === false) return validation.response;
    const post = await createPost(validation.data, email);
    return NextResponse.json(toPostResponse(post));
  } catch (error) {
    return serverErrorResponse(error, {
      context: "Error creating post:",
      prismaErrors: { P2002: "POST_ALREADY_EXISTS" },
    });
  }
};
