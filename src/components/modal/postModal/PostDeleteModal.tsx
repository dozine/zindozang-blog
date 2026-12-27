"use client";
import React, { useEffect, useRef, useState } from "react";
import Modal from "../Modal";
import { useDeletePost } from "@/queries/post";
import { postSlugSchema } from "@/lib/zod/post";
import { getErrorMessage } from "@/lib/utils/error";

interface PostDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  slug: string;
  onSuccess: () => void;
}

const PostDeleteModal = ({ isOpen, onClose, slug, onSuccess }: PostDeleteModalProps) => {
  const [validationError, setValidationError] = useState<string | null>(null);
  const {
    mutateAsync: deletePost,
    isPending: isLoading,
    isError,
    error: mutationError,
    reset,
  } = useDeletePost();
  const submitting = useRef(false);
  const error =
    validationError ||
    (isError ? getErrorMessage(mutationError, "삭제 중 오류가 발생했습니다.") : null);

  useEffect(() => {
    if (!isOpen) {
      setValidationError(null);
      reset();
    }
  }, [isOpen, reset]);

  async function handleDeleteConfirm() {
    if (isLoading || submitting.current) return;
    const parsed = postSlugSchema.safeParse({ slug });
    if (!parsed.success) {
      setValidationError("삭제할 게시글 주소가 없습니다.");
      return;
    }
    setValidationError(null);
    submitting.current = true;
    try {
      try {
        await deletePost(parsed.data.slug);
      } catch {
        return;
      }
      alert("삭제되었습니다.");
      onSuccess();
      onClose();
    } finally {
      submitting.current = false;
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <h3>정말 이 포스트를 삭제하시겠습니까?</h3>
      <p>이 작업은 되돌릴 수 없습니다.</p>
      {error && (
        <p role="alert" style={{ color: "red", marginTop: "10px" }}>
          오류: {error}
        </p>
      )}

      <div
        style={{
          marginTop: "1.5rem",
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <button
          type="button"
          onClick={handleDeleteConfirm}
          disabled={isLoading}
          style={{
            backgroundColor: "#f44336",
            color: "white",
            border: "none",
            padding: "8px 16px",
            borderRadius: "4px",
            cursor: isLoading ? "not-allowed" : "pointer",
          }}
        >
          {isLoading ? "삭제 중..." : "삭제"}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={isLoading}
          style={{
            backgroundColor: "#e0e0e0",
            border: "none",
            padding: "8px 16px",
            borderRadius: "4px",
            cursor: isLoading ? "not-allowed" : "pointer",
          }}
        >
          취소
        </button>
      </div>
    </Modal>
  );
};

export default PostDeleteModal;
