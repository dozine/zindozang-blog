import prisma from "@/lib/db/prisma";
import { publishedPostWhere } from "@/lib/data/postStatus";
import type { TagWithPostCount, TagWithPosts } from "@/types/tag";
import type { Tag, Prisma } from "@prisma/client";

export function findAllTagsWithPostCount(): Promise<TagWithPostCount[]> {
  return prisma.tag.findMany({
    include: {
      _count: {
        select: {
          posts: {
            where: {
              post: {
                isPublished: true,
                AND: [publishedPostWhere],
              },
            },
          },
        },
      },
    },
  });
}

export function findTagWithPostsById(id: string): Promise<TagWithPosts | null> {
  return prisma.tag.findUnique({
    where: { id },
    include: {
      posts: {
        where: {
          post: {
            isPublished: true,
            AND: [publishedPostWhere],
          },
        },
        include: {
          post: true,
        },
      },
    },
  });
}

export function findTagByName(name: string): Promise<Tag | null> {
  return prisma.tag.findUnique({ where: { name } });
}

export function insertTag(name: string): Promise<Tag> {
  return prisma.tag.create({ data: { name } });
}

export function deleteTagRelations(tx: Prisma.TransactionClient, tagId: string) {
  return tx.postTag.deleteMany({ where: { tagId } });
}

export function removeTag(tx: Prisma.TransactionClient, id: string): Promise<Tag> {
  return tx.tag.delete({ where: { id } });
}

export function findTagsByIds(tx: Prisma.TransactionClient, ids: string[]) {
  return tx.tag.findMany({ where: { id: { in: ids } }, select: { id: true } });
}

export function findAllTagsWithTotalPostCount() {
  return prisma.tag.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { posts: true } } },
  });
}
