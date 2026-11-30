import { act, renderHook } from "@testing-library/react";
import { usePostRecovery } from "@/hooks/post/usePostRecovery";
import type { DraftContent } from "@/types/api/draft";

const empty: DraftContent = {
  slugInput: "",
  fontFamily: "serif",
  title: "",
  value: "",
  uploadedImages: [],
  thumbnailImg: "",
  catSlug: "",
  tags: [],
  isPublished: false,
  tagInput: "",
};
const key = "blog:post-recovery:v1:author@example.com:draft:one";
const initial = { ...empty, title: "서버 초안" };
const recovered = { ...empty, title: "브라우저 편집" };

beforeEach(() => localStorage.clear());

function store(savedAt: string) {
  localStorage.setItem(key, JSON.stringify({ version: 1, savedAt, content: recovered }));
}

test("초안 조회를 기다리는 동안 복구본을 덮어쓰지 않고 준비된 뒤 복원한다", () => {
  store("2026-11-29T02:00:00Z");
  const stored = localStorage.getItem(key);
  const onRestore = jest.fn();
  const { rerender } = renderHook(
    ({ enabled }) =>
      usePostRecovery({
        account: "author@example.com",
        target: "draft:one",
        enabled,
        initialContent: initial,
        content: empty,
        onRestore,
      }),
    { initialProps: { enabled: false } }
  );
  expect(onRestore).not.toHaveBeenCalled();
  expect(localStorage.getItem(key)).toBe(stored);
  rerender({ enabled: true });
  expect(onRestore).toHaveBeenCalledWith(recovered);
});

test.each([
  ["2026-11-29T01:00:00Z", initial],
  ["2026-11-29T03:00:00Z", recovered],
])("서버 초안과 복구본 시각을 비교한다: %s", (savedAt, expected) => {
  store(savedAt);
  const onRestore = jest.fn();
  renderHook(() =>
    usePostRecovery({
      account: "author@example.com",
      target: "draft:one",
      enabled: true,
      initialContent: initial,
      content: initial,
      serverUpdatedAt: "2026-11-29T02:00:00Z",
      onRestore,
    })
  );
  expect(onRestore).toHaveBeenCalledWith(expected);
});

test("초안 저장 후 변경 경고를 해제하고 다음 편집부터 다시 보관한다", () => {
  const onRestore = jest.fn();
  const { result, rerender } = renderHook(
    ({ content }) =>
      usePostRecovery({
        account: "author@example.com",
        target: "draft:one",
        enabled: true,
        initialContent: initial,
        content,
        onRestore,
      }),
    { initialProps: { content: initial } }
  );
  rerender({ content: recovered });
  expect(result.current.hasChanges).toBe(true);
  const dirtyEvent = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(dirtyEvent);
  expect(dirtyEvent.defaultPrevented).toBe(true);
  act(() => result.current.markDraftSaved(recovered));
  expect(result.current.hasChanges).toBe(false);
  expect(localStorage.getItem(key)).toBeNull();
  const savedEvent = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(savedEvent);
  expect(savedEvent.defaultPrevented).toBe(false);
  rerender({ content: { ...recovered, value: "추가 편집" } });
  expect(result.current.hasChanges).toBe(true);
  expect(JSON.parse(localStorage.getItem(key)!).content.value).toBe("추가 편집");
});
