import styles from "./AdminMutationFeedback.module.css";
import sharedStyles from "../adminCommon.module.css";
import type { AdminDeletion } from "@/types/admin";

interface AdminMutationFeedbackProps {
  message: string;
  error: string;
  deletion: AdminDeletion | null;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function AdminMutationFeedback({
  message,
  error,
  deletion,
  pending,
  onConfirm,
  onCancel,
}: AdminMutationFeedbackProps) {
  return (
    <>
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
          <div className={sharedStyles.actions}>
            <button disabled={pending} onClick={onConfirm}>
              삭제 확인
            </button>
            <button disabled={pending} onClick={onCancel}>
              취소
            </button>
          </div>
        </section>
      )}
    </>
  );
}
