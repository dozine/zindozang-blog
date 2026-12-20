import { createTagSchema } from "@/lib/zod/tag";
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
  const tag = await findTagWithPostsById(id);

  if (!tag) {
    throw new ServerError("TAG_NOT_FOUND");
  }
  return tag;
}

export async function createTag({ name }: CreateTagRequest, email?: string | null): Promise<Tag> {
  requireAdmin(email);
  const parsed = createTagSchema.safeParse({ name });
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");
  const normalizedName = parsed.data.name;
  const existing = await findTagByName(normalizedName);
  if (existing) throw new DuplicateTagError(existing);
  return insertTag(normalizedName);
}

/** 게시글은 보존하고 태그 연결과 태그를 함께 삭제한다. */
export async function deleteTag(id: string, email?: string | null): Promise<void> {
  requireAdmin(email);
  await prisma.$transaction(async (tx) => {
    await deleteTagRelations(tx, id);
    await removeTag(tx, id);
  });
}

export async function listTagsWithTotalPostCount() {
  return findAllTagsWithTotalPostCount();
}
