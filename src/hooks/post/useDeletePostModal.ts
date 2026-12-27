"use client";

import { postSlugSchema } from "@/lib/zod/post";
import { getErrorMessage } from "@/lib/utils/error";
import { useDeletePost } from "@/queries/post";
import { useCallback, useEffect, useState } from "react";

interface UsePostDeleteModalProps {
  slug: string;
  isOpen: boolean;
  onSuccess: () => void;
  onClose: () => void;
}

export function usePostDeleteModal({ slug, isOpen, onSuccess, onClose }: UsePostDeleteModalProps) {
  const [validationError, setValidationError] = useState<string | null>(null);
  const { mutateAsync: deletePost, isPending, isError, error, reset } = useDeletePost();

  useEffect(() => {
    if (!isOpen) {
      reset();
      setValidationError(null);
    }
  }, [isOpen, reset]);

  const handleDeleteConfirm = useCallback(async () => {
    const parsed = postSlugSchema.safeParse({ slug });
    if (!parsed.success) {
      setValidationError("삭제할 게시글 주소가 없습니다.");
      return;
    }
    setValidationError(null);
    try {
      await deletePost(parsed.data.slug);
    } catch {
      return;
    }
    alert("삭제되었습니다.");
    onSuccess();
    onClose();
  }, [deletePost, slug, onSuccess, onClose]);

  return {
    isLoading: isPending,
    error:
      validationError || (isError ? getErrorMessage(error, "삭제 중 오류가 발생했습니다.") : null),
    handleDeleteConfirm,
  };
}
