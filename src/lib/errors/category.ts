export const CATEGORY_ERRORS = {
  CATEGORY_NOT_FOUND: {
    status: 404,
    message: "카테고리를 찾을 수 없습니다.",
  },
  CATEGORY_ALREADY_EXISTS: {
    status: 409,
    message: "이미 사용 중인 slug입니다.",
  },
} as const;
