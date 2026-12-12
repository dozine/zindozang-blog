export const POST_ERRORS = {
  POST_NOT_FOUND: {
    status: 404,
    message: "게시글을 찾을 수 없습니다.",
  },
  POST_ALREADY_EXISTS: {
    status: 409,
    message: "이미 사용 중인 게시글 주소입니다. 다른 주소를 입력해주세요.",
  },
} as const;
