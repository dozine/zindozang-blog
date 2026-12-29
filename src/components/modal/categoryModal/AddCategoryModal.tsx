"use client";
import React, { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useAddCategory } from "@/queries/category";
import { categoryTitleSchema } from "@/lib/zod/category";
import { getErrorMessage } from "@/lib/utils/error";
import Modal from "../Modal";

interface AddCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}

const AddCategoryModal = ({ isOpen, onClose, onSuccess }: AddCategoryModalProps) => {
  const [title, setTitle] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const {
    mutateAsync: addCategory,
    isPending: isLoading,
    isError,
    error: mutationError,
    reset,
  } = useAddCategory();
  const submitting = useRef(false);
  const error =
    localError ||
    (isError ? getErrorMessage(mutationError, "카테고리 추가 중 오류가 발생했습니다.") : null);

  useEffect(() => {
    if (!isOpen) {
      setTitle("");
      setLocalError(null);
      reset();
    }
  }, [isOpen, reset]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading || submitting.current) return;
    const parsed = categoryTitleSchema.safeParse(title);
    if (!parsed.success) {
      setLocalError(parsed.error.issues[0].message);
      return;
    }
    setLocalError(null);
    submitting.current = true;
    try {
      try {
        await addCategory(parsed.data);
      } catch {
        return;
      }
      try {
        await onSuccess();
        setTitle("");
        onClose();
      } catch (error) {
        setLocalError(getErrorMessage(error, "카테고리 추가 후 화면을 갱신할 수 없습니다."));
      }
    } finally {
      submitting.current = false;
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <form aria-label="카테고리 추가" onSubmit={handleSubmit} noValidate>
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
