import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AddCategoryModal from "@/components/modal/categoryModal/AddCategoryModal";
import { categoryQueryKeys } from "@/queries/category";
import { addCategory } from "@/lib/api/categoryApi";

jest.mock("@/lib/api/categoryApi", () => ({ addCategory: jest.fn() }));

function setup() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  client.setQueryData(categoryQueryKeys.all, []);
  const onClose = jest.fn();
  const onSuccess = jest.fn().mockResolvedValue(undefined);
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const modal = (isOpen = true) => (
    <AddCategoryModal isOpen={isOpen} onClose={onClose} onSuccess={onSuccess} />
  );
  const view = render(modal(), { wrapper });
  return { client, onClose, onSuccess, modal, ...view };
}
function submit(title: string) {
  fireEvent.change(screen.getByRole("textbox", { name: "카테고리 이름" }), {
    target: { value: title },
  });
  fireEvent.submit(screen.getByRole("form", { name: "카테고리 추가" }));
}

beforeEach(() => jest.resetAllMocks());

test("카테고리 생성 성공 시 캐시를 무효화하고 모달을 닫는다", async () => {
  jest.mocked(addCategory).mockResolvedValue({ id: "1", slug: "work", title: "Work", img: null });
  const { client, onClose, onSuccess } = setup();
  submit("Work");
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(client.getQueryState(categoryQueryKeys.all)?.isInvalidated).toBe(true);
  expect(onSuccess).toHaveBeenCalledTimes(1);
});

test("카테고리 생성 실패 시 오류를 보여주고 모달을 유지한다", async () => {
  jest.mocked(addCategory).mockRejectedValue(new Error("이미 존재합니다"));
  const { client, onClose, onSuccess } = setup();
  submit("Work");
  expect(await screen.findByRole("alert")).toHaveTextContent("이미 존재합니다");
  expect(screen.getByRole("textbox")).toHaveValue("Work");
  expect(client.getQueryState(categoryQueryKeys.all)?.isInvalidated).toBe(false);
  expect(onClose).not.toHaveBeenCalled();
  expect(onSuccess).not.toHaveBeenCalled();
});

test("카테고리 폼은 잘못된 입력을 API 호출 전에 차단한다", async () => {
  const { onClose } = setup();
  submit(" ");
  expect(await screen.findByRole("alert")).toHaveTextContent("카테고리 이름을 입력해주세요.");
  expect(addCategory).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

test("카테고리 추가 모달을 닫았다 열면 입력과 요청 오류를 초기화한다", async () => {
  jest.mocked(addCategory).mockRejectedValue(new Error("이미 존재합니다"));
  const { rerender, modal } = setup();
  submit("Work");
  await screen.findByRole("alert");
  rerender(modal(false));
  rerender(modal(true));
  expect(screen.getByRole("textbox")).toHaveValue("");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("생성 후 화면 갱신이 실패하면 별도 오류를 표시하고 모달을 유지한다", async () => {
  jest.mocked(addCategory).mockResolvedValue({ id: "1", slug: "work", title: "Work", img: null });
  const { onSuccess, onClose } = setup();
  onSuccess.mockRejectedValueOnce(new Error("화면 갱신 실패"));
  submit("Work");
  expect(await screen.findByRole("alert")).toHaveTextContent("화면 갱신 실패");
  expect(onClose).not.toHaveBeenCalled();
});
