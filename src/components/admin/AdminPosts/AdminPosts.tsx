"use client";
import Link from "next/link";
import styles from "./AdminPosts.module.css";
import sharedStyles from "../adminCommon.module.css";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { postSlugSchema } from "@/lib/zod/post";
import { draftIdSchema, deleteDraftSchema } from "@/lib/zod/draft";
import { getErrorMessage } from "@/lib/utils/error";
import AdminMutationFeedback from "../AdminMutationFeedback/AdminMutationFeedback";
import { useDeletePost } from "@/queries/post";
import type { AdminPostRow, AdminPostFilters, AdminDeletion } from "@/types/admin";
import { useDeleteDraft } from "@/queries/draft";

interface AdminPostsProps {
  posts: AdminPostRow[];
  filters: AdminPostFilters;
}

export default function AdminPosts({ posts, filters }: AdminPostsProps) {
  const deletePost = useDeletePost();
  const deleteDraft = useDeleteDraft();
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [deletion, setDeletion] = useState<AdminDeletion | null>(null);
  const [localError, setLocalError] = useState("");
  const [message, setMessage] = useState("");
  const deleting = useRef(false);
  const pending = deletePost.isPending || deleteDraft.isPending || refreshing;
  const error = deletePost.error || deleteDraft.error;

  async function removePost(post: AdminPostRow) {
    if (post.status === "DRAFT") {
      const id = draftIdSchema.safeParse({ id: post.id });
      const body = deleteDraftSchema.safeParse({ updatedAt: post.updatedAt });
      if (!id.success || !body.success) {
        const message = "삭제할 초안 정보를 다시 불러와주세요.";
        setLocalError(message);
        throw new Error(message);
      }
      await deleteDraft.mutateAsync({ ...id.data, ...body.data });
    } else {
      const parsed = postSlugSchema.safeParse({ slug: post.slug });
      if (!parsed.success) {
        const message = "삭제할 게시글 주소가 없습니다.";
        setLocalError(message);
        throw new Error(message);
      }
      await deletePost.mutateAsync(parsed.data.slug);
    }
  }

  async function confirmDelete() {
    if (!deletion || pending || deleting.current) return;
    deleting.current = true;
    setLocalError("");
    try {
      await deletion.onConfirm();
      setDeletion(null);
      setMessage("삭제했습니다.");
      startTransition(() => router.refresh());
    } catch {
      // 실패 메시지는 해당 mutation의 error로 표시한다.
    } finally {
      deleting.current = false;
    }
  }
  function pageHref(page: number) {
    return `/admin/posts?${new URLSearchParams({ q: filters.q, status: filters.status, page: String(page) })}`;
  }
  return (
    <>
      <header className={sharedStyles.header}>
        <div>
          <p className={sharedStyles.eyebrow}>MY BLOG WORKSPACE</p>
          <h1>포스트 관리</h1>
          <p>글을 검색하고 발행 상태와 초안을 관리하세요.</p>
        </div>
        <Link href="/write" className={sharedStyles.primary}>
          Write
        </Link>
      </header>
      <AdminMutationFeedback
        message={message}
        error={localError || (error ? getErrorMessage(error, "삭제 중 오류가 발생했습니다.") : "")}
        deletion={deletion}
        pending={pending}
        onConfirm={confirmDelete}
        onCancel={() => setDeletion(null)}
      />
      <section className={sharedStyles.panel} id="posts">
        <div className={sharedStyles.sectionHeader}>
          <h2>포스트 관리</h2>
          <span>검색 결과 {filters.count}개</span>
        </div>
        <form
          action="/admin/posts"
          className={styles.filters}
          key={`${filters.q}-${filters.status}`}
        >
          <input
            type="search"
            name="q"
            aria-label="글 제목 검색"
            placeholder="글 제목 검색"
            defaultValue={filters.q}
            maxLength={200}
          />
          <select name="status" aria-label="글 상태" defaultValue={filters.status}>
            <option value="all">전체 상태</option>
            <option value="published">공개</option>
            <option value="private">비공개</option>
            <option value="draft">임시저장</option>
          </select>
          <button type="submit">검색</button>
        </form>
        <div className={sharedStyles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>제목</th>
                <th>상태</th>
                <th>카테고리</th>
                <th>조회수</th>
                <th>작성일</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {posts.map((post) => {
                const draft = post.status === "DRAFT";
                const editUrl = draft
                  ? `/write?draft=${encodeURIComponent(post.id)}`
                  : `/write?edit=true&slug=${encodeURIComponent(post.slug)}`;
                return (
                  <tr key={post.id}>
                    <td>
                      <Link href={editUrl} className={styles.postTitle}>
                        {post.title || "제목 없는 글"}
                      </Link>
                    </td>
                    <td>
                      <span className={draft ? sharedStyles.draft : sharedStyles.badge}>
                        {draft ? "임시저장" : post.isPublished ? "공개" : "비공개"}
                      </span>
                    </td>
                    <td>{post.cat?.title ?? "미분류"}</td>
                    <td>{post.views.toLocaleString("ko-KR")}</td>
                    <td>
                      {new Date(post.createdAt).toLocaleDateString("ko-KR", {
                        timeZone: "Asia/Seoul",
                      })}
                    </td>
                    <td>
                      <div className={sharedStyles.actions}>
                        <Link href={editUrl}>{draft ? "이어쓰기" : "수정"}</Link>
                        <button
                          disabled={pending || (!draft && !post.slug.trim())}
                          onClick={() => {
                            deletePost.reset();
                            deleteDraft.reset();
                            setMessage("");
                            setLocalError("");
                            setDeletion({
                              label: post.title || "제목 없는 글",
                              onConfirm: () => removePost(post),
                              warning:
                                "글과 연결된 태그 정보가 삭제됩니다. 삭제한 글은 복구할 수 없습니다.",
                            });
                          }}
                        >
                          삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {posts.length === 0 && (
                <tr>
                  <td colSpan={6} className={sharedStyles.empty}>
                    조건에 맞는 글이 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <nav aria-label="글 목록 페이지" className={styles.pagination}>
          {filters.page > 1 && <Link href={pageHref(filters.page - 1)}>이전</Link>}
          <span>
            {filters.page} / {filters.pages}
          </span>
          {filters.page < filters.pages && <Link href={pageHref(filters.page + 1)}>다음</Link>}
        </nav>
      </section>
    </>
  );
}
