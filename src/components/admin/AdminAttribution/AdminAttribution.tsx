import styles from "./AdminAttribution.module.css";
import sharedStyles from "../adminCommon.module.css";
import { DIRECT_SOURCE } from "@/lib/utils/visitorAttribution";
import type { AdminVisitorSource, AdminLandingPage } from "@/types/admin";

interface AdminAttributionProps {
  sources: AdminVisitorSource[];
  landingPages: AdminLandingPage[];
  trackedEntries: number;
}

export default function AdminAttribution({
  sources,
  landingPages,
  trackedEntries,
}: AdminAttributionProps) {
  return (
    <>
      <p className={sharedStyles.hint}>
        유입 경로는 수집 기능 적용 이후의 하루 첫 방문만 집계합니다. 선택 기간 중 유입 정보가 기록된
        방문은 {trackedEntries.toLocaleString("ko-KR")}건입니다. 출처 정보가 전달되지 않거나 내부
        페이지에서 들어오면 직접 방문·출처 불명으로 표시합니다.
      </p>
      <div className={sharedStyles.taxonomies}>
        <section className={sharedStyles.panel}>
          <div className={sharedStyles.sectionHeader}>
            <h2>유입 사이트</h2>
            <span>선택 기간 · 상위 10개</span>
          </div>
          <div className={sharedStyles.tableWrap}>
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
                    <td>{row.count.toLocaleString("ko-KR")}</td>
                    <td>
                      {trackedEntries ? ((row.count / trackedEntries) * 100).toFixed(1) : "0.0"}%
                    </td>
                  </tr>
                ))}
                {!sources.length && (
                  <tr>
                    <td colSpan={3} className={sharedStyles.empty}>
                      아직 수집된 유입 정보가 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
        <section className={sharedStyles.panel}>
          <div className={sharedStyles.sectionHeader}>
            <h2>첫 방문 페이지</h2>
            <span>선택 기간 · 상위 10개</span>
          </div>
          <div className={sharedStyles.tableWrap}>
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
                    <td>{row.count.toLocaleString("ko-KR")}</td>
                  </tr>
                ))}
                {!landingPages.length && (
                  <tr>
                    <td colSpan={2} className={sharedStyles.empty}>
                      아직 수집된 첫 방문 페이지가 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
