import { ServerError, serverErrorResponse } from "@/lib/api/serverError";
import { errorResponse } from "@/lib/api/errors";
import { getAuthSession } from "@/lib/services/authService";
import prisma from "@/lib/db/prisma";
import { toPostResponse } from "@/lib/serializers/responses";
import { postSlugSchema, updatePostSchema } from "@/lib/zod/post";
import { parseApiRequest } from "@/lib/zod/request";
import type { PostData } from "@/types/post";
import type { PostSlugRequest } from "@/types/api/post";
import { Post, Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

//GET SINGLE POST
export const GET = async (req: NextRequest, { params }: { params: Promise<PostSlugRequest> }) => {
  try {
    const { slug } = await params;
    const session = await getAuthSession();
    if (!postSlugSchema.safeParse({ slug }).success) {
      return errorResponse("INVALID_REQUEST");
    }
    const postExists = await prisma.post.findUnique({
      where: { slug },
      include: { user: true },
    });

    if (!postExists || postExists.status === "DRAFT") {
      return errorResponse("POST_NOT_FOUND");
    }

    if (!postExists.isPublished && session?.user?.email !== postExists.user.email) {
      return errorResponse("FORBIDDEN");
    }

    const post = await prisma.post.update({
      where: { slug },
      data: { views: { increment: 1 } },
      include: { user: true, tags: { include: { tag: true } } },
    });

    const formattedPost = {
      ...post,
      tags: post.tags.map((pt) => pt.tag),
    };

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
    const post: Post | null = await prisma.post.findUnique({
      where: { slug },
    });
    if (!post || post.status === "DRAFT") {
      return errorResponse("POST_NOT_FOUND");
    }
    if (post.userEmail !== session.user.email) {
      return errorResponse("FORBIDDEN");
    }

    await prisma.$transaction(async (tx) => {
      await tx.postTag.deleteMany({
        where: { postId: post.id },
      });

      await tx.post.delete({
        where: { slug },
      });
    });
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
    const body = validation.data;
    const { title, desc, img, tags, isPublished, catSlug } = body;
    const formattedImg: string[] = Array.isArray(img)
      ? img
      : typeof img === "string" && img.trim() !== ""
        ? [img]
        : [];

    const post = await prisma.post.findUnique({
      where: { slug },
      select: {
        status: true,
        id: true,
        userEmail: true,
        isPublished: true,
        catSlug: true,
      },
    });

    if (!post || post.status === "DRAFT") {
      return errorResponse("POST_NOT_FOUND");
    }

    if (post.userEmail !== session.user.email) {
      return errorResponse("FORBIDDEN");
    }

    const result = await prisma.$transaction(async (tx) => {
      if (catSlug && catSlug !== post.catSlug) {
        const category = await tx.category.findUnique({ where: { slug: catSlug } });
        if (!category) throw new ServerError("CATEGORY_NOT_FOUND");
      }

      await tx.postTag.deleteMany({
        where: { postId: post.id },
      });

      // 카테고리는 위에서 확인했으므로 관계 connect 없이 외래 키를 갱신한다.
      const updateData: Prisma.PostUncheckedUpdateInput = {
        title: title.trim(),
        desc: desc.trim(),
        ...(body.fontFamily !== undefined ? { fontFamily: body.fontFamily } : {}),
        img: formattedImg,
        isPublished: isPublished ?? post.isPublished,
      };

      if (catSlug !== undefined && catSlug !== post.catSlug) {
        updateData.catSlug = catSlug;
      }

      const updatedPost = await tx.post.update({
        where: { id: post.id },
        data: updateData,
      });

      if (tags && Array.isArray(tags) && tags.length > 0) {
        const validTagIds = tags.filter((id) => id && id.trim() !== "");
        if (validTagIds.length > 0) {
          await Promise.all(
            validTagIds.map(async (tagId) => {
              try {
                await tx.postTag.create({
                  data: {
                    postId: post.id,
                    tagId: tagId.trim(),
                  },
                });
              } catch (error) {
                if (
                  error instanceof Prisma.PrismaClientKnownRequestError &&
                  error.code === "P2002"
                ) {
                  return;
                }
                throw error;
              }
            })
          );
        }
      }

      // 업데이트된 게시글과 관련 데이터 조회
      const postWithTags = await tx.post.findUnique({
        where: { id: post.id },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              image: true,
            },
          },
          tags: {
            include: {
              tag: true,
            },
          },
        },
      });

      if (!postWithTags) {
        throw new ServerError("POST_NOT_FOUND");
      }

      // 응답 형식 변환
      const formattedResponse: PostData = {
        ...postWithTags,
        tags: postWithTags.tags.map((pt) => pt.tag),
      };

      return formattedResponse;
    });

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
