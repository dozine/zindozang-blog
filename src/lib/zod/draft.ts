import { z } from "zod";
import { MAX_POST_TAGS } from "@/lib/constants/post";
import { requiredText } from "./common";
import { postRecoverySchema } from "./postRecovery";
import { updatePostSchema, postSlugInputSchema } from "./post";

const draftIdValueSchema = requiredText("유효하지 않은 초안 ID입니다.").refine(
  (id) => id.trim() === id && id !== "undefined" && id !== "null",
  "유효하지 않은 초안 ID입니다."
);

export const draftContentSchema = postRecoverySchema.shape.content;
export const saveDraftSchema = z
  .object({
    id: draftIdValueSchema.optional(),
    updatedAt: z.iso.datetime().nullable().optional(),
    content: draftContentSchema.extend({
      tags: draftContentSchema.shape.tags.max(
        MAX_POST_TAGS,
        `태그는 최대 ${MAX_POST_TAGS}개까지만 추가할 수 있습니다.`
      ),
    }),
  })
  .refine((data) => !data.id || data.updatedAt !== undefined, "초안을 다시 불러와주세요.");
export const publishDraftSchema = updatePostSchema.extend({
  slug: postSlugInputSchema,
  updatedAt: z.iso.datetime().nullable(),
});
export const deleteDraftSchema = z.object({ updatedAt: z.iso.datetime().nullable() });
export const draftResponseSchema = z.object({
  id: z.string(),
  updatedAt: z.iso.datetime().nullable(),
  content: draftContentSchema,
});

export const draftListResponseSchema = z.array(draftResponseSchema);
export const draftIdSchema = z.object({ id: draftIdValueSchema });
