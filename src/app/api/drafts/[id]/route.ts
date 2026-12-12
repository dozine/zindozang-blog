import { draftError } from "@/lib/api/draftError";
import { ServerError } from "@/lib/api/serverError";
import { errorResponse } from "@/lib/api/errors";
import { toDraftResponse } from "@/lib/serializers/responses";
import type { DraftIdRequest } from "@/types/api/draft";
import { parseApiRequest } from "@/lib/zod/request";
import { deleteDraftSchema, draftIdSchema } from "@/lib/zod/draft";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { getAuthSession } from "@/lib/services/authService";
import { draftVersionWhere, draftInclude, privateDraftHeaders } from "@/lib/services/draftServer";

export async function GET(_req: NextRequest, { params }: { params: Promise<DraftIdRequest> }) {
  try {
    const email = (await getAuthSession())?.user?.email;
    if (!email) return errorResponse("UNAUTHORIZED");
    const path = draftIdSchema.safeParse(await params);
    if (!path.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 초안 ID입니다." });
    }
    const { id } = path.data;
    const post = await prisma.post.findFirst({
      where: { id, userEmail: email, status: "DRAFT" },
      include: draftInclude,
    });
    if (!post) return errorResponse("DRAFT_NOT_FOUND");
    return NextResponse.json(toDraftResponse(post), { headers: privateDraftHeaders });
  } catch (error) {
    return draftError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<DraftIdRequest> }) {
  try {
    const email = (await getAuthSession())?.user?.email;
    if (!email) return errorResponse("UNAUTHORIZED");
    const parsed = await parseApiRequest(req, deleteDraftSchema);
    if (!parsed.success) return parsed.response;
    const path = draftIdSchema.safeParse(await params);
    if (!path.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 초안 ID입니다." });
    }
    const { id } = path.data;
    await prisma.$transaction(async (tx) => {
      const draft = await tx.post.findFirst({ where: { id, userEmail: email, status: "DRAFT" } });
      if (!draft) throw new ServerError("DRAFT_NOT_FOUND");
      await tx.postTag.deleteMany({ where: { postId: id } });
      const result = await tx.post.deleteMany({
        where: {
          id,
          userEmail: email,
          status: "DRAFT",
          ...draftVersionWhere(parsed.data.updatedAt),
        },
      });
      if (result.count !== 1) throw new ServerError("DRAFT_CONFLICT");
    });
    return NextResponse.json({ success: true }, { headers: privateDraftHeaders });
  } catch (error) {
    return draftError(error);
  }
}
