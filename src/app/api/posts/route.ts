import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/server/auth/session";

import { errorResponse } from "@/server/errors/errorResponse";
import { ServerError } from "@/server/errors/serverError";

import { createPost, listPosts } from "@/server/posts/postService";

import { toPostResponse } from "@/lib/serializers/responses";

import { createPostSchema, postListQuerySchema } from "@/lib/zod/post";
import { parseApiRequest } from "@/lib/zod/request";

export async function GET(request: NextRequest) {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;

    const { searchParams } = new URL(request.url);
    const parsedQuery = postListQuerySchema.safeParse({ page: searchParams.get("page") ?? "1" });
    if (!parsedQuery.success) {
      return errorResponse("INVALID_REQUEST", {
        message: "페이지는 조회 가능한 범위의 양의 정수로 입력해주세요.",
      });
    }

    const { posts, count } = await listPosts(
      {
        page: parsedQuery.data.page,
        cat: searchParams.get("cat") ?? undefined,
        tags: searchParams.get("tags") ?? undefined,
      },
      userEmail
    );

    const data = { posts: posts.map(toPostResponse), count };
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    console.error("게시글 목록 조회 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAuthSession();
    const userEmail = session?.user?.email;
    requireAdmin(userEmail);

    const parsedBody = await parseApiRequest(request, createPostSchema);
    if (!parsedBody.success) {
      return parsedBody.response;
    }

    const post = await createPost(parsedBody.data, userEmail);

    const data = toPostResponse(post);
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    if (error instanceof ServerError) {
      return errorResponse(error.code);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return errorResponse("POST_ALREADY_EXISTS");
      }
    }

    console.error("게시글 생성 오류:", error);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
}
