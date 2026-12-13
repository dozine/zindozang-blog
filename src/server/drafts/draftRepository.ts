import prisma from "@/lib/db/prisma";
import type { Post, Prisma } from "@prisma/client";

const draftInclude = { tags: { include: { tag: true } } } as const;
export async function replaceDraftTags(
  tx: Prisma.TransactionClient,
  postId: string,
  tagIds: string[]
) {
  await tx.postTag.deleteMany({ where: { postId } });
  for (const tagId of new Set(tagIds)) await tx.postTag.create({ data: { postId, tagId } });
}

function draftVersionWhere(updatedAt: string | null): Prisma.PostWhereInput {
  return updatedAt === null
    ? { OR: [{ updatedAt: null }, { updatedAt: { isSet: false } }] }
    : { updatedAt: new Date(updatedAt) };
}

export function findDraftsByAuthor(email: string) {
  return prisma.post.findMany({
    where: { userEmail: email, status: "DRAFT" },
    orderBy: { updatedAt: "desc" },
    include: draftInclude,
  });
}

export function findDraftById(id: string, email: string) {
  return prisma.post.findFirst({
    where: { id, userEmail: email, status: "DRAFT" },
    include: draftInclude,
  });
}

export function findDraftForDeletion(tx: Prisma.TransactionClient, id: string, email: string) {
  return tx.post.findFirst({ where: { id, userEmail: email, status: "DRAFT" } });
}

export function findDraftSlug(tx: Prisma.TransactionClient, id: string, email: string) {
  return tx.post.findFirst({
    where: { id, userEmail: email, status: "DRAFT" },
    select: { draftSlug: true },
  });
}

export type DraftSaveData = Pick<
  Post,
  "title" | "draftSlug" | "desc" | "fontFamily" | "img" | "catSlug" | "isPublished"
>;

export function insertDraft(
  tx: Prisma.TransactionClient,
  email: string,
  slug: string,
  data: DraftSaveData
) {
  return tx.post.create({ data: { ...data, userEmail: email, status: "DRAFT", slug } });
}

export function updateDraftVersion(
  tx: Prisma.TransactionClient,
  id: string,
  email: string,
  updatedAt: string | null,
  data: DraftSaveData
) {
  return tx.post.updateMany({
    where: { id, userEmail: email, status: "DRAFT", ...draftVersionWhere(updatedAt) },
    data,
  });
}

export function findSavedDraft(tx: Prisma.TransactionClient, id: string) {
  return tx.post.findUniqueOrThrow({ where: { id }, include: draftInclude });
}

export function deleteDraftTags(tx: Prisma.TransactionClient, id: string) {
  return tx.postTag.deleteMany({ where: { postId: id } });
}

export function removeDraftVersion(
  tx: Prisma.TransactionClient,
  id: string,
  email: string,
  updatedAt: string | null
) {
  return tx.post.deleteMany({
    where: { id, userEmail: email, status: "DRAFT", ...draftVersionWhere(updatedAt) },
  });
}

export type DraftPublishData = Pick<
  Post,
  "slug" | "createdAt" | "title" | "desc" | "img" | "catSlug" | "isPublished"
> &
  Partial<Pick<Post, "fontFamily">>;

export function publishDraftVersion(
  tx: Prisma.TransactionClient,
  id: string,
  email: string,
  updatedAt: string | null,
  data: DraftPublishData
) {
  return tx.post.updateMany({
    where: { id, userEmail: email, status: "DRAFT", ...draftVersionWhere(updatedAt) },
    data: { ...data, status: "PUBLISHED", draftSlug: null },
  });
}

export function findPublishedDraft(tx: Prisma.TransactionClient, id: string) {
  return tx.post.findUniqueOrThrow({
    where: { id },
    include: { user: true, tags: { include: { tag: true } } },
  });
}
