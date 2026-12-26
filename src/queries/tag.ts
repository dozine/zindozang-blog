"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createTag, deleteTag, fetchAvailableTags } from "@/lib/api/tagApi";
import type { TagListResponse } from "@/types/api/tag";
import { postQueryKeys } from "./post";

export const tagQueryKeys = { all: ["tags"] as const };

export function useTagsQuery(enabled = true, initialData?: TagListResponse) {
  return useQuery({
    queryKey: tagQueryKeys.all,
    queryFn: fetchAvailableTags,
    enabled,
    initialData,
  });
}

export function useCreateTag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createTag,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: tagQueryKeys.all });
    },
  });
}

export function useDeleteTag() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteTag,
    onSuccess: async (_result, id) => {
      queryClient.setQueryData<TagListResponse>(tagQueryKeys.all, (tags) =>
        tags?.filter((tag) => tag.id !== id)
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: tagQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: postQueryKeys.all }),
      ]);
    },
  });
}
