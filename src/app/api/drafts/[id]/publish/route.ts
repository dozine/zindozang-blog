import { draftError } from "@/lib/api/draftError";
import { ServerError } from "@/lib/api/serverError";
import { errorResponse } from "@/lib/api/errors";
import { resolvePostSlug } from "@/lib/utils/slug";
import type { DraftIdRequest } from "@/types/api/draft";
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { getAuthSession } from "@/lib/services/authService";
import { parseApiRequest } from "@/lib/zod/request";
import { publishDraftSchema, draftIdSchema } from "@/lib/zod/draft";
import { draftVersionWhere, replaceDraftTags } from "@/lib/services/draftServer";
import { toPostResponse } from "@/lib/serializers/responses";

export async function POST(req: NextRequest, { params }: { params: Promise<DraftIdRequest> }) {
  try {
    const email = (await getAuthSession())?.user?.email;
    if (!email) return errorResponse("UNAUTHORIZED");
    const parsed = await parseApiRequest(req, publishDraftSchema);
    if (!parsed.success) return parsed.response;
    const path = draftIdSchema.safeParse(await params);
    if (!path.success) {
      return errorResponse("INVALID_REQUEST", { message: "유효하지 않은 초안 ID입니다." });
    }
    const { id } = path.data;
    const body = parsed.data;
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
    return NextResponse.json(
      toPostResponse({ ...post, tags: post.tags.map((relation) => relation.tag) })
    );
  } catch (error) {
    return draftError(error);
  }
}
