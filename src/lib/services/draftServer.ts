import { Prisma } from "@prisma/client";

export const draftInclude = { tags: { include: { tag: true } } } as const;
export async function replaceDraftTags(
  tx: Prisma.TransactionClient,
  postId: string,
  tagIds: string[]
) {
  await tx.postTag.deleteMany({ where: { postId } });
  for (const tagId of new Set(tagIds)) await tx.postTag.create({ data: { postId, tagId } });
}
export const privateDraftHeaders = { "Cache-Control": "no-store" };

export function draftVersionWhere(updatedAt: string | null): Prisma.PostWhereInput {
  return updatedAt === null
    ? { OR: [{ updatedAt: null }, { updatedAt: { isSet: false } }] }
    : { updatedAt: new Date(updatedAt) };
}
