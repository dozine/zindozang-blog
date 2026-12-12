import { errorResponse } from "@/lib/api/errors";
import type { NextResponse } from "next/server";
import { getAuthSession } from "./authService";

export async function requireAdmin(): Promise<NextResponse | null> {
  const session = await getAuthSession();
  if (!session?.user?.email) {
    return errorResponse("UNAUTHORIZED");
  }

  const adminEmail = process.env.MYEMAIL;
  if (!adminEmail || session.user.email !== adminEmail) {
    return errorResponse("FORBIDDEN");
  }

  return null;
}
