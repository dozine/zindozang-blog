import {
  draftIdSchema,
  saveDraftSchema,
  publishDraftSchema,
  deleteDraftSchema,
} from "@/lib/zod/draft";
import { Prisma } from "@prisma/client";
import { validatePostRelations } from "@/server/posts/postService";
import {
  findDraftsByAuthor,
  findDraftById,
  findDraftForDeletion,
  findDraftSlug,
  insertDraft,
  updateDraftVersion,
  findSavedDraft,
  deleteDraftTags,
  removeDraftVersion,
  publishDraftVersion,
  findPublishedDraft,
  replaceDraftTags,
} from "./draftRepository";
import { requireAdmin } from "@/server/auth";
import { randomUUID } from "crypto";
import prisma from "@/lib/db/prisma";
import { ServerError } from "@/server/errors/serverError";
import { resolvePostSlug } from "@/lib/utils/slug";
import type { SaveDraftRequest, DeleteDraftRequest, PublishDraftRequest } from "@/types/api/draft";
import type { PostData, PostWithTagRelations } from "@/types/post";

export async function listDrafts(email?: string | null): Promise<PostWithTagRelations[]> {
  requireAdmin(email);

  try {
    const posts = await findDraftsByAuthor(email);
    return posts;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2034") {
        throw new ServerError("DRAFT_CONFLICT");
      }
    }

    throw error;
  }
}

export async function saveDraft(
  input: SaveDraftRequest,
  email?: string | null
): Promise<PostWithTagRelations> {
  requireAdmin(email);
  const parsed = saveDraftSchema.safeParse(input);
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");

  try {
    const { id, updatedAt, content } = parsed.data;
    const data = {
      title: content.title,
      draftSlug: content.slugInput || null,
      desc: content.value,
      fontFamily: content.fontFamily,
      img: [...new Set([content.thumbnailImg, ...content.uploadedImages].filter(Boolean))],
      catSlug: content.catSlug || null,
      isPublished: content.isPublished,
    };
    const post = await prisma.$transaction(async (tx) => {
      const tagIds = await validatePostRelations(
        tx,
        data.catSlug,
        content.tags.map((tag) => tag.id)
      );
      let postId = id;
      if (postId) {
        const claimed = await updateDraftVersion(tx, postId, email, updatedAt ?? null, data);
        if (claimed.count !== 1) throw new ServerError("DRAFT_CONFLICT");
      } else {
        const created = await insertDraft(tx, email, `draft-${randomUUID()}`, data);
        postId = created.id;
      }
      await replaceDraftTags(tx, postId, tagIds);
      return findSavedDraft(tx, postId);
    });
    return post;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        throw new ServerError("POST_ALREADY_EXISTS");
      }
      if (error.code === "P2034") {
        throw new ServerError("DRAFT_CONFLICT");
      }
    }

    throw error;
  }
}

export async function getDraft(id: string, email?: string | null): Promise<PostWithTagRelations> {
  requireAdmin(email);
  const parsedParams = draftIdSchema.safeParse({ id });
  if (!parsedParams.success) throw new ServerError("INVALID_REQUEST");

  try {
    const post = await findDraftById(id, email);
    if (!post) throw new ServerError("DRAFT_NOT_FOUND");
    return post;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2034") {
        throw new ServerError("DRAFT_CONFLICT");
      }
    }

    throw error;
  }
}

export async function deleteDraft(
  id: string,
  input: DeleteDraftRequest,
  email?: string | null
): Promise<void> {
  requireAdmin(email);
  const parsedParams = draftIdSchema.safeParse({ id });
  if (!parsedParams.success) throw new ServerError("INVALID_REQUEST");
  const parsed = deleteDraftSchema.safeParse(input);
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");

  try {
    await prisma.$transaction(async (tx) => {
      const draft = await findDraftForDeletion(tx, id, email);
      if (!draft) throw new ServerError("DRAFT_NOT_FOUND");
      await deleteDraftTags(tx, id);
      const result = await removeDraftVersion(tx, id, email, parsed.data.updatedAt);
      if (result.count !== 1) throw new ServerError("DRAFT_CONFLICT");
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2034") {
        throw new ServerError("DRAFT_CONFLICT");
      }
    }

    throw error;
  }
}

export async function publishDraft(
  id: string,
  input: PublishDraftRequest,
  email?: string | null
): Promise<PostData> {
  requireAdmin(email);
  const parsedParams = draftIdSchema.safeParse({ id });
  if (!parsedParams.success) throw new ServerError("INVALID_REQUEST");
  const parsed = publishDraftSchema.safeParse(input);
  if (!parsed.success) throw new ServerError("INVALID_REQUEST");
  const body = parsed.data;

  try {
    const post = await prisma.$transaction(async (tx) => {
      const tagIds = await validatePostRelations(tx, body.catSlug, body.tags);
      const previous = body.slug === undefined ? await findDraftSlug(tx, id, email) : null;
      const slug =
        resolvePostSlug(body.title, body.slug ?? previous?.draftSlug) || `post-${randomUUID()}`;
      const result = await publishDraftVersion(tx, id, email, body.updatedAt, {
        slug,
        createdAt: new Date(),
        title: body.title,
        desc: body.desc,
        ...(body.fontFamily !== undefined ? { fontFamily: body.fontFamily } : {}),
        img: Array.isArray(body.img) ? body.img : body.img ? [body.img] : [],
        catSlug: body.catSlug || null,
        isPublished: body.isPublished ?? false,
      });
      if (result.count !== 1) throw new ServerError("DRAFT_CONFLICT");
      await replaceDraftTags(tx, id, tagIds);
      return findPublishedDraft(tx, id);
    });
    return { ...post, tags: post.tags.map((relation) => relation.tag) };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        throw new ServerError("POST_ALREADY_EXISTS");
      }
      if (error.code === "P2034") {
        throw new ServerError("DRAFT_CONFLICT");
      }
    }

    throw error;
  }
}
