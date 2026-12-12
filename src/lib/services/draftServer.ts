import { Prisma } from "@prisma/client";
import { API_ERRORS, errorResponse } from "@/lib/api/errors";

export class DraftError extends Error {
  constructor(public code: "DRAFT_CONFLICT" | "DRAFT_NOT_FOUND") {
    super(API_ERRORS[code].message);
    this.name = "DraftError";
  }
}
export function draftError(error: unknown) {
  if (error instanceof DraftError) return errorResponse(error.code);
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return errorResponse("POST_ALREADY_EXISTS");
    if (error.code === "P2034") return errorResponse("DRAFT_CONFLICT");
  }
  console.error("Draft error:", error);
  return errorResponse("INTERNAL_SERVER_ERROR");
}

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
