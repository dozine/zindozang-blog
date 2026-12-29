"use client";
import React, { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Modal from "../Modal";
import type { CategoryData } from "@/types/category";
import { useDeleteCategory } from "@/queries/category";
import { deleteCategorySchema } from "@/lib/zod/category";
import { getErrorMessage } from "@/lib/utils/error";

interface DeleteCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void>;
  categories: CategoryData[];
}

const DeleteCategoryModal = ({
  isOpen,
  onClose,
  onSuccess,
  categories,
}: DeleteCategoryModalProps) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const {
    mutateAsync: deleteCategory,
    isPending: isLoading,
    isError,
    error: mutationError,
    reset,
  } = useDeleteCategory();
  const submitting = useRef(false);
  const error =
    localError || (isError ? getErrorMessage(mutationError, "삭제 중 오류가 발생했습니다.") : null);

  useEffect(() => {
    if (!isOpen) {
      setSelectedCategoryId("");
      setLocalError(null);
      reset();
    }
  }, [isOpen, reset]);

  function handleCategorySelectChange(event: ChangeEvent<HTMLSelectElement>) {
    setSelectedCategoryId(event.target.value);
    setLocalError(null);
    reset();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading || submitting.current) return;
    const parsed = deleteCategorySchema.safeParse({ id: selectedCategoryId });
    if (!parsed.success) {
      setLocalError("삭제할 카테고리를 선택해주세요.");
      return;
    }
    setLocalError(null);
    submitting.current = true;
    try {
      try {
        await deleteCategory(parsed.data.id);
      } catch {
        return;
      }
      try {
        await onSuccess();
        setSelectedCategoryId("");
        onClose();
      } catch (error) {
        setLocalError(getErrorMessage(error, "삭제 후 화면을 갱신할 수 없습니다."));
      }
    } finally {
      submitting.current = false;
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <form aria-label="카테고리 삭제" onSubmit={handleSubmit} noValidate>
        <h3>삭제할 카테고리를 선택해주세요</h3>
        <select
          name="id"
          aria-label="삭제할 카테고리"
          value={selectedCategoryId}
          onChange={handleCategorySelectChange}
          style={{
            width: "100%",
            marginTop: "1rem",
            padding: "8px",
            marginBottom: "1rem",
          }}
          disabled={isLoading}
        >
          <option value="">선택해주세요</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.title}
            </option>
          ))}
        </select>

        <p>카테고리를 삭제해도 글은 삭제되지 않으며 전체 목록에서 볼 수 있습니다.</p>

        {error && (
          <p
            role="alert"
            style={{
              color: "red",
              margin: "0.5rem 0 1rem",
              fontSize: "0.875rem",
            }}
          >
            {error}
          </p>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <button
            type="submit"
            disabled={!selectedCategoryId || isLoading}
            style={{
              cursor: !selectedCategoryId || isLoading ? "not-allowed" : "pointer",
            }}
          >
            {isLoading ? "처리중..." : "삭제"}
          </button>
          <button type="button" onClick={onClose}>
            취소
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default DeleteCategoryModal;
