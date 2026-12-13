import { randomUUID } from "crypto";
import prisma from "@/lib/db/prisma";
import { ServerError } from "@/server/errors";
import { resolvePostSlug } from "@/lib/utils/slug";
import type { SaveDraftRequest, DeleteDraftRequest, PublishDraftRequest } from "@/types/api/draft";
import type { PostData, PostWithTagRelations } from "@/types/post";
import { Prisma } from "@prisma/client";

const draftInclude = { tags: { include: { tag: true } } } as const;
async function replaceDraftTags(tx: Prisma.TransactionClient, postId: string, tagIds: string[]) {
  await tx.postTag.deleteMany({ where: { postId } });
  for (const tagId of new Set(tagIds)) await tx.postTag.create({ data: { postId, tagId } });
}

function draftVersionWhere(updatedAt: string | null): Prisma.PostWhereInput {
  return updatedAt === null
    ? { OR: [{ updatedAt: null }, { updatedAt: { isSet: false } }] }
    : { updatedAt: new Date(updatedAt) };
}

function requireUser(email?: string | null): asserts email is string {
  if (!email) throw new ServerError("UNAUTHORIZED");
}

export async function listDrafts(email?: string | null): Promise<PostWithTagRelations[]> {
  requireUser(email);
  const posts = await prisma.post.findMany({
    where: { userEmail: email, status: "DRAFT" },
    orderBy: { updatedAt: "desc" },
    include: draftInclude,
  });
  return posts;
}

export async function saveDraft(
  input: SaveDraftRequest,
  email?: string | null
): Promise<PostWithTagRelations> {
  requireUser(email);
  const { id, updatedAt, content } = input;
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
    let postId = id;
    if (postId) {
      const claimed = await tx.post.updateMany({
        where: {
          id: postId,
          userEmail: email,
          status: "DRAFT",
          ...draftVersionWhere(updatedAt ?? null),
        },
        data,
      });
      if (claimed.count !== 1) throw new ServerError("DRAFT_CONFLICT");
    } else {
      const created = await tx.post.create({
        data: { ...data, userEmail: email, status: "DRAFT", slug: `draft-${randomUUID()}` },
      });
      postId = created.id;
    }
    await replaceDraftTags(
      tx,
      postId,
      content.tags.map((tag) => tag.id)
    );
    return tx.post.findUniqueOrThrow({ where: { id: postId }, include: draftInclude });
  });
  return post;
}

export async function getDraft(id: string, email?: string | null): Promise<PostWithTagRelations> {
  requireUser(email);
  const post = await prisma.post.findFirst({
    where: { id, userEmail: email, status: "DRAFT" },
    include: draftInclude,
  });
  if (!post) throw new ServerError("DRAFT_NOT_FOUND");
  return post;
}

export async function deleteDraft(
  id: string,
  input: DeleteDraftRequest,
  email?: string | null
): Promise<void> {
  requireUser(email);
  await prisma.$transaction(async (tx) => {
    const draft = await tx.post.findFirst({ where: { id, userEmail: email, status: "DRAFT" } });
    if (!draft) throw new ServerError("DRAFT_NOT_FOUND");
    await tx.postTag.deleteMany({ where: { postId: id } });
    const result = await tx.post.deleteMany({
      where: {
        id,
        userEmail: email,
        status: "DRAFT",
        ...draftVersionWhere(input.updatedAt),
      },
    });
    if (result.count !== 1) throw new ServerError("DRAFT_CONFLICT");
  });
}

export async function publishDraft(
  id: string,
  body: PublishDraftRequest,
  email?: string | null
): Promise<PostData> {
  requireUser(email);
  const post = await prisma.$transaction(async (tx) => {
    const previous =
      body.slug === undefined
        ? await tx.post.findFirst({
            where: { id, userEmail: email, status: "DRAFT" },
            select: { draftSlug: true },
          })
        : null;
    const slug =
      resolvePostSlug(body.title, body.slug ?? previous?.draftSlug) || `post-${randomUUID()}`;
    const result = await tx.post.updateMany({
      where: { id, userEmail: email, status: "DRAFT", ...draftVersionWhere(body.updatedAt) },
      data: {
        status: "PUBLISHED",
        slug,
        draftSlug: null,
        createdAt: new Date(),
        title: body.title,
        desc: body.desc,
        ...(body.fontFamily !== undefined ? { fontFamily: body.fontFamily } : {}),
        img: Array.isArray(body.img) ? body.img : body.img ? [body.img] : [],
        catSlug: body.catSlug || null,
        isPublished: body.isPublished ?? false,
      },
    });
    if (result.count !== 1) throw new ServerError("DRAFT_CONFLICT");
    await replaceDraftTags(tx, id, body.tags ?? []);
    return tx.post.findUniqueOrThrow({
      where: { id },
      include: { user: true, tags: { include: { tag: true } } },
    });
  });
  return { ...post, tags: post.tags.map((relation) => relation.tag) };
}
