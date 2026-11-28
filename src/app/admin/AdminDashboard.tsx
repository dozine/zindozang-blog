"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import styles from "./admin.module.css";

type PostRow = {
  id: string;
  title: string;
  slug: string;
  status: string | null;
  isPublished: boolean;
  updatedAt: string | null;
  createdAt: string;
  views: number;
  cat: { title: string } | null;
};
type Props = {
  view: "posts" | "taxonomies";
  posts: PostRow[];
  categories: { id: string; title: string; slug: string; count: number }[];
  tags: { id: string; name: string; count: number }[];
  filters: { q: string; status: string; page: number; pages: number; count: number };
};
type Deletion = {
  label: string;
  url: string;
  body?: { updatedAt: string | null };
  warning: string;
};

export default function AdminDashboard({ view, posts, categories, tags, filters }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const locked = useRef(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deletion, setDeletion] = useState<Deletion | null>(null);
  const pending = busy || refreshing;

  async function mutate(url: string, method: string, body?: unknown) {
    if (locked.current) return false;
    locked.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(url, {
        method,
        ...(body === undefined
          ? {}
          : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
      });
      if (!response.ok) {
        const raw = await response.text();
        let detail = raw;
        try {
          detail = JSON.parse(raw).message ?? raw;
        } catch {
          /* plain text API response */
        }
        throw new Error(detail || "요청을 처리하지 못했습니다.");
      }
      setMessage(method === "DELETE" ? "삭제했습니다." : "추가했습니다.");
      setDeletion(null);
      await queryClient.invalidateQueries();
      startTransition(() => router.refresh());
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "다시 시도해주세요.");
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  async function create(event: FormEvent<HTMLFormElement>, kind: "categories" | "tags") {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body =
      kind === "tags"
        ? { name: String(data.get("name")).trim() }
        : { title: String(data.get("title")).trim(), slug: String(data.get("slug")).trim() };
    if (await mutate(`/api/${kind}`, "POST", body)) form.reset();
  }
  function pageHref(page: number) {
    return `/admin/posts?${new URLSearchParams({ q: filters.q, status: filters.status, page: String(page) })}`;
  }

  return (
    <>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>MY BLOG WORKSPACE</p>
          <h1>{view === "posts" ? "포스트 관리" : "카테고리·태그"}</h1>
          <p>
            {view === "posts"
              ? "글을 검색하고 발행 상태와 초안을 관리하세요."
              : "글을 분류할 카테고리와 태그를 관리하세요."}
          </p>
        </div>
        {view === "posts" && (
          <Link href="/write" className={styles.primary}>
            Write
          </Link>
        )}
      </header>
      <div aria-live="polite">{message && <p className={styles.notice}>{message}</p>}</div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {deletion && (
        <section className={styles.confirm} role="region" aria-label="삭제 확인">
          <h2>“{deletion.label}” 삭제</h2>
          <p>{deletion.warning}</p>
          <div className={styles.actions}>
            <button
              disabled={pending}
              onClick={() => mutate(deletion.url, "DELETE", deletion.body)}
            >
              삭제 확인
            </button>
            <button disabled={pending} onClick={() => setDeletion(null)}>
              취소
            </button>
          </div>
        </section>
      )}
      {view === "posts" && (
        <section className={styles.panel} id="posts">
          <div className={styles.sectionHeader}>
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
          <div className={styles.tableWrap}>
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
                        <span className={draft ? styles.draft : styles.badge}>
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
                        <div className={styles.actions}>
                          <Link href={editUrl}>{draft ? "이어쓰기" : "수정"}</Link>
                          <button
                            disabled={pending}
                            onClick={() => {
                              setError("");
                              setDeletion({
                                label: post.title || "제목 없는 글",
                                url: draft
                                  ? `/api/drafts/${encodeURIComponent(post.id)}`
                                  : `/api/posts/${encodeURIComponent(post.slug)}`,
                                ...(draft ? { body: { updatedAt: post.updatedAt } } : {}),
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
                    <td colSpan={6} className={styles.empty}>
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
      )}
      {view === "taxonomies" && (
        <div className={styles.taxonomies}>
          <section className={styles.panel} id="categories">
            <div className={styles.sectionHeader}>
              <h2>카테고리 관리</h2>
              <span>{categories.length}개</span>
            </div>
            <form onSubmit={(event) => create(event, "categories")} className={styles.createForm}>
              <label>
                이름
                <input name="title" required placeholder="예: 개발 기록" />
              </label>
              <label>
                주소
                <input name="slug" required placeholder="예: development" />
              </label>
              <button disabled={pending}>카테고리 추가</button>
            </form>
            <ul className={styles.items}>
              {categories.map((category) => (
                <li key={category.id}>
                  <div>
                    <strong>{category.title}</strong>
                    <small>
                      {category.slug} · 글 {category.count}개
                    </small>
                  </div>
                  <button
                    disabled={pending}
                    aria-label={`${category.title} 카테고리 삭제`}
                    onClick={() =>
                      setDeletion({
                        label: category.title,
                        url: `/api/categories?id=${encodeURIComponent(category.id)}`,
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
            {!categories.length && <p className={styles.empty}>등록된 카테고리가 없습니다.</p>}
          </section>
          <section className={styles.panel} id="tags">
            <div className={styles.sectionHeader}>
              <h2>태그 관리</h2>
              <span>{tags.length}개</span>
            </div>
            <form onSubmit={(event) => create(event, "tags")} className={styles.createForm}>
              <label>
                이름
                <input name="name" required placeholder="예: React" />
              </label>
              <button disabled={pending}>태그 추가</button>
            </form>
            <ul className={styles.items}>
              {tags.map((tag) => (
                <li key={tag.id}>
                  <div>
                    <strong>#{tag.name}</strong>
                    <small>연결된 글 {tag.count}개</small>
                  </div>
                  <button
                    disabled={pending}
                    aria-label={`${tag.name} 태그 삭제`}
                    onClick={() =>
                      setDeletion({
                        label: tag.name,
                        url: `/api/tags/${encodeURIComponent(tag.id)}`,
                        warning: "태그와 글의 연결이 해제됩니다. 글은 유지됩니다.",
                      })
                    }
                  >
                    삭제
                  </button>
                </li>
              ))}
            </ul>
            {!tags.length && <p className={styles.empty}>등록된 태그가 없습니다.</p>}
          </section>
        </div>
      )}
    </>
  );
}
