import { errorResponse } from "@/server/errors/errorResponse";
import { serverErrorResponse } from "@/server/errors/serverErrorResponse";
import { requireAdmin } from "@/server/auth";
import { getAuthSession } from "@/lib/services/authService";
import { listTags, createTag, DuplicateTagError } from "@/server/tags/tagService";
import { toTagResponse, toTagWithPostCountResponse } from "@/lib/serializers/responses";
import { createTagSchema } from "@/lib/zod/tag";
import { parseApiRequest } from "@/lib/zod/request";
import { NextRequest, NextResponse } from "next/server";

export async function GET(_req: NextRequest) {
  try {
    const tags = await listTags();
    return NextResponse.json(tags.map(toTagWithPostCountResponse), { status: 200 });
  } catch (error) {
    return serverErrorResponse(error, { context: "태그 조회 중 오류 발생:" });
  }
}

export async function POST(req: NextRequest) {
  try {
    const email = (await getAuthSession())?.user?.email;
    requireAdmin(email);

    const validation = await parseApiRequest(req, createTagSchema);
    if (validation.success === false) return validation.response;
    const newTag = await createTag(validation.data, email);

    return NextResponse.json(toTagResponse(newTag), { status: 201 });
  } catch (error) {
    if (error instanceof DuplicateTagError) {
      return errorResponse("TAG_ALREADY_EXISTS", {
        data: { existingTag: toTagResponse(error.existingTag) },
      });
    }
    return serverErrorResponse(error, {
      context: "태그 생성 중 오류 발생:",
      prismaErrors: { P2002: "TAG_ALREADY_EXISTS" },
    });
  }
}
