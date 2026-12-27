import { act, renderHook } from "@testing-library/react";
import { usePostDeleteModal } from "@/hooks/post/useDeletePostModal";
import { useDeleteTagModal } from "@/hooks/tag/useDeleteTagModal";
import { useDeleteCategoryModal } from "@/hooks/category/useDeleteCategoryModal";
import type { ChangeEvent } from "react";

const mockDelete = jest.fn();
const mockReset = jest.fn();
const mockMutation = () => ({
  mutateAsync: mockDelete,
  reset: mockReset,
  isPending: false,
  isError: false,
  error: null,
});
jest.mock("@/queries/post", () => ({ useDeletePost: () => mockMutation() }));
jest.mock("@/queries/tag", () => ({ useDeleteTag: () => mockMutation() }));
jest.mock("@/queries/category", () => ({ useDeleteCategory: () => mockMutation() }));

beforeEach(() => jest.clearAllMocks());

test("게시글 삭제 폼은 잘못된 주소를 요청 전에 차단한다", async () => {
  const onClose = jest.fn();
  const { result } = renderHook(() =>
    usePostDeleteModal({ slug: "undefined", isOpen: true, onClose, onSuccess: jest.fn() })
  );
  await act(async () => {
    await result.current.handleDeleteConfirm();
  });
  expect(result.current.error).toBe("삭제할 게시글 주소가 없습니다.");
  expect(mockDelete).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

test("태그 삭제 폼은 잘못된 선택값을 요청 전에 차단한다", async () => {
  const { result } = renderHook(() => useDeleteTagModal(true, jest.fn()));
  act(() =>
    result.current.handleTagSelectChange({
      target: { value: "undefined" },
    } as ChangeEvent<HTMLSelectElement>)
  );
  await act(async () => {
    await result.current.handleDeleteSubmit(jest.fn());
  });
  expect(result.current.error).toBe("삭제할 태그를 선택해주세요.");
  expect(mockDelete).not.toHaveBeenCalled();
});

test("카테고리 삭제 폼은 빈 선택값을 요청 전에 차단한다", async () => {
  const { result } = renderHook(() =>
    useDeleteCategoryModal({ isOpen: true, onClose: jest.fn(), onSuccess: jest.fn() })
  );
  await act(async () => {
    await result.current.handleDeleteSubmit();
  });
  expect(result.current.error).toBe("삭제할 카테고리를 선택해주세요.");
  expect(mockDelete).not.toHaveBeenCalled();
});
