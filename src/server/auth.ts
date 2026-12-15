import { ServerError } from "@/server/errors/serverError";

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && process.env.MYEMAIL && email === process.env.MYEMAIL);
}

export function requireUser(email?: string | null): asserts email is string {
  if (!email) throw new ServerError("UNAUTHORIZED");
}

export function requireAdmin(email?: string | null): asserts email is string {
  requireUser(email);
  if (!isAdminEmail(email)) throw new ServerError("FORBIDDEN");
}
