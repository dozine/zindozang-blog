import { act, renderHook } from "@testing-library/react";
import { useEditorSource } from "@/hooks/post/useEditorSource";
import type { DraftContent } from "@/types/api/draft";

const content: DraftContent = {
  title: "초안",
  value: "본문",
  fontFamily: "serif",
  slugInput: "",
  uploadedImages: [],
  thumbnailImg: "",
  catSlug: "",
  tags: [],
  isPublished: false,
  tagInput: "",
};
const mockRefetch = jest.fn();
let mockDraftQuery: Record<string, unknown>;
let mockPostQuery: Record<string, unknown>;
jest.mock("@/queries/post", () => ({ usePostQuery: () => mockPostQuery }));
jest.mock("@/queries/draft", () => ({ useDraftQuery: () => mockDraftQuery }));
const options = {
  account: "one",
  authenticated: true,
  editing: false,
  slug: "",
  draftId: "draft-one",
};
beforeEach(() => {
  mockDraftQuery = {
    data: { id: "draft-one", updatedAt: "version-one", content },
    isFetchedAfterMount: true,
    isFetching: false,
    isError: false,
    error: null,
    refetch: mockRefetch,
  };
  mockPostQuery = { ...mockDraftQuery, data: null };
});

test("캐시만 있는 초안은 기다리고 최신 조회가 끝나면 초기값을 제공한다", () => {
  mockDraftQuery.isFetchedAfterMount = false;
  const { result, rerender } = renderHook(() => useEditorSource(options));
  expect(result.current.ready).toBe(false);
  mockDraftQuery.isFetchedAfterMount = true;
  rerender();
  expect(result.current.ready).toBe(true);
  expect(result.current.initialContent).toEqual(content);
});

test("초기화 이후 재조회가 저장 버전을 바꾸지 않고 계정 변경 시 새 조회를 기다린다", () => {
  const { result, rerender } = renderHook(
    ({ account }) => useEditorSource({ ...options, account }),
    { initialProps: { account: "one" } }
  );
  act(() => result.current.markInitialized());
  mockDraftQuery = {
    ...mockDraftQuery,
    data: {
      id: "draft-one",
      updatedAt: "version-two",
      content: { ...content, title: "다른 수정" },
    },
  };
  rerender({ account: "one" });
  expect(result.current.draft?.updatedAt).toBe("version-one");
  mockDraftQuery.isFetchedAfterMount = false;
  rerender({ account: "two" });
  expect(result.current.ready).toBe(false);
  expect(result.current.draft).toBeNull();
});

test("대상을 바꿨다가 돌아오면 이전 스냅샷 대신 최신 초안을 적용한다", () => {
  const { result, rerender } = renderHook(
    ({ draftId }) => useEditorSource({ ...options, draftId }),
    { initialProps: { draftId: "draft-one" } }
  );
  act(() => result.current.markInitialized());
  rerender({ draftId: "" });
  act(() => result.current.markInitialized());
  mockDraftQuery.data = {
    id: "draft-one",
    updatedAt: "version-two",
    content: { ...content, title: "최신 초안" },
  };
  rerender({ draftId: "draft-one" });
  expect(result.current.initialContent.title).toBe("최신 초안");
  act(() => result.current.markInitialized());
  expect(result.current.draft?.updatedAt).toBe("version-two");
});

test("수정 화면은 저장된 전체 사진을 복원하고 첫 사진을 썸네일로 사용한다", () => {
  mockPostQuery.data = {
    slug: "published",
    title: "게시글",
    desc: '![](one.png "설명")\n\n![](two.png)',
    img: ["two.png", "one.png"],
    tags: [],
    catSlug: null,
    isPublished: true,
    fontFamily: "serif",
  };
  const { result } = renderHook(() =>
    useEditorSource({ ...options, editing: true, slug: "published", draftId: "" })
  );
  expect(result.current.initialContent.uploadedImages).toEqual(["two.png", "one.png"]);
  expect(result.current.initialContent.thumbnailImg).toBe("two.png");
  expect(result.current.initialContent.value).toContain('![](one.png "설명")');
});
