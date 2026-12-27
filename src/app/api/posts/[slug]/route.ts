import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";

import { errorResponse } from "@/server/errors/errorResponse";
import { ServerError } from "@/server/errors/serverError";

import { getPost, updatePost, deletePost } from "@/server/posts/postService";

import { toPostResponse } from "@/lib/serializers/responses";

import { postSlugSchema, updatePostSchema } from "@/lib/zod/post";
import { parseApiRequest } from "@/lib/zod/request";

import type { PostSlugRequest } from "@/types/api/post";

interface PostRouteContext {
  params: Promise<PostSlugRequest>;
}

export async function GET(_request: NextRequest, { params }: PostRouteContext) {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;

    const parsedParams = postSlugSchema.safeParse(await params);
    if (!parsedParams.success) {
      return errorResponse("INVALID_REQUEST");
    }

    const post = await getPost(parsedParams.data.slug, userEmail);

    const data = toPostResponse(post);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return errorResponse("POST_NOT_FOUND");
      }
    }

    console.error("게시글 조회 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}

export async function PUT(request: NextRequest, { params }: PostRouteContext) {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;
    requireAdmin(userEmail);

    const parsedParams = postSlugSchema.safeParse(await params);
    if (!parsedParams.success) {
      return errorResponse("INVALID_REQUEST");
    }

    const parsedBody = await parseApiRequest(request, updatePostSchema);
    if (!parsedBody.success) {
      return parsedBody.response;
    }

    const post = await updatePost(parsedParams.data.slug, parsedBody.data, userEmail);

    const data = toPostResponse(post);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return errorResponse("POST_ALREADY_EXISTS");
      }
      if (error.code === "P2025") {
        return errorResponse("POST_NOT_FOUND");
      }
    }

    console.error("게시글 수정 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}

export async function DELETE(_request: NextRequest, { params }: PostRouteContext) {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;
    requireAdmin(userEmail);

    const parsedParams = postSlugSchema.safeParse(await params);
    if (!parsedParams.success) {
      return errorResponse("INVALID_REQUEST");
    }

    await deletePost(parsedParams.data.slug, userEmail);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return errorResponse("POST_NOT_FOUND");
      }
    }

    console.error("게시글 삭제 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}
