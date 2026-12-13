import { requireAdmin } from "@/server/auth";
import prisma from "@/lib/db/prisma";
import { publishedPostWhere } from "@/lib/data/postStatus";
import { ServerError } from "@/server/errors";
import type { CreateTagRequest } from "@/types/api/tag";
import type { TagWithPostCount, TagWithPosts } from "@/types/tag";
import type { Tag } from "@prisma/client";

/** 중복 응답에 기존 태그를 포함할 수 있도록 원본 데이터를 보관한다. */
export class DuplicateTagError extends ServerError {
  readonly existingTag: Tag;

  constructor(existingTag: Tag) {
    super("TAG_ALREADY_EXISTS");
    this.name = "DuplicateTagError";
    this.existingTag = existingTag;
  }
}

export async function listTags(): Promise<TagWithPostCount[]> {
  const tags: TagWithPostCount[] = await prisma.tag.findMany({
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
  return tags;
}

export async function getTag(id: string): Promise<TagWithPosts> {
  const tag: TagWithPosts | null = await prisma.tag.findUnique({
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

  if (!tag) {
    throw new ServerError("TAG_NOT_FOUND");
  }

  return tag;
}

export async function createTag({ name }: CreateTagRequest, email?: string | null): Promise<Tag> {
  requireAdmin(email);
  const existing = await prisma.tag.findUnique({ where: { name } });
  if (existing) throw new DuplicateTagError(existing);
  return prisma.tag.create({ data: { name } });
}

/** 게시글은 보존하고 태그 연결과 태그를 함께 삭제한다. */
export async function deleteTag(id: string, email?: string | null): Promise<void> {
  requireAdmin(email);
  await prisma.$transaction(async (tx) => {
    await tx.postTag.deleteMany({
      where: { tagId: id },
    });

    await tx.tag.delete({
      where: { id },
    });
  });
}
