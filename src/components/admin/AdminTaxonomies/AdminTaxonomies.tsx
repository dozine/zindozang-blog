"use client";
import styles from "./AdminTaxonomies.module.css";
import sharedStyles from "../adminCommon.module.css";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { categoryTitleSchema, deleteCategorySchema } from "@/lib/zod/category";
import { createTagSchema, tagByIdSchema } from "@/lib/zod/tag";
import { getErrorMessage } from "@/lib/utils/error";
import AdminMutationFeedback from "../AdminMutationFeedback/AdminMutationFeedback";
import type { AdminCategoryRow, AdminTagRow, AdminDeletion } from "@/types/admin";
import { useAddCategory, useDeleteCategory } from "@/queries/category";
import { useCreateTag, useDeleteTag } from "@/queries/tag";

interface AdminTaxonomiesProps {
  categories: AdminCategoryRow[];
  tags: AdminTagRow[];
}

export default function AdminTaxonomies({ categories, tags }: AdminTaxonomiesProps) {
  const addCategory = useAddCategory();
  const deleteCategory = useDeleteCategory();
  const createTag = useCreateTag();
  const deleteTag = useDeleteTag();
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [deletion, setDeletion] = useState<AdminDeletion | null>(null);
  const [message, setMessage] = useState("");
  const [localError, setLocalError] = useState("");
  const submitting = useRef(false);
  const pending =
    addCategory.isPending ||
    deleteCategory.isPending ||
    createTag.isPending ||
    deleteTag.isPending ||
    refreshing;
  const mutationError =
    addCategory.error || deleteCategory.error || createTag.error || deleteTag.error;
  const error =
    localError ||
    (mutationError ? getErrorMessage(mutationError, "요청을 처리하지 못했습니다.") : "");

  function resetFeedback() {
    addCategory.reset();
    deleteCategory.reset();
    createTag.reset();
    deleteTag.reset();
    setMessage("");
    setLocalError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>, kind: "categories" | "tags") {
    event.preventDefault();
    if (pending || submitting.current) return;
    submitting.current = true;
    const form = event.currentTarget;
    const data = new FormData(form);
    resetFeedback();
    try {
      if (kind === "categories") {
        const parsed = categoryTitleSchema.safeParse(data.get("title"));
        if (!parsed.success) {
          setLocalError(parsed.error.issues[0].message);
          return;
        }
        await addCategory.mutateAsync(parsed.data);
      } else {
        const parsed = createTagSchema.safeParse({ name: data.get("name") });
        if (!parsed.success) {
          setLocalError(parsed.error.issues[0].message);
          return;
        }
        const result = await createTag.mutateAsync(parsed.data.name);
        if (result.status === "existing") {
          setLocalError("이미 존재하는 태그입니다.");
          return;
        }
      }
      form.reset();
      setDeletion(null);
      setMessage("추가했습니다.");
      startTransition(() => router.refresh());
    } catch {
      // 실패 시 mutation의 오류를 표시하고 입력을 유지한다.
    } finally {
      submitting.current = false;
    }
  }

  async function removeCategory(id: string) {
    const parsed = deleteCategorySchema.safeParse({ id });
    if (!parsed.success) {
      const message = parsed.error.issues[0].message;
      setLocalError(message);
      throw new Error(message);
    }
    await deleteCategory.mutateAsync(parsed.data.id);
  }

  async function removeTag(id: string) {
    const parsed = tagByIdSchema.safeParse({ id });
    if (!parsed.success) {
      const message = parsed.error.issues[0].message;
      setLocalError(message);
      throw new Error(message);
    }
    await deleteTag.mutateAsync(parsed.data.id);
  }

  async function confirmDelete() {
    if (!deletion || pending || submitting.current) return;
    submitting.current = true;
    setLocalError("");
    try {
      await deletion.onConfirm();
      setDeletion(null);
      setMessage("삭제했습니다.");
      startTransition(() => router.refresh());
    } catch {
      // 실패 메시지는 해당 mutation의 error로 표시한다.
    } finally {
      submitting.current = false;
    }
  }

  return (
    <>
      <header className={sharedStyles.header}>
        <div>
          <p className={sharedStyles.eyebrow}>MY BLOG WORKSPACE</p>
          <h1>카테고리·태그</h1>
          <p>글을 분류할 카테고리와 태그를 관리하세요.</p>
        </div>
      </header>
      <AdminMutationFeedback
        message={message}
        error={error}
        deletion={deletion}
        pending={pending}
        onConfirm={confirmDelete}
        onCancel={() => setDeletion(null)}
      />
      <div className={sharedStyles.taxonomies}>
        <section className={sharedStyles.panel} id="categories">
          <div className={sharedStyles.sectionHeader}>
            <h2>카테고리 관리</h2>
            <span>{categories.length}개</span>
          </div>
          <form
            aria-label="카테고리 추가"
            onSubmit={(event) => handleSubmit(event, "categories")}
            className={styles.createForm}
            noValidate
          >
            <label>
              이름
              <input name="title" required placeholder="예: Development" />
            </label>
            <p className={sharedStyles.hint}>
              영문·숫자·공백·하이픈을 사용하세요. 주소는 이름에서 자동 생성됩니다.
            </p>
            <button type="submit" disabled={pending}>
              카테고리 추가
            </button>
          </form>
          <ul className={sharedStyles.items}>
            {categories.map((category) => (
              <li key={category.id}>
                <div>
                  <strong>{category.title}</strong>
                  <small>
                    {category.slug} · 글 {category.count}개
                  </small>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  aria-label={`${category.title} 카테고리 삭제`}
                  onClick={() =>
                    setDeletion({
                      label: category.title,
                      onConfirm: () => removeCategory(category.id),
                      warning:
                        "카테고리를 삭제하면 연결된 글은 미분류로 이동합니다. 글은 유지됩니다.",
                    })
                  }
                >
                  삭제
                </button>
              </li>
            ))}
          </ul>
          {!categories.length && <p className={sharedStyles.empty}>등록된 카테고리가 없습니다.</p>}
        </section>
        <section className={sharedStyles.panel} id="tags">
          <div className={sharedStyles.sectionHeader}>
            <h2>태그 관리</h2>
            <span>{tags.length}개</span>
          </div>
          <form
            aria-label="태그 추가"
            onSubmit={(event) => handleSubmit(event, "tags")}
            className={styles.createForm}
            noValidate
          >
            <label>
              이름
              <input name="name" required placeholder="예: React" />
            </label>
            <button type="submit" disabled={pending}>
              태그 추가
            </button>
          </form>
          <ul className={sharedStyles.items}>
            {tags.map((tag) => (
              <li key={tag.id}>
                <div>
                  <strong>#{tag.name}</strong>
                  <small>연결된 글 {tag.count}개</small>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  aria-label={`${tag.name} 태그 삭제`}
                  onClick={() =>
                    setDeletion({
                      label: tag.name,
                      onConfirm: () => removeTag(tag.id),
                      warning: "태그와 글의 연결이 해제됩니다. 글은 유지됩니다.",
                    })
                  }
                >
                  삭제
                </button>
              </li>
            ))}
          </ul>
          {!tags.length && <p className={sharedStyles.empty}>등록된 태그가 없습니다.</p>}
        </section>
      </div>
    </>
  );
}
