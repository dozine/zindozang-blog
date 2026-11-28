import type { Metadata } from "next";
import { getAdminEmail } from "@/lib/services/adminSession";
import AdminShell from "./AdminShell";

export const metadata: Metadata = { title: "관리자", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await getAdminEmail();
  return <AdminShell>{children}</AdminShell>;
}
