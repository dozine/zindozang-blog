import { errorResponse } from "@/lib/api/errors";
import { randomUUID } from "crypto";
import { resolvePostSlug } from "@/lib/utils/slug";
import { DEFAULT_POST_FONT, POST_PER_PAGE } from "@/lib/constants/post";
import { publishedPostWhere } from "@/lib/data/postStatus";
import { getAuthSession } from "@/lib/services/authService";
import prisma from "@/lib/db/prisma";
import { toPostResponse } from "@/lib/serializers/responses";
import { createPostSchema, postListQuerySchema } from "@/lib/zod/post";
import { parseApiRequest } from "@/lib/zod/request";
import { Prisma, Tag } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

type PostWithRelations = Prisma.PostGetPayload<{
  include: {
    user: true;
    tags: {
      include: {
        tag: true;
      };
    };
  };
}>;

type FormattedPost = Omit<PostWithRelations, "tags" | "user"> & {
  tags: Tag[];
  user: {
    id: string;
    email: string;
    name: string | null;
    image: string | null;
  };
};

export const GET = async (req: NextRequest) => {
  try {
    const session = await getAuthSession();
    const { searchParams } = new URL(req.url);
    const cat: string | null = searchParams.get("cat");
    const tagsParam: string | null = searchParams.get("tags");
    const pageParam: string | null = searchParams.get("page");

    const parsed = postListQuerySchema.safeParse({ page: pageParam ?? "1" });
    if (!parsed.success) {
      return errorResponse("INVALID_REQUEST", {
        message: "페이지는 조회 가능한 범위의 양의 정수로 입력해주세요.",
      });
    }
    const { page } = parsed.data;
    const skip = POST_PER_PAGE * (page - 1);

    const selectedTags: string[] = tagsParam
      ? tagsParam.split(".").filter((tag) => tag !== "")
      : [];
    let where: Prisma.PostWhereInput = {
      isPublished: true,
      ...(cat && { catSlug: cat }),
      ...(selectedTags.length > 0 && {
        tags: {
          some: {
            tag: {
              name: { in: selectedTags },
            },
          },
        },
      }),
    };

    const userEmail = session?.user?.email;
    if (userEmail) {
      if (process.env.MYEMAIL && userEmail === process.env.MYEMAIL) {
        delete where.isPublished; // 관리자는 모든 글을 볼 수 있도록
      } else {
        where = {
          AND: [
            { ...where, isPublished: undefined },
            {
              OR: [{ isPublished: true }, { userEmail }],
            },
          ],
        };
      }
    }

    where = { AND: [where, publishedPostWhere] };

    const query: Prisma.PostFindManyArgs = {
      take: POST_PER_PAGE,
      skip: skip,
      where,
      orderBy: { createdAt: "desc" },
      include: {
        user: true,
        tags: {
          include: {
            tag: true,
          },
        },
      },
    };

    const posts = (await prisma.post.findMany(query)) as PostWithRelations[];
    const count = await prisma.post.count({ where: query.where });

    const formattedPosts: FormattedPost[] = posts.map((post) => ({
      ...post,
      tags: post.tags.map((pt) => pt.tag),
      user: {
        id: post.user.id,
        email: post.user.email,
        name: post.user.name || "",
        image: post.user.image || "",
      },
    }));

    return new NextResponse(JSON.stringify({ posts: formattedPosts.map(toPostResponse), count }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
      },
    });
  } catch (err) {
    console.error(err);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
};

//CREATE A POST
export const POST = async (req: NextRequest) => {
  try {
    const session = await getAuthSession();

    const userEmail = session?.user?.email;
    if (!userEmail) {
      return errorResponse("UNAUTHORIZED");
    }

    const validation = await parseApiRequest(req, createPostSchema);
    if (validation.success === false) return validation.response;
    const body = validation.data;
    const { tags: tagIds } = body;
    const safeImg: string[] = Array.isArray(body.img) ? body.img : body.img ? [body.img] : [];

    const result = await prisma.$transaction(async (tx) => {
      const post = await tx.post.create({
        data: {
          status: "PUBLISHED",
          title: body.title,
          slug: resolvePostSlug(body.title, body.slug) || `post-${randomUUID()}`,
          desc: body.desc,
          fontFamily: body.fontFamily ?? DEFAULT_POST_FONT,
          img: safeImg,
          user: {
            connect: { email: userEmail },
          },
          isPublished: body.isPublished ?? false,
          ...(body.catSlug ? { cat: { connect: { slug: body.catSlug } } } : {}),
        },
      });

      // 태그가 있으면 PostTag 관계 생성
      if (tagIds && Array.isArray(tagIds) && tagIds.length > 0) {
        await Promise.all(
          tagIds.map((tagIds: string) =>
            tx.postTag.create({
              data: {
                postId: post.id,
                tagId: tagIds,
              },
            })
          )
        );
      }

      type PostWithRelations = Prisma.PostGetPayload<{
        where: { id: string };
        include: { user: true; tags: { include: { tag: true } } };
      }>;

      const createdPostWithRelations: PostWithRelations | null = await tx.post.findUnique({
        where: { id: post.id },
        include: {
          user: true,
          tags: {
            include: {
              tag: true,
            },
          },
        },
      });
      if (!createdPostWithRelations) {
        throw new Error("Created post not found after transaction");
      }
      return createdPostWithRelations;
    });

    const formattedResult = {
      ...result,
      tags: result.tags.map((pt) => pt.tag),
    };

    return new NextResponse(JSON.stringify(toPostResponse(formattedResult)), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return errorResponse("POST_ALREADY_EXISTS");
    }
    console.error("Error creating post:", err);
    return errorResponse("INTERNAL_SERVER_ERROR");
  }
};
