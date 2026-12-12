export const COMMON_ERRORS = {
  INVALID_REQUEST: {
    status: 400,
    message: "요청 데이터를 확인해주세요.",
  },
  UNAUTHORIZED: {
    status: 401,
    message: "로그인이 필요합니다.",
  },
  FORBIDDEN: {
    status: 403,
    message: "접근 권한이 없습니다.",
  },
  INTERNAL_SERVER_ERROR: {
    status: 500,
    message: "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.",
  },
} as const;
