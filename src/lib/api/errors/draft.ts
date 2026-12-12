export const DRAFT_ERRORS = {
  DRAFT_NOT_FOUND: {
    status: 404,
    message: "초안을 찾을 수 없습니다.",
  },
  DRAFT_CONFLICT: {
    status: 409,
    message: "초안이 변경되었습니다. 다시 불러와주세요.",
  },
} as const;
