import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AdminDashboard from "@/app/admin/AdminDashboard";

const mockRefresh = jest.fn();
const mockInvalidate = jest.fn().mockResolvedValue(undefined);
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidate }),
}));
jest.mock("@/components/themeToggle/ThemeToggle", () => () => null);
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
const originalFetch = global.fetch;
beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn();
});
afterAll(() => {
  global.fetch = originalFetch;
});
test("초안 편집기를 연결하고 확인 후에만 버전을 포함해 삭제한다", async () => {
  jest.mocked(fetch).mockResolvedValue({ ok: true } as Response);
  render(<AdminDashboard {...props} view="posts" />);
  expect(screen.getByRole("link", { name: "이어쓰기" })).toHaveAttribute(
    "href",
    "/write?draft=draft-1"
  );
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "삭제 확인" }));
  await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  expect(fetch).toHaveBeenCalledWith(
    "/api/drafts/draft-1",
    expect.objectContaining({
      method: "DELETE",
      body: JSON.stringify({ updatedAt: props.posts[0].updatedAt }),
    })
  );
});
test("삭제 취소는 서버에 요청하지 않는다", () => {
  render(<AdminDashboard {...props} view="taxonomies" />);
  fireEvent.click(screen.getByRole("button", { name: "개발 카테고리 삭제" }));
  expect(screen.getByText(/미분류로 이동/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  expect(fetch).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "삭제 확인" })).not.toBeInTheDocument();
});
test("태그 추가 실패 시 오류와 입력을 유지한다", async () => {
  jest.mocked(fetch).mockResolvedValue({
    ok: false,
    text: async () => JSON.stringify({ message: "이미 존재하는 태그 이름입니다." }),
  } as Response);
  render(<AdminDashboard {...props} view="taxonomies" />);
  const input = screen.getAllByLabelText("이름")[1];
  fireEvent.change(input, { target: { value: "React" } });
  fireEvent.click(screen.getByRole("button", { name: "태그 추가" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("이미 존재하는 태그 이름입니다.");
  expect(input).toHaveValue("React");
  expect(mockRefresh).not.toHaveBeenCalled();
});

test("포스트 관리 화면은 분류 관리 폼을 표시하지 않고 전용 주소로 검색한다", () => {
  render(<AdminDashboard {...props} view="posts" />);
  expect(screen.queryByRole("button", { name: "태그 추가" })).not.toBeInTheDocument();
  expect(screen.getByRole("searchbox").closest("form")).toHaveAttribute("action", "/admin/posts");
});
