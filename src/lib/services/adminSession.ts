import { isAdminEmail } from "@/server/auth";
import { notFound, redirect } from "next/navigation";
import { getAuthSession } from "./authService";

export async function getAdminEmail(): Promise<string> {
  const session = await getAuthSession();
  if (!session?.user?.email) redirect("/login");
  if (!isAdminEmail(session.user.email)) notFound();
  return session.user.email;
}
