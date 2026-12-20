import Link from "next/link";
import styles from "./AdminOverview.module.css";
import sharedStyles from "../adminCommon.module.css";
import type { AdminRecentPost } from "@/types/admin";

interface AdminOverviewProps {
  published: number;
  privateCount: number;
  drafts: number;
  todayVisitors: number;
  totalVisitors: number;
  recent: AdminRecentPost[];
}

export default function AdminOverview({
  published,
  privateCount,
  drafts,
  todayVisitors,
  totalVisitors,
  recent,
}: AdminOverviewProps) {
  return (
    <>
      <header className={sharedStyles.header}>
        <div>
          <p className={sharedStyles.eyebrow}>MY BLOG WORKSPACE</p>
          <h1>대시보드</h1>
          <p>블로그 현황과 최근 작업한 글을 확인하세요.</p>
        </div>
        <Link href="/write" className={sharedStyles.primary}>
          Write
        </Link>
      </header>
      <div className={sharedStyles.stats}>
        {[
          ["오늘 방문자", todayVisitors],
          ["누적 방문자", totalVisitors],
          ["공개 글", published],
          ["비공개 글", privateCount],
          ["임시저장", drafts],
        ].map(([label, value]) => (
          <article key={label}>
            <p>{label}</p>
            <strong>{Number(value).toLocaleString("ko-KR")}</strong>
          </article>
        ))}
      </div>
      <p className={sharedStyles.hint}>오늘 방문자는 한국 시간 기준입니다.</p>
      <section className={sharedStyles.panel}>
        <div className={sharedStyles.sectionHeader}>
          <h2>최근 작업한 글</h2>
          <Link href="/admin/posts">글 전체 보기</Link>
        </div>
        <ul className={sharedStyles.items}>
          {recent.map((post) => (
            <li key={post.id}>
              <div className={styles.recentTitle}>
                <Link
                  href={
                    post.status === "DRAFT"
                      ? `/write?draft=${encodeURIComponent(post.id)}`
                      : `/write?edit=true&slug=${encodeURIComponent(post.slug)}`
                  }
                >
                  {post.title || "제목 없는 글"}
                </Link>
                {post.updatedAt && (
                  <time dateTime={post.updatedAt.toISOString()}>
                    {post.updatedAt.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })} 수정
                  </time>
                )}
              </div>
              <span className={post.status === "DRAFT" ? sharedStyles.draft : sharedStyles.badge}>
                {post.status === "DRAFT" ? "임시저장" : post.isPublished ? "공개" : "비공개"}
              </span>
            </li>
          ))}
        </ul>
        {!recent.length && <p className={sharedStyles.empty}>아직 작성한 글이 없습니다.</p>}
      </section>
      <div className={styles.quickLinks}>
        <Link href="/admin/stats">
          <strong>방문 흐름 살펴보기</strong>
          <span>방문자 추이, 유입 사이트와 인기 포스트를 확인하세요.</span>
        </Link>
        <Link href="/admin/taxonomies">
          <strong>카테고리·태그 정리</strong>
          <span>포스트의 분류와 연결된 태그를 관리하세요.</span>
        </Link>
      </div>
    </>
  );
}
