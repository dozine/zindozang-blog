"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addCategory, deleteCategory, fetchCategories } from "@/lib/api/categoryApi";
import type { CategoryData } from "@/types/category";
import { postQueryKeys } from "./post";

export const categoryQueryKeys = { all: ["categories"] as const };

export function useCategoriesQuery(enabled = true, initialData?: CategoryData[]) {
  return useQuery({
    queryKey: categoryQueryKeys.all,
    queryFn: fetchCategories,
    enabled,
    initialData,
  });
}

export function useAddCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addCategory,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: categoryQueryKeys.all }),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCategory,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: categoryQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: postQueryKeys.all }),
      ]);
    },
  });
}
