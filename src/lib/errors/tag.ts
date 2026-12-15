export const TAG_ERRORS = {
  TAG_NOT_FOUND: {
    status: 404,
    message: "태그를 찾을 수 없습니다.",
  },
  TAG_ALREADY_EXISTS: {
    status: 409,
    message: "이미 존재하는 태그 이름입니다.",
  },
} as const;
