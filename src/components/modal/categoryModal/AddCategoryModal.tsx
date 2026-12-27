"use client";
import React, { useRef, type ChangeEvent, type FormEvent } from "react";
import { useAddCategoryModal } from "@/hooks/category/useAddCategoryModal";
import Modal from "../Modal";

interface AddCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}

const AddCategoryModal = ({ isOpen, onClose, onSuccess }: AddCategoryModalProps) => {
  const { title, setTitle, isLoading, error, handleSubmit } = useAddCategoryModal({
    onSuccess,
    onClose,
    isOpen,
  });

  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading || submitting.current) return;
    submitting.current = true;
    try {
      await handleSubmit();
    } finally {
      submitting.current = false;
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <form aria-label="카테고리 추가" onSubmit={submit} noValidate>
        <h3>카테고리 추가</h3>

        <input
          type="text"
          name="title"
          aria-label="카테고리 이름"
          placeholder="카테고리 이름"
          value={title}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)}
          style={{ width: "100%", padding: "8px", marginBottom: "0.5rem" }}
          disabled={isLoading}
        />
        {error && (
          <p role="alert" style={{ color: "red", fontSize: "0.875rem" }}>
            {error}
          </p>
        )}

        <button type="submit" disabled={isLoading || title.trim() === ""}>
          {isLoading ? "처리 중" : "추가"}
        </button>
      </form>
    </Modal>
  );
};

export default AddCategoryModal;
