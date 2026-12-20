import Link from "next/link";
import prisma from "@/lib/db/prisma";
import { getAdminEmail } from "@/server/auth/adminSession";
import { publishedPostWhere } from "@/lib/data/postStatus";
import styles from "../admin.module.css";
import { DIRECT_SOURCE } from "@/lib/utils/visitorAttribution";

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string | string[] }>;
}) {
  const email = await getAdminEmail();
  const params = await searchParams;
  const days =
    typeof params.days === "string" && ["1", "7", "30", "90"].includes(params.days)
      ? Number(params.days)
      : 30;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
  const dates = Array.from({ length: days }, (_, index) => {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - days + index + 1);
    return date.toISOString().slice(0, 10);
  });
  const dateRange = { date: { gte: dates[0], lte: today } };
  const [visitors, popular, views, sources, landingPages, attributionTotal] = await Promise.all([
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
    prisma.visitorAttribution.groupBy({
      by: ["source"],
      where: dateRange,
      _sum: { count: true },
      orderBy: [{ _sum: { count: "desc" } }, { source: "asc" }],
      take: 10,
    }),
    prisma.visitorAttribution.groupBy({
      by: ["landingPath"],
      where: dateRange,
      _sum: { count: true },
      orderBy: [{ _sum: { count: "desc" } }, { landingPath: "asc" }],
      take: 10,
    }),
    prisma.visitorAttribution.aggregate({ where: dateRange, _sum: { count: true } }),
  ]);
  const trackedEntries = attributionTotal._sum.count ?? 0;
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
      {days > 1 && (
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
                <div
                  className={styles.chartBar}
                  style={{ height: `${(day.count / peak) * 100}%` }}
                />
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
      )}
      <p className={styles.hint}>
        유입 경로는 수집 기능 적용 이후의 하루 첫 방문만 집계합니다. 선택 기간 중 유입 정보가 기록된
        방문은 {trackedEntries.toLocaleString("ko-KR")}건입니다. 출처 정보가 전달되지 않거나 내부
        페이지에서 들어오면 직접 방문·출처 불명으로 표시합니다.
      </p>
      <div className={styles.taxonomies}>
        <section className={styles.panel}>
          <div className={styles.sectionHeader}>
            <h2>유입 사이트</h2>
            <span>선택 기간 · 상위 10개</span>
          </div>
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th>사이트</th>
                  <th>방문 수</th>
                  <th>비율</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((row) => (
                  <tr key={row.source}>
                    <td>{row.source === DIRECT_SOURCE ? "직접 방문·출처 불명" : row.source}</td>
                    <td>{(row._sum.count ?? 0).toLocaleString("ko-KR")}</td>
                    <td>
                      {trackedEntries
                        ? (((row._sum.count ?? 0) / trackedEntries) * 100).toFixed(1)
                        : "0.0"}
                      %
                    </td>
                  </tr>
                ))}
                {!sources.length && (
                  <tr>
                    <td colSpan={3} className={styles.empty}>
                      아직 수집된 유입 정보가 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
        <section className={styles.panel}>
          <div className={styles.sectionHeader}>
            <h2>첫 방문 페이지</h2>
            <span>선택 기간 · 상위 10개</span>
          </div>
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th>페이지</th>
                  <th>방문 수</th>
                </tr>
              </thead>
              <tbody>
                {landingPages.map((row) => (
                  <tr key={row.landingPath}>
                    <td className={styles.entryPath}>{row.landingPath}</td>
                    <td>{(row._sum.count ?? 0).toLocaleString("ko-KR")}</td>
                  </tr>
                ))}
                {!landingPages.length && (
                  <tr>
                    <td colSpan={2} className={styles.empty}>
                      아직 수집된 첫 방문 페이지가 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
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
