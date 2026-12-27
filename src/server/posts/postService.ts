import { createPostSchema, updatePostSchema, postSlugSchema } from "@/lib/zod/post";
import { isValidPagination } from "@/lib/zod/pagination";
import {
  findPosts,
  countManagedPosts,
  findManagedPosts,
  findRecentPostsByOwner,
  findPopularPostsByOwner,
  sumPostViewsByOwner,
  countPosts,
  findPostBySlug,
  findPostForUpdate,
  incrementPostViews,
  insertPost,
  insertPostTag,
  findPostWithRelationsById,
  findUpdatedPostById,
  updatePostById,
  deletePostTags,
  removePostBySlug,
  type PostWithRelations,
  type PostListFilter,
  type UpdatePostData,
} from "./postRepository";
import { Prisma } from "@prisma/client";
import { findCategoryBySlug } from "@/server/categories/categoryRepository";
import { findTagsByIds } from "@/server/tags/tagRepository";
import { requireAdmin, isAdminEmail } from "@/server/auth";
import { randomUUID } from "crypto";
import prisma from "@/lib/db/prisma";
import { ServerError } from "@/server/errors/serverError";
import { DEFAULT_POST_FONT, POST_PER_PAGE } from "@/lib/constants/post";
import { resolvePostSlug } from "@/lib/utils/slug";
import type { CreatePostRequest, UpdatePostRequest } from "@/types/api/post";
import type { PostData, PostManagementFilter } from "@/types/post";

/** 저장할 관계를 같은 트랜잭션에서 확인하고 중복 없는 태그 ID를 반환한다. */
export async function validatePostRelations(
  tx: Prisma.TransactionClient,
  catSlug: string | null | undefined,
  tags: string[] = []
): Promise<string[]> {
  if (catSlug && !(await findCategoryBySlug(catSlug, tx))) {
    throw new ServerError("CATEGORY_NOT_FOUND");
  }
  const tagIds = [...new Set(tags)];
  if (tagIds.length > 0) {
    const existing = await findTagsByIds(tx, tagIds);
    if (existing.length !== tagIds.length) throw new ServerError("TAG_NOT_FOUND");
  }
  return tagIds;
}

function formatPost(post: PostWithRelations): PostData {
  return { ...post, tags: post.tags.map(({ tag }) => tag) };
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
  if (!isValidPagination(page, postPerPage)) throw new ServerError("INVALID_REQUEST");
  const selectedTags = (Array.isArray(tags) ? tags : (tags?.split(".") ?? [])).filter(Boolean);
  const filter: PostListFilter = {
    cat,
    tags: selectedTags,
    visibility: isAdminEmail(userEmail)
      ? { kind: "all" }
      : userEmail
        ? { kind: "public-or-author", email: userEmail }
        : { kind: "public" },
  };
  const [posts, count] = await prisma.$transaction([
    findPosts(filter, postPerPage, Math.max(0, postPerPage * (page - 1))),
    countPosts(filter),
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
  const parsed = postSlugSchema.safeParse({ slug });
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");

  try {
    const post = await findPostBySlug(slug);
    if (!post || post.status === "DRAFT") throw new ServerError("POST_NOT_FOUND");
    if (!post.isPublished && post.userEmail !== userEmail) throw new ServerError("FORBIDDEN");
    return formatPost(await incrementPostViews(slug));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        throw new ServerError("POST_NOT_FOUND");
      }
    }

    throw error;
  }
}

export async function createPost(
  input: CreatePostRequest,
  userEmail?: string | null
): Promise<PostData> {
  requireAdmin(userEmail);
  const parsed = createPostSchema.safeParse(input);
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");
  const body = parsed.data;

  try {
    const safeImg: string[] = Array.isArray(body.img) ? body.img : body.img ? [body.img] : [];

    const result = await prisma.$transaction(async (tx) => {
      const tagIds = await validatePostRelations(tx, body.catSlug, body.tags);
      const post = await insertPost(tx, {
        title: body.title,
        slug: resolvePostSlug(body.title, body.slug) || `post-${randomUUID()}`,
        desc: body.desc,
        fontFamily: body.fontFamily ?? DEFAULT_POST_FONT,
        img: safeImg,
        userEmail,
        isPublished: body.isPublished ?? false,
        catSlug: body.catSlug || null,
      });

      // 태그가 있으면 PostTag 관계 생성
      if (tagIds && Array.isArray(tagIds) && tagIds.length > 0) {
        await Promise.all(tagIds.map((tagId) => insertPostTag(tx, post.id, tagId)));
      }

      const createdPostWithRelations = await findPostWithRelationsById(tx, post.id);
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
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        throw new ServerError("POST_ALREADY_EXISTS");
      }
    }
    throw error;
  }
}

