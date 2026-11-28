import { notFound, redirect } from "next/navigation";
import { getAuthSession } from "./authService";

export async function getAdminEmail(): Promise<string> {
  const session = await getAuthSession();
  if (!session?.user?.email) redirect("/login");
  if (!process.env.MYEMAIL || session.user.email !== process.env.MYEMAIL) notFound();
  return session.user.email;
}
