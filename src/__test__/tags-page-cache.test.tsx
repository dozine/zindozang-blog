import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import TagList from "@/components/tagList/TagList";
import { tagQueryKeys } from "@/queries/tag";

jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "unauthenticated" }) }));
const mockPush = jest.fn();
const mockSearchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: jest.fn() }),
  useSearchParams: () => mockSearchParams,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockSearchParams.forEach((_value, key) => mockSearchParams.delete(key));
});

test("태그 캐시가 바뀌면 태그 페이지도 갱신된다", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000, retry: false } },
  });
  const allTags = [{ id: "1", name: "React", _count: { posts: 1 } }];
  render(
    <QueryClientProvider client={client}>
      <TagList initialTags={allTags} selectedTags={[]} />
    </QueryClientProvider>
  );
  expect(screen.getByRole("button", { name: "React (1)" })).toBeTruthy();
  act(() =>
    client.setQueryData(tagQueryKeys.all, [{ id: "2", name: "Next", _count: { posts: 2 } }])
  );
  await waitFor(() => expect(screen.queryByRole("button", { name: "React (1)" })).toBeNull());
  expect(screen.getByRole("button", { name: "Next (2)" })).toBeTruthy();
});

test.each([
  ["Next", "/tags?tags=React.Next&page=1&cat=tech"],
  ["React", "/tags?page=1&cat=tech"],
])("%s 클릭 시 태그를 선택·해제하고 첫 페이지로 이동한다", (name, expectedUrl) => {
  mockSearchParams.set("tags", "React");
  mockSearchParams.set("page", "3");
  mockSearchParams.set("cat", "tech");
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000, retry: false } },
  });
  const tags = [
    { id: "1", name: "React", _count: { posts: 1 } },
    { id: "2", name: "Next", _count: { posts: 2 } },
  ];
  render(
    <QueryClientProvider client={client}>
      <TagList initialTags={tags} selectedTags={["React"]} />
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name} `) }));
  expect(mockPush).toHaveBeenCalledWith(expectedUrl);
});
