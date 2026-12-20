import type { Metadata } from "next";
import { getAdminEmail } from "@/server/auth/adminSession";
import AdminSidebar from "@/components/admin/AdminSidebar/AdminSidebar";
import styles from "./admin.module.css";
import sharedStyles from "../../components/admin/adminCommon.module.css";

export const metadata: Metadata = { title: "관리자", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await getAdminEmail();
  return (
    <div className={`${styles.shell} ${sharedStyles.root}`}>
      <AdminSidebar />
      <main className={styles.main}>{children}</main>
    </div>
  );
}
