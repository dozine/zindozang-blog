import { requireAdmin } from "@/server/auth";
import { serverErrorResponse } from "@/server/errors/serverErrorResponse";
import { errorResponse } from "@/server/errors/errorResponse";
import { getAuthSession } from "@/server/auth/session";
import { getPost, updatePost, deletePost } from "@/server/posts/postService";
import { toPostResponse } from "@/lib/serializers/responses";
import { postSlugSchema, updatePostSchema } from "@/lib/zod/post";
import { parseApiRequest } from "@/lib/zod/request";
import type { PostSlugRequest } from "@/types/api/post";
import { NextRequest, NextResponse } from "next/server";

interface PostRouteContext {
  params: Promise<PostSlugRequest>;
}

//GET SINGLE POST
export async function GET(_req: NextRequest, { params }: PostRouteContext) {
  try {
    const { slug } = await params;
    const session = await getAuthSession();
    if (!postSlugSchema.safeParse({ slug }).success) {
      return errorResponse("INVALID_REQUEST");
    }
    const formattedPost = await getPost(slug, session?.user?.email);

    return new NextResponse(JSON.stringify(toPostResponse(formattedPost)), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return serverErrorResponse(err, {
      context: "Error",
      prismaErrors: { P2025: "POST_NOT_FOUND" },
    });
  }
}

//DELETE POST
export async function DELETE(_req: NextRequest, { params }: PostRouteContext) {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireAdmin(email);
    const { slug } = await params;
    if (!postSlugSchema.safeParse({ slug }).success) {
      return errorResponse("INVALID_REQUEST");
    }
    await deletePost(slug, email);
    return new NextResponse(JSON.stringify({ message: "Post deleted" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return serverErrorResponse(err, {
      context: "Errror deleting post:",
      prismaErrors: { P2025: "POST_NOT_FOUND" },
    });
  }
}

export async function PUT(req: NextRequest, { params }: PostRouteContext) {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireAdmin(email);

    const { slug } = await params;
    if (!postSlugSchema.safeParse({ slug }).success) {
      return errorResponse("INVALID_REQUEST");
    }

    const parsedBody = await parseApiRequest(req, updatePostSchema);
    if (parsedBody.success === false) return parsedBody.response;
    const result = await updatePost(slug, parsedBody.data, email);

    return new NextResponse(JSON.stringify(toPostResponse(result)), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    return serverErrorResponse(error, {
      context: "Error updating post:",
      prismaErrors: {
        P2002: "POST_ALREADY_EXISTS",
        P2025: "POST_NOT_FOUND",
      },
    });
  }
}
