import { z } from "zod";

const MAX_QUERY_OFFSET = 2_147_483_647;

/** 페이지 번호와 조회 개수로 DB가 처리할 수 있는 조회 위치인지 확인한다. */
export function isValidPagination(page: number, pageSize: number): boolean {
  return (
    Number.isSafeInteger(page) &&
    page >= 1 &&
    Number.isSafeInteger(pageSize) &&
    pageSize >= 1 &&
    pageSize <= MAX_QUERY_OFFSET &&
    (page - 1) * pageSize <= MAX_QUERY_OFFSET
  );
}

export function createPageQuerySchema(pageSize: number) {
  return z.object({
    page: z
      .string()
      .regex(/^[1-9]\d*$/)
      .transform(Number)
      .refine((page) => isValidPagination(page, pageSize)),
  });
}