export async function updatePost(
  slug: string,
  input: UpdatePostRequest,
  userEmail?: string | null
): Promise<PostData> {
  requireAdmin(userEmail);
  const parsedParams = postSlugSchema.safeParse({ slug });
  if (!parsedParams.success) throw new ServerError("INVALID_REQUEST");
  const parsed = updatePostSchema.safeParse(input);
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");
  const body = parsed.data;

  try {
    const { title, desc, img, tags, isPublished, catSlug } = body;
    const formattedImg: string[] = Array.isArray(img)
      ? img
      : typeof img === "string" && img.trim() !== ""
        ? [img]
        : [];

    const post = await findPostForUpdate(slug);

    if (!post || post.status === "DRAFT") {
      throw new ServerError("POST_NOT_FOUND");
    }

    if (post.userEmail !== userEmail) {
      throw new ServerError("FORBIDDEN");
    }

    const result = await prisma.$transaction(async (tx) => {
      const tagIds = await validatePostRelations(
        tx,
        catSlug === undefined ? post.catSlug : catSlug,
        tags
      );

      if (tags !== undefined) {
        await deletePostTags(tx, post.id);
      }

      // 카테고리는 위에서 확인했으므로 관계 connect 없이 외래 키를 갱신한다.
      const updateData: UpdatePostData = {
        title: title.trim(),
        desc: desc.trim(),
        ...(body.fontFamily !== undefined ? { fontFamily: body.fontFamily } : {}),
        ...(img !== undefined ? { img: formattedImg } : {}),
        isPublished: isPublished ?? post.isPublished,
      };

      if (catSlug !== undefined && catSlug !== post.catSlug) {
        updateData.catSlug = catSlug;
      }

      await updatePostById(tx, post.id, updateData);

      if (tags !== undefined) {
        await Promise.all(tagIds.map((tagId) => insertPostTag(tx, post.id, tagId)));
      }

      // 업데이트된 게시글과 관련 데이터 조회
      const postWithTags = await findUpdatedPostById(tx, post.id);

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
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        throw new ServerError("POST_ALREADY_EXISTS");
      }
      if (error.code === "P2025") {
        throw new ServerError("POST_NOT_FOUND");
      }
    }

    throw error;
  }
}

export async function deletePost(slug: string, userEmail?: string | null): Promise<void> {
  requireAdmin(userEmail);
  const parsed = postSlugSchema.safeParse({ slug });
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");

  try {
    const post = await findPostBySlug(slug);
    if (!post || post.status === "DRAFT") throw new ServerError("POST_NOT_FOUND");
    if (post.userEmail !== userEmail) throw new ServerError("FORBIDDEN");
    await prisma.$transaction(async (tx) => {
      await deletePostTags(tx, post.id);
      await removePostBySlug(tx, slug);
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        throw new ServerError("POST_NOT_FOUND");
      }
    }

    throw error;
  }
}

export async function getPostManagementOverview(userEmail: string) {
  const [published, privateCount, drafts, recent] = await Promise.all([
    countManagedPosts({ userEmail, q: "", status: "published" }),
    countManagedPosts({ userEmail, q: "", status: "private" }),
    countManagedPosts({ userEmail, q: "", status: "draft" }),
    findRecentPostsByOwner(userEmail, 5),
  ]);
  return { published, privateCount, drafts, recent };
}

export async function listManagedPosts(filter: PostManagementFilter, page: number) {
  const pageSize = 20;
  const count = await countManagedPosts(filter);
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const currentPage = Math.min(page, pages);
  const posts = await findManagedPosts(filter, pageSize, (currentPage - 1) * pageSize);
  return { posts, count, pages, page: currentPage };
}

export async function getPublicPostStats(userEmail: string) {
  const [popular, views] = await Promise.all([
    findPopularPostsByOwner(userEmail, 10),
    sumPostViewsByOwner(userEmail),
  ]);
  return { popular, totalViews: views._sum.views ?? 0 };
}
