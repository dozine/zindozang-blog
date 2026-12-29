import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";
import { act, fireEvent, render as renderView, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import AdminPosts from "@/components/admin/AdminPosts/AdminPosts";
import AdminTaxonomies from "@/components/admin/AdminTaxonomies/AdminTaxonomies";

const mockRefresh = jest.fn();
const mockInvalidate = jest.fn().mockResolvedValue(undefined);
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));
jest.mock("@/components/themeToggle/ThemeToggle", () => () => null);
jest.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { email: "admin@example.test" } }, status: "authenticated" }),
}));
const props = {
  posts: [
    {
      id: "draft-1",
      title: "초안 테스트",
      slug: "draft",
      status: "DRAFT",
      isPublished: false,
      updatedAt: "2026-11-28T00:00:00.000Z",
      createdAt: "2026-11-28T00:00:00.000Z",
      views: 0,
      cat: null,
    },
  ],
  categories: [{ id: "cat-1", title: "개발", slug: "dev", count: 1 }],
  tags: [],
  filters: { q: "", status: "all", page: 1, pages: 1, count: 1 },
};
let queryClient: QueryClient;
function render(ui: ReactElement) {
  return renderView(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}
const originalFetch = global.fetch;
const mockAlert = jest.spyOn(window, "alert").mockImplementation(() => {});
beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn();
  queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  jest.spyOn(queryClient, "invalidateQueries").mockImplementation(mockInvalidate);
});
afterAll(() => {
  global.fetch = originalFetch;
  mockAlert.mockRestore();
});
test("초안 편집기를 연결하고 확인 후에만 버전을 포함해 삭제한다", async () => {
  jest.mocked(fetch).mockResolvedValue({ ok: true, status: 204 } as Response);
  render(<AdminPosts posts={props.posts} filters={props.filters} />);
  expect(screen.getByRole("link", { name: "이어쓰기" })).toHaveAttribute(
    "href",
    "/write?draft=draft-1"
  );
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "삭제 확인" }));
  await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  expect(mockInvalidate).toHaveBeenCalledTimes(2);
  expect(mockInvalidate).toHaveBeenCalledWith({
    queryKey: ["drafts", "admin@example.test", "list"],
    refetchType: "none",
  });
  expect(fetch).toHaveBeenCalledWith(
    "/api/drafts/draft-1",
    expect.objectContaining({
      method: "DELETE",
      body: JSON.stringify({ updatedAt: props.posts[0].updatedAt }),
    })
  );
});
test("삭제 취소는 서버에 요청하지 않는다", () => {
  render(<AdminTaxonomies categories={props.categories} tags={props.tags} />);
  fireEvent.click(screen.getByRole("button", { name: "개발 카테고리 삭제" }));
  expect(screen.getByText(/미분류로 이동/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  expect(fetch).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "삭제 확인" })).not.toBeInTheDocument();
});
test("태그 추가 실패 시 오류와 입력을 유지한다", async () => {
  jest.mocked(fetch).mockResolvedValue({
    ok: false,
    json: async () => ({ message: "이미 존재하는 태그 이름입니다." }),
  } as Response);
  render(<AdminTaxonomies categories={props.categories} tags={props.tags} />);
  const input = screen.getAllByLabelText("이름")[1];
  fireEvent.change(input, { target: { value: "React" } });
  fireEvent.click(screen.getByRole("button", { name: "태그 추가" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("이미 존재하는 태그 이름입니다.");
  expect(input).toHaveValue("React");
  expect(mockRefresh).not.toHaveBeenCalled();
  expect(mockInvalidate).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("캐시 갱신이 끝날 때까지 삭제 버튼을 잠그고 중복 요청을 방지한다", async () => {
  jest.mocked(fetch).mockResolvedValue({ ok: true, status: 204 } as Response);
  let finishInvalidation: () => void = () => {};
  mockInvalidate.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finishInvalidation = resolve;
      })
  );
  render(<AdminPosts posts={props.posts} filters={props.filters} />);
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  const confirm = screen.getByRole("button", { name: "삭제 확인" });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  await waitFor(() => expect(mockInvalidate).toHaveBeenCalledTimes(2));
  expect(confirm).toBeDisabled();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(mockRefresh).not.toHaveBeenCalled();
  await act(async () => finishInvalidation());
  await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
});

test("포스트 관리 화면은 분류 관리 폼을 표시하지 않고 전용 주소로 검색한다", () => {
  render(<AdminPosts posts={props.posts} filters={props.filters} />);
  expect(screen.queryByRole("button", { name: "태그 추가" })).not.toBeInTheDocument();
  expect(screen.getByRole("searchbox").closest("form")).toHaveAttribute("action", "/admin/posts");
});

test("게시글 삭제는 글과 태그 캐시를 갱신하고 초안 캐시는 유지한다", async () => {
  jest.mocked(fetch).mockResolvedValue({ ok: true } as Response);
  render(
    <AdminPosts posts={[{ ...props.posts[0], status: "PUBLISHED" }]} filters={props.filters} />
  );
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  fireEvent.click(screen.getByRole("button", { name: "삭제 확인" }));
  await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  expect(fetch).toHaveBeenCalledWith(
    "/api/posts/draft",
    expect.objectContaining({ method: "DELETE" })
  );
  expect(mockInvalidate).toHaveBeenCalledWith({ queryKey: ["posts"] });
  expect(mockInvalidate).toHaveBeenCalledWith({ queryKey: ["tags"] });
  expect(mockInvalidate).toHaveBeenCalledTimes(2);
});

test("카테고리 추가는 이름을 전송하고 성공한 경우에만 폼을 비운다", async () => {
  jest.mocked(fetch).mockResolvedValue({
    ok: true,
    json: async () => ({ id: "new", title: "Dev Notes", slug: "dev-notes", img: null }),
  } as Response);
  render(<AdminTaxonomies categories={props.categories} tags={props.tags} />);
  const input = screen.getAllByLabelText("이름")[0];
  fireEvent.change(input, { target: { value: "Dev Notes" } });
  fireEvent.click(screen.getByRole("button", { name: "카테고리 추가" }));
  await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  expect(input).toHaveValue("");
  expect(fetch).toHaveBeenCalledWith(
    "/api/categories",
    expect.objectContaining({ method: "POST", body: JSON.stringify({ title: "Dev Notes" }) })
  );
  expect(mockInvalidate).toHaveBeenCalledWith({ queryKey: ["categories"] });
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
});

test("태그 선택용 mutation이 기존 태그를 반환해도 어드민에서는 중복 오류를 표시한다", async () => {
  jest.mocked(fetch).mockResolvedValue({
    ok: false,
    status: 409,
    json: async () => ({
      code: "TAG_ALREADY_EXISTS",
      message: "이미 존재하는 태그 이름입니다.",
      data: { existingTag: { id: "tag-1", name: "React" } },
    }),
  } as Response);
  render(<AdminTaxonomies categories={props.categories} tags={props.tags} />);
  const input = screen.getAllByLabelText("이름")[1];
  fireEvent.change(input, { target: { value: "React" } });
  fireEvent.click(screen.getByRole("button", { name: "태그 추가" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("이미 존재하는 태그입니다.");
  expect(input).toHaveValue("React");
  expect(mockRefresh).not.toHaveBeenCalled();
  expect(screen.queryByText("추가했습니다.")).not.toBeInTheDocument();
});

test("선택한 태그를 확인 후 삭제하고 성공 메시지를 표시한다", async () => {
  jest.mocked(fetch).mockResolvedValue({ ok: true } as Response);
  render(
    <AdminTaxonomies
      categories={props.categories}
      tags={[{ id: "tag-1", name: "React", count: 1 }]}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "React 태그 삭제" }));
  expect(screen.getByRole("region", { name: "삭제 확인" })).toHaveTextContent("React");
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "삭제 확인" }));
  await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  expect(fetch).toHaveBeenCalledWith(
    "/api/tags/tag-1",
    expect.objectContaining({ method: "DELETE" })
  );
  expect(screen.queryByRole("region", { name: "삭제 확인" })).not.toBeInTheDocument();
});

