"use client";
import React, { useRef, type FormEvent } from "react";
import Modal from "../Modal";
import type { TagWithPostCount } from "@/types/tag";
import { useDeleteTagModal } from "@/hooks/tag/useDeleteTagModal";

interface DeleteTagModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessDelete: (deletedTagId: string) => void;
  tags: TagWithPostCount[];
}

const DeleteTagModal = ({ isOpen, onClose, onSuccessDelete, tags }: DeleteTagModalProps) => {
  const {
    selectedTagId,
    isLoading,
    error,

    handleTagSelectChange,
    handleDeleteSubmit,
  } = useDeleteTagModal(isOpen, onClose);

  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading || submitting.current) return;
    submitting.current = true;
    try {
      await handleDeleteSubmit(onSuccessDelete);
    } finally {
      submitting.current = false;
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <form aria-label="태그 삭제" onSubmit={submit} noValidate>
        <h3>🗑️ 삭제할 태그를 선택해주세요</h3>
        <select
          name="id"
          aria-label="삭제할 태그"
          value={selectedTagId}
          onChange={handleTagSelectChange}
          style={{
            width: "100%",
            marginTop: "1rem",
            padding: "8px",
            marginBottom: "1rem",
          }}
          disabled={isLoading}
        >
          <option value="">선택해주세요</option>
          {tags?.map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name} ({tag._count?.posts ?? 0})
            </option>
          ))}
        </select>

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
            disabled={!selectedTagId || isLoading}
            style={{
              cursor: !selectedTagId || isLoading ? "not-allowed" : "pointer",
              padding: "8px 16px",
              background: "#e53e3e",
              color: "white",
              border: "none",
              borderRadius: "4px",
            }}
          >
            {isLoading ? "처리중..." : "삭제"}
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "8px 16px",
              background: "#ccc",
              border: "none",
              borderRadius: "4px",
            }}
          >
            취소
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default DeleteTagModal;
