"use client";
import Link from "next/link";
import styles from "../../components/admin/adminCommon.module.css";

export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <div>
      <h1>관리 데이터를 불러오지 못했습니다.</h1>
      <p className={styles.hint}>
        잠시 후 다시 시도해주세요. 문제가 계속되면 데이터베이스 연결을 확인해주세요.
      </p>
      <div className={styles.actions}>
        <button onClick={reset}>다시 시도</button>
        <Link href="/">블로그로 돌아가기</Link>
      </div>
    </div>
  );
}