test("카테고리 삭제 실패 시 삭제 확인과 오류를 유지한다", async () => {
  jest.mocked(fetch).mockResolvedValue({
    ok: false,
    json: async () => ({ message: "삭제할 수 없습니다." }),
  } as Response);
  render(<AdminTaxonomies categories={props.categories} tags={props.tags} />);
  fireEvent.click(screen.getByRole("button", { name: "개발 카테고리 삭제" }));
  fireEvent.click(screen.getByRole("button", { name: "삭제 확인" }));
  expect(await screen.findByText("삭제할 수 없습니다.")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "삭제 확인" })).toHaveTextContent("개발");
  expect(mockRefresh).not.toHaveBeenCalled();
  expect(mockInvalidate).not.toHaveBeenCalled();
});

test.each([
  [0, "한글", "카테고리 추가", "카테고리 이름은 영문, 숫자, 공백, 하이픈만 사용할 수 있습니다."],
  [0, "", "카테고리 추가", "카테고리 이름을 입력해주세요."],
  [0, "   ", "카테고리 추가", "카테고리 이름을 입력해주세요."],
  [1, "", "태그 추가", "태그 이름을 입력해주세요."],
  [1, "   ", "태그 추가", "태그 이름을 입력해주세요."],
])(
  "관리자 추가 폼은 잘못된 입력을 요청 전에 차단한다: %s %s",
  async (index, value, button, message) => {
    render(<AdminTaxonomies categories={props.categories} tags={props.tags} />);
    const input = screen.getAllByLabelText("이름")[index];
    fireEvent.change(input, { target: { value } });
    fireEvent.click(screen.getByRole("button", { name: button }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(fetch).not.toHaveBeenCalled();
    expect(input).toHaveValue(value);
    expect(mockRefresh).not.toHaveBeenCalled();
  }
);

test("관리자 태그 폼은 검증 실패 후 수정한 이름을 정리해서 전송한다", async () => {
  jest.mocked(fetch).mockResolvedValue({
    ok: true,
    json: async () => ({ id: "new", name: "React" }),
  } as Response);
  render(<AdminTaxonomies categories={props.categories} tags={props.tags} />);
  const input = screen.getAllByLabelText("이름")[1];
  fireEvent.change(input, { target: { value: "   " } });
  fireEvent.click(screen.getByRole("button", { name: "태그 추가" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("태그 이름을 입력해주세요.");

  fireEvent.change(input, { target: { value: " React " } });
  fireEvent.click(screen.getByRole("button", { name: "태그 추가" }));
  await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  expect(fetch).toHaveBeenCalledWith(
    "/api/tags",
    expect.objectContaining({ body: JSON.stringify({ name: "React" }) })
  );
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(input).toHaveValue("");
});

test.each([
  ["카테고리 추가", "카테고리 이름을 입력해주세요."],
  ["태그 추가", "태그 이름을 입력해주세요."],
])("%s의 빈 입력도 Enter 제출 시 Zod 메시지로 안내한다", async (name, message) => {
  const user = userEvent.setup();
  render(<AdminTaxonomies categories={props.categories} tags={props.tags} />);
  const form = screen.getByRole("form", { name });
  const input = form.querySelector("input")!;
  await user.click(input);
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(fetch).not.toHaveBeenCalled();
});

test("관리자 추가 폼은 서버 오류 후 빈 입력도 Zod 안내로 바꾼다", async () => {
  const user = userEvent.setup();
  jest.mocked(fetch).mockResolvedValue({
    ok: false,
    status: 500,
    json: async () => ({ code: "INTERNAL_SERVER_ERROR", message: "서버 오류입니다." }),
  } as Response);
  render(<AdminTaxonomies categories={props.categories} tags={props.tags} />);
  const input = screen.getAllByLabelText("이름")[1];
  await user.type(input, "React{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("서버 오류입니다.");
  expect(input).toHaveValue("React");

  await user.clear(input);
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("태그 이름을 입력해주세요.");
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(mockRefresh).not.toHaveBeenCalled();
});
