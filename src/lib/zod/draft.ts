import { z } from "zod";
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
    content: draftContentSchema,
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
export const deleteDraftResponseSchema = z.object({ success: z.literal(true) });
