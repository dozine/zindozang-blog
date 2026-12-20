import styles from "./AdminVisitorChart.module.css";
import sharedStyles from "../adminCommon.module.css";
import type { AdminDailyVisitor } from "@/types/admin";

interface AdminVisitorChartProps {
  days: number;
  today: string;
  dates: string[];
  visitors: AdminDailyVisitor[];
  counts: Map<string, number>;
  series: AdminDailyVisitor[];
  total: number;
  peak: number;
}

export default function AdminVisitorChart({
  days,
  today,
  dates,
  visitors,
  counts,
  series,
  total,
  peak,
}: AdminVisitorChartProps) {
  return (
    <section className={sharedStyles.panel}>
      <div className={sharedStyles.sectionHeader}>
        <h2>일별 방문자</h2>
        <span>
          {dates[0]} ~ {today}
        </span>
      </div>
      {!visitors.length && (
        <p className={sharedStyles.empty}>선택 기간에 수집된 방문 기록이 없습니다.</p>
      )}
      <div
        className={styles.chart}
        role="img"
        aria-label={`최근 ${days}일 일별 방문자 추이. 합계 ${total}명. 상세 수치는 아래 일별 기록에서 확인할 수 있습니다.`}
      >
        {series.map((day) => (
          <div key={day.date} className={styles.chartColumn} title={`${day.date}: ${day.count}명`}>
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
        <div className={sharedStyles.tableWrap}>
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
  );
}
