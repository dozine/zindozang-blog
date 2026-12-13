import { serverErrorResponse } from "@/lib/api/serverError";
import { errorResponse } from "@/lib/api/errors";
import { getAuthSession } from "@/lib/services/authService";
import { getPost, updatePost, deletePost } from "@/server/posts/postService";
import { toPostResponse } from "@/lib/serializers/responses";
import { postSlugSchema, updatePostSchema } from "@/lib/zod/post";
import { parseApiRequest } from "@/lib/zod/request";
import type { PostSlugRequest } from "@/types/api/post";
import { NextRequest, NextResponse } from "next/server";

//GET SINGLE POST
export const GET = async (req: NextRequest, { params }: { params: Promise<PostSlugRequest> }) => {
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
};

//DELETE POST
export const DELETE = async (
  req: NextRequest,
  { params }: { params: Promise<PostSlugRequest> }
) => {
  try {
    const session = await getAuthSession();
    if (!session?.user?.email) {
      return errorResponse("UNAUTHORIZED");
    }
    const { slug } = await params;
    if (!postSlugSchema.safeParse({ slug }).success) {
      return errorResponse("INVALID_REQUEST");
    }
    await deletePost(slug, session.user.email);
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
};

export const PUT = async (req: NextRequest, { params }: { params: Promise<PostSlugRequest> }) => {
  try {
    const session = await getAuthSession();
    if (!session?.user?.email) {
      return errorResponse("UNAUTHORIZED");
    }

    const { slug } = await params;
    if (!postSlugSchema.safeParse({ slug }).success) {
      return errorResponse("INVALID_REQUEST");
    }

    const validation = await parseApiRequest(req, updatePostSchema);
    if (validation.success === false) return validation.response;
    const result = await updatePost(slug, validation.data, session.user.email);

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
};
