import { listTags, getTag } from "@/server/tags/tagService";
import { toTagWithPostCountResponse } from "@/lib/serializers/responses";
import type { TagWithPostCount, TagWithPosts } from "@/types/tag";

export async function getAllTags(): Promise<TagWithPostCount[]> {
  try {
    const tags = await listTags();

    return Array.from(new Map(tags.map((tag) => [tag.name, tag])).values()).map(
      toTagWithPostCountResponse
    );
  } catch (error) {
    console.error("태그 데이터 가져오기 실패:", error);
    return [];
  }
}

export async function getTagById(id: string): Promise<TagWithPosts | null> {
  if (!id || id === "undefined") {
    console.error("유효하지 않은 태그 ID입니다.");
    return null;
  }

  try {
    return await getTag(id);
  } catch (error) {
    console.error("태그 조회 중 오류 발생:", error);
    return null;
  }
}
