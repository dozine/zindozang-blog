"use client";
import React, { useRef, type FormEvent } from "react";
import Modal from "../Modal";
import type { CategoryData } from "@/types/category";
import { useDeleteCategoryModal } from "@/hooks/category/useDeleteCategoryModal";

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
  const { selectedCategoryId, isLoading, error, handleCategorySelectChange, handleDeleteSubmit } =
    useDeleteCategoryModal({ onSuccess, onClose, isOpen });

  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading || submitting.current) return;
    submitting.current = true;
    try {
      await handleDeleteSubmit();
    } finally {
      submitting.current = false;
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <form aria-label="카테고리 삭제" onSubmit={submit} noValidate>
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
