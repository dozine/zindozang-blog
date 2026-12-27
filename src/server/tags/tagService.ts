import { Prisma } from "@prisma/client";
import { createTagSchema, tagByIdSchema } from "@/lib/zod/tag";
import {
  findAllTagsWithTotalPostCount,
  findAllTagsWithPostCount,
  findTagWithPostsById,
  findTagByName,
  insertTag,
  deleteTagRelations,
  removeTag,
} from "./tagRepository";
import { requireAdmin } from "@/server/auth";
import prisma from "@/lib/db/prisma";
import { ServerError } from "@/server/errors/serverError";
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
  return findAllTagsWithPostCount();
}

export async function getTag(id: string): Promise<TagWithPosts> {
  const parsed = tagByIdSchema.safeParse({ id });
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");

  const tag = await findTagWithPostsById(id);

  if (!tag) {
    throw new ServerError("TAG_NOT_FOUND");
  }
  return tag;
}

export async function createTag(input: CreateTagRequest, email?: string | null): Promise<Tag> {
  requireAdmin(email);

  const parsed = createTagSchema.safeParse(input);
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");

  try {
    const normalizedName = parsed.data.name;
    const existing = await findTagByName(normalizedName);
    if (existing) throw new DuplicateTagError(existing);
    return await insertTag(normalizedName);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        // 사전 조회 이후 다른 요청이 생성한 태그도 선택할 수 있도록 다시 확인한다.
        const existing = await findTagByName(parsed.data.name);
        if (existing) throw new DuplicateTagError(existing);
        throw new ServerError("TAG_ALREADY_EXISTS");
      }
    }

    throw error;
  }
}

/** 게시글은 보존하고 태그 연결과 태그를 함께 삭제한다. */
export async function deleteTag(id: string, email?: string | null): Promise<void> {
  requireAdmin(email);
  const parsed = tagByIdSchema.safeParse({ id });
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");

  try {
    await prisma.$transaction(async (tx) => {
      await deleteTagRelations(tx, id);
      await removeTag(tx, id);
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        throw new ServerError("TAG_NOT_FOUND");
      }
    }

    throw error;
  }
}

export async function listTagsWithTotalPostCount() {
  return findAllTagsWithTotalPostCount();
}
