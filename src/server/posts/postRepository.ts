import type { PostManagementFilter } from "@/types/post";
import prisma from "@/lib/db/prisma";
import { publishedPostWhere } from "@/lib/data/postStatus";
import type { Post, Prisma } from "@prisma/client";

const postInclude = { user: true, tags: { include: { tag: true } } } as const;
export type PostWithRelations = Prisma.PostGetPayload<{ include: typeof postInclude }>;

export type PostVisibility =
  | { kind: "all" }
  | { kind: "public" }
  | { kind: "public-or-author"; email: string };

export interface PostListFilter {
  cat?: string;
  tags: string[];
  visibility: PostVisibility;
}

function postListWhere({ cat, tags, visibility }: PostListFilter): Prisma.PostWhereInput {
  return {
    AND: [publishedPostWhere],
    ...(cat && { catSlug: cat }),
    ...(tags.length > 0 && { tags: { some: { tag: { name: { in: tags } } } } }),
    ...(visibility.kind !== "all" && {
      OR: [
        { isPublished: true },
        ...(visibility.kind === "public-or-author" ? [{ userEmail: visibility.email }] : []),
      ],
    }),
  };
}

// PrismaPromise를 유지하여 서비스의 배열 트랜잭션에서 함께 실행한다.
export function findPosts(filter: PostListFilter, take: number, skip: number) {
  return prisma.post.findMany({
    take,
    skip,
    where: postListWhere(filter),
    orderBy: { createdAt: "desc" },
    include: postInclude,
  });
}

export function countPosts(filter: PostListFilter) {
  return prisma.post.count({ where: postListWhere(filter) });
}

export function findPostBySlug(slug: string) {
  return prisma.post.findUnique({ where: { slug } });
}

export function findPostForUpdate(slug: string) {
  return prisma.post.findUnique({
    where: { slug },
    select: { status: true, id: true, userEmail: true, isPublished: true, catSlug: true },
  });
}

export function incrementPostViews(slug: string) {
  return prisma.post.update({
    where: { slug },
    data: { views: { increment: 1 } },
    include: postInclude,
  });
}

export type InsertPostData = Pick<
  Post,
  "title" | "slug" | "desc" | "fontFamily" | "img" | "userEmail" | "isPublished" | "catSlug"
>;

export function insertPost(tx: Prisma.TransactionClient, input: InsertPostData) {
  const { userEmail, catSlug, ...fields } = input;
  return tx.post.create({
    data: {
      ...fields,
      status: "PUBLISHED",
      user: { connect: { email: userEmail } },
      ...(catSlug ? { cat: { connect: { slug: catSlug } } } : {}),
    },
  });
}

export type UpdatePostData = Pick<Post, "title" | "desc" | "img" | "isPublished"> &
  Partial<Pick<Post, "fontFamily" | "catSlug">>;

export function updatePostById(tx: Prisma.TransactionClient, id: string, data: UpdatePostData) {
  return tx.post.update({ where: { id }, data });
}

export function findPostWithRelationsById(tx: Prisma.TransactionClient, id: string) {
  return tx.post.findUnique({ where: { id }, include: postInclude });
}

export function findUpdatedPostById(tx: Prisma.TransactionClient, id: string) {
  return tx.post.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, email: true, name: true, image: true } },
      tags: { include: { tag: true } },
    },
  });
}

export function insertPostTag(tx: Prisma.TransactionClient, postId: string, tagId: string) {
  return tx.postTag.create({ data: { postId, tagId } });
}

export function deletePostTags(tx: Prisma.TransactionClient, postId: string) {
  return tx.postTag.deleteMany({ where: { postId } });
}

export function removePostBySlug(tx: Prisma.TransactionClient, slug: string) {
  return tx.post.delete({ where: { slug } });
}

function managedPostWhere({ userEmail, q, status }: PostManagementFilter): Prisma.PostWhereInput {
  return {
    userEmail,
    ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
    ...(status === "draft"
      ? { status: "DRAFT" }
      : status === "all"
        ? {}
        : { AND: [publishedPostWhere], isPublished: status === "published" }),
  };
}

export function countManagedPosts(filter: PostManagementFilter) {
  return prisma.post.count({ where: managedPostWhere(filter) });
}

export function findManagedPosts(filter: PostManagementFilter, take: number, skip: number) {
  return prisma.post.findMany({
    where: managedPostWhere(filter),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip,
    take,
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      isPublished: true,
      updatedAt: true,
      createdAt: true,
      views: true,
      cat: { select: { title: true } },
    },
  });
}

export function findRecentPostsByOwner(userEmail: string, take: number) {
  return prisma.post.findMany({
    where: { userEmail },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    take,
    select: { id: true, title: true, slug: true, status: true, isPublished: true, updatedAt: true },
  });
}

export function findPopularPostsByOwner(userEmail: string, take: number) {
  return prisma.post.findMany({
    where: managedPostWhere({ userEmail, q: "", status: "published" }),
    orderBy: [{ views: "desc" }, { id: "asc" }],
    take,
    select: { id: true, slug: true, title: true, views: true },
  });
}

export function sumPostViewsByOwner(userEmail: string) {
  return prisma.post.aggregate({
    where: managedPostWhere({ userEmail, q: "", status: "published" }),
    _sum: { views: true },
  });
}
