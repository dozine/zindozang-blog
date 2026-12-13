import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { ServerError } from "@/server/errors";
import { DEFAULT_POST_FONT, POST_PER_PAGE } from "@/lib/constants/post";
import { publishedPostWhere } from "@/lib/data/postStatus";
import { resolvePostSlug } from "@/lib/utils/slug";
import type { CreatePostRequest, UpdatePostRequest } from "@/types/api/post";
import type { PostData } from "@/types/post";

const postInclude = { user: true, tags: { include: { tag: true } } } as const;
type PostWithRelations = Prisma.PostGetPayload<{ include: typeof postInclude }>;

function formatPost(post: PostWithRelations): PostData {
  return { ...post, tags: post.tags.map(({ tag }) => tag) };
}

function requireUser(userEmail?: string | null): asserts userEmail is string {
  if (!userEmail) throw new ServerError("UNAUTHORIZED");
}

export interface ListPostsInput {
  page: number;
  cat?: string;
  tags?: string | string[];
  postPerPage?: number;
}

export async function listPosts(
  { page, cat, tags, postPerPage = POST_PER_PAGE }: ListPostsInput,
  userEmail?: string | null
) {
  const selectedTags = (Array.isArray(tags) ? tags : (tags?.split(".") ?? [])).filter(Boolean);
  const isAdmin = Boolean(userEmail && process.env.MYEMAIL && userEmail === process.env.MYEMAIL);
  const where: Prisma.PostWhereInput = {
    AND: [publishedPostWhere],
    ...(cat && { catSlug: cat }),
    ...(selectedTags.length > 0 && {
      tags: { some: { tag: { name: { in: selectedTags } } } },
    }),
    ...(!isAdmin && {
      OR: [{ isPublished: true }, ...(userEmail ? [{ userEmail }] : [])],
    }),
  };
  const [posts, count] = await prisma.$transaction([
    prisma.post.findMany({
      take: postPerPage,
      skip: Math.max(0, postPerPage * (page - 1)),
      where,
      orderBy: { createdAt: "desc" },
      include: postInclude,
    }),
    prisma.post.count({ where }),
  ]);
  return {
    posts: posts.map((post) => {
      const formatted = formatPost(post);
      return {
        ...formatted,
        user: {
          ...formatted.user,
          name: formatted.user.name || "",
          image: formatted.user.image || "",
        },
      };
    }),
    count,
  };
}

/** 초안을 제외하고 열람 권한을 확인한 뒤 조회수를 증가시킨다. */
export async function getPost(slug: string, userEmail?: string | null): Promise<PostData> {
  const post = await prisma.post.findUnique({ where: { slug } });
  if (!post || post.status === "DRAFT") throw new ServerError("POST_NOT_FOUND");
  if (!post.isPublished && post.userEmail !== userEmail) throw new ServerError("FORBIDDEN");
  return formatPost(
    await prisma.post.update({
      where: { slug },
      data: { views: { increment: 1 } },
      include: postInclude,
    })
  );
}

export async function createPost(
  body: CreatePostRequest,
  userEmail?: string | null
): Promise<PostData> {
  requireUser(userEmail);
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

  return formattedResult;
}

export async function updatePost(
  slug: string,
  body: UpdatePostRequest,
  userEmail?: string | null
): Promise<PostData> {
  requireUser(userEmail);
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
    throw new ServerError("POST_NOT_FOUND");
  }

  if (post.userEmail !== userEmail) {
    throw new ServerError("FORBIDDEN");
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

    await tx.post.update({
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
              if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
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

  return result;
}

export async function deletePost(slug: string, userEmail?: string | null): Promise<void> {
  requireUser(userEmail);
  const post = await prisma.post.findUnique({ where: { slug } });
  if (!post || post.status === "DRAFT") throw new ServerError("POST_NOT_FOUND");
  if (post.userEmail !== userEmail) throw new ServerError("FORBIDDEN");
  await prisma.$transaction(async (tx) => {
    await tx.postTag.deleteMany({ where: { postId: post.id } });
    await tx.post.delete({ where: { slug } });
  });
}
