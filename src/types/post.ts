import type { PostFieldsResponse, PostResponse } from "@/types/api/post";
import type { Post, Prisma, Tag, User } from "@prisma/client";

/** 게시글 본문에 적용할 글꼴. */
export type PostFont = PostFieldsResponse["fontFamily"];

/** 서버에서 직접 조회한 게시글의 작성자 정보. */
export type PostAuthor = Pick<User, "id" | "name" | "image">;

/** Prisma 조회 결과를 화면에 사용하기 좋게 태그를 펼친 형태. */
export type PostData = Post & {
  tags: Tag[];
  user: PostAuthor;
};

/** 서버에서 조회한 게시글 목록. createdAt은 Date다. */
export interface PostListData {
  posts: PostView[];
  count: number;
}

/** 서버 렌더링 화면의 게시글. API 응답과 달리 날짜는 Date다. */
export type PostView = Omit<PostResponse, "createdAt"> & { createdAt: Date };

/** 상세 화면에서만 사용하는 작성자 여부. 서버에서 세션을 확인해 계산한다. */
export type PostDetailView = PostView & { isAuthor: boolean };

/** 태그 관계를 포함한 Prisma 게시글 조회 결과. */
export type PostWithTagRelations = Prisma.PostGetPayload<{
  include: { tags: { include: { tag: true } } };
}>;

export type PostManagementFilter = {
  userEmail: string;
  q: string;
  status: "all" | "published" | "private" | "draft";
};
