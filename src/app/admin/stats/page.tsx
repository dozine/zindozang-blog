import Link from "next/link";
import prisma from "@/lib/db/prisma";
import { getAdminEmail } from "@/lib/services/adminSession";
import { publishedPostWhere } from "@/lib/data/postStatus";
import styles from "../admin.module.css";

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string | string[] }>;
}) {
  const email = await getAdminEmail();
  const params = await searchParams;
  const days =
    typeof params.days === "string" && ["7", "30", "90"].includes(params.days)
      ? Number(params.days)
      : 30;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
  const dates = Array.from({ length: days }, (_, index) => {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - days + index + 1);
    return date.toISOString().slice(0, 10);
  });
  const [visitors, popular, views] = await Promise.all([
    prisma.visitor.findMany({
      where: { date: { gte: dates[0], lte: today } },
      orderBy: { date: "asc" },
      select: { date: true, count: true },
    }),
    prisma.post.findMany({
      where: { userEmail: email, AND: [publishedPostWhere], isPublished: true },
      orderBy: [{ views: "desc" }, { id: "asc" }],
      take: 10,
      select: { id: true, slug: true, title: true, views: true },
    }),
    prisma.post.aggregate({
      where: { userEmail: email, AND: [publishedPostWhere], isPublished: true },
      _sum: { views: true },
    }),
  ]);
  const counts = new Map(visitors.map((visitor) => [visitor.date, visitor.count]));
  const series = dates.map((date) => ({ date, count: counts.get(date) ?? 0 }));
  const total = series.reduce((sum, day) => sum + day.count, 0);
  const peak = Math.max(1, ...series.map((day) => day.count));
  return (
    <>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>BLOG ANALYTICS</p>
          <h1>통계</h1>
          <p>일별 방문 추이와 조회수가 높은 공개 글을 확인하세요.</p>
        </div>
        <nav aria-label="통계 기간" className={styles.rangeLinks}>
          {[7, 30, 90].map((range) => (
            <Link
              key={range}
              href={`/admin/stats?days=${range}`}
              aria-current={days === range ? "page" : undefined}
            >
              최근 {range}일
            </Link>
          ))}
        </nav>
      </header>
      <div className={styles.stats}>
        {[
          ["기간 방문자 합계", total],
          ["일평균 방문자", Math.round((total / days) * 10) / 10],
          ["공개 글 누적 조회수", views._sum.views ?? 0],
        ].map(([label, value]) => (
          <article key={label}>
            <p>{label}</p>
            <strong>{Number(value).toLocaleString("ko-KR")}</strong>
          </article>
        ))}
      </div>
      <p className={styles.hint}>
        한국 시간 기준 · 방문자는 기존 쿠키 기반 집계로, 기간 합계는 일별 수의 합입니다. 글 조회수는
        선택 기간과 관계없는 누적 값입니다.
      </p>
      <section className={styles.panel}>
        <div className={styles.sectionHeader}>
          <h2>일별 방문자</h2>
          <span>
            {dates[0]} ~ {today}
          </span>
        </div>
        {!visitors.length && (
          <p className={styles.empty}>선택 기간에 수집된 방문 기록이 없습니다.</p>
        )}
        <div
          className={styles.chart}
          role="img"
          aria-label={`최근 ${days}일 일별 방문자 추이. 합계 ${total}명. 상세 수치는 아래 일별 기록에서 확인할 수 있습니다.`}
        >
          {series.map((day) => (
            <div
              key={day.date}
              className={styles.chartColumn}
              title={`${day.date}: ${day.count}명`}
            >
              <div className={styles.chartBar} style={{ height: `${(day.count / peak) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className={styles.chartLabels}>
          <span>{dates[0]}</span>
          <span>{today}</span>
        </div>
        <details className={styles.dailyRecords}>
          <summary>일별 기록 보기</summary>
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th>날짜</th>
                  <th>방문자</th>
                </tr>
              </thead>
              <tbody>
                {series.map((day) => (
                  <tr key={day.date}>
                    <td>{day.date}</td>
                    <td>
                      {counts.has(day.date)
                        ? `${day.count.toLocaleString("ko-KR")}명`
                        : "집계 기록 없음"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <section className={`${styles.panel} ${styles.popularPosts}`}>
        <div className={styles.sectionHeader}>
          <h2>인기 글</h2>
          <span>공개 글 · 누적 조회수 순</span>
        </div>
        <ol className={styles.items}>
          {popular.map((post) => (
            <li key={post.id}>
              <Link href={`/posts/${encodeURIComponent(post.slug)}`}>{post.title}</Link>
              <span>{post.views.toLocaleString("ko-KR")}회</span>
            </li>
          ))}
        </ol>
        {!popular.length && <p className={styles.empty}>공개된 글이 없습니다.</p>}
      </section>
    </>
  );
}
