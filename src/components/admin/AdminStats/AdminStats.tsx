import Link from "next/link";
import styles from "./AdminStats.module.css";
import sharedStyles from "../adminCommon.module.css";
import AdminVisitorChart from "../AdminVisitorChart/AdminVisitorChart";
import AdminAttribution from "../AdminAttribution/AdminAttribution";
import type {
  AdminDailyVisitor,
  AdminPopularPost,
  AdminVisitorSource,
  AdminLandingPage,
} from "@/types/admin";

interface AdminStatsProps {
  days: number;
  today: string;
  dates: string[];
  visitors: AdminDailyVisitor[];
  popular: AdminPopularPost[];
  totalViews: number;
  sources: AdminVisitorSource[];
  landingPages: AdminLandingPage[];
  trackedEntries: number;
  counts: Map<string, number>;
  series: AdminDailyVisitor[];
  total: number;
  peak: number;
}

export default function AdminStats({
  days,
  today,
  dates,
  visitors,
  popular,
  totalViews,
  sources,
  landingPages,
  trackedEntries,
  counts,
  series,
  total,
  peak,
}: AdminStatsProps) {
  return (
    <>
      <header className={sharedStyles.header}>
        <div>
          <p className={sharedStyles.eyebrow}>BLOG ANALYTICS</p>
          <h1>통계</h1>
          <p>일별 방문 추이와 조회수가 높은 공개 글을 확인하세요.</p>
        </div>
        <nav aria-label="통계 기간" className={styles.rangeLinks}>
          {[1, 7, 30, 90].map((range) => (
            <Link
              key={range}
              href={`/admin/stats?days=${range}`}
              aria-current={days === range ? "page" : undefined}
            >
              {range === 1 ? "오늘" : `최근 ${range}일`}
            </Link>
          ))}
        </nav>
      </header>
      <div className={sharedStyles.stats}>
        {[
          ["기간 방문자 합계", total],
          ["일평균 방문자", Math.round((total / days) * 10) / 10],
          ["공개 글 누적 조회수", totalViews],
        ].map(([label, value]) => (
          <article key={label}>
            <p>{label}</p>
            <strong>{Number(value).toLocaleString("ko-KR")}</strong>
          </article>
        ))}
      </div>
      <p className={sharedStyles.hint}>
        한국 시간 기준 · 방문자는 기존 쿠키 기반 집계로, 기간 합계는 일별 수의 합입니다. 글 조회수는
        선택 기간과 관계없는 누적 값입니다.
      </p>
      {days > 1 && (
        <AdminVisitorChart
          days={days}
          today={today}
          dates={dates}
          visitors={visitors}
          counts={counts}
          series={series}
          total={total}
          peak={peak}
        />
      )}
      <AdminAttribution
        sources={sources}
        landingPages={landingPages}
        trackedEntries={trackedEntries}
      />
      <section className={`${sharedStyles.panel} ${styles.popularPosts}`}>
        <div className={sharedStyles.sectionHeader}>
          <h2>인기 글</h2>
          <span>공개 글 · 누적 조회수 순</span>
        </div>
        <ol className={sharedStyles.items}>
          {popular.map((post) => (
            <li key={post.id}>
              <Link href={`/posts/${encodeURIComponent(post.slug)}`}>{post.title}</Link>
              <span>{post.views.toLocaleString("ko-KR")}회</span>
            </li>
          ))}
        </ol>
        {!popular.length && <p className={sharedStyles.empty}>공개된 글이 없습니다.</p>}
      </section>
    </>
  );
}
