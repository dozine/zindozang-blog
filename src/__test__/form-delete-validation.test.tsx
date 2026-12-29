import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PostDeleteModal from "@/components/modal/postModal/PostDeleteModal";
import DeleteTagModal from "@/components/modal/tagModal/DeleteTagModal";
import DeleteCategoryModal from "@/components/modal/categoryModal/DeleteCategoryModal";
import { deletePost } from "@/lib/api/postApi";
import { deleteTag } from "@/lib/api/tagApi";
import { deleteCategory } from "@/lib/api/categoryApi";

jest.mock("@/lib/api/postApi", () => ({ deletePost: jest.fn() }));
jest.mock("@/lib/api/tagApi", () => ({ deleteTag: jest.fn() }));
jest.mock("@/lib/api/categoryApi", () => ({ deleteCategory: jest.fn() }));

function renderModal(children: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(children, { wrapper });
}
beforeEach(() => jest.resetAllMocks());

test("게시글 삭제는 잘못된 주소를 요청 전에 차단한다", async () => {
  const onClose = jest.fn();
  renderModal(<PostDeleteModal slug="undefined" isOpen onClose={onClose} onSuccess={jest.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("삭제할 게시글 주소가 없습니다.");
  expect(deletePost).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

test("태그 삭제 폼은 잘못된 선택값을 요청 전에 차단한다", async () => {
  renderModal(
    <DeleteTagModal
      isOpen
      onClose={jest.fn()}
      onSuccessDelete={jest.fn()}
      tags={[{ id: "undefined", name: "Invalid", _count: { posts: 0 } }]}
    />
  );
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "undefined" } });
  fireEvent.submit(screen.getByRole("form", { name: "태그 삭제" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("삭제할 태그를 선택해주세요.");
  expect(deleteTag).not.toHaveBeenCalled();
});

test("카테고리 삭제 폼은 빈 선택값을 요청 전에 차단한다", async () => {
  renderModal(
    <DeleteCategoryModal isOpen onClose={jest.fn()} onSuccess={jest.fn()} categories={[]} />
  );
  fireEvent.submit(screen.getByRole("form", { name: "카테고리 삭제" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("삭제할 카테고리를 선택해주세요.");
  expect(deleteCategory).not.toHaveBeenCalled();
});

test("카테고리 삭제 실패는 모달을 유지하고 선택을 바꾸면 오류를 초기화한다", async () => {
  jest.mocked(deleteCategory).mockRejectedValueOnce(new Error("삭제할 수 없습니다"));
  const onClose = jest.fn();
  const onSuccess = jest.fn();
  renderModal(
    <DeleteCategoryModal
      isOpen
      onClose={onClose}
      onSuccess={onSuccess}
      categories={[{ id: "cat-1", title: "Notes", slug: "notes", img: null }]}
    />
  );
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "cat-1" } });
  fireEvent.submit(screen.getByRole("form"));
  expect(await screen.findByRole("alert")).toHaveTextContent("삭제할 수 없습니다");
  expect(onClose).not.toHaveBeenCalled();
  expect(onSuccess).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "" } });
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
});

test("카테고리 삭제 모달을 닫았다 열면 선택과 입력 오류를 초기화한다", async () => {
  const props = { onClose: jest.fn(), onSuccess: jest.fn(), categories: [] };
  const { rerender } = renderModal(<DeleteCategoryModal {...props} isOpen />);
  fireEvent.submit(screen.getByRole("form"));
  await screen.findByRole("alert");
  rerender(<DeleteCategoryModal {...props} isOpen={false} />);
  rerender(<DeleteCategoryModal {...props} isOpen />);
  expect(screen.getByRole("combobox")).toHaveValue("");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
