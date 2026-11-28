import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import Navbar from "@/components/navbar/Navbar";

jest.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated" }),
  signOut: jest.fn(),
}));
jest.mock("@/components/visitorTracker/visitorTracker", () => () => null);
jest.mock("@/components/themeToggle/ThemeToggle", () => () => null);

function scrollTo(y: number) {
  Object.defineProperty(window, "scrollY", { configurable: true, value: y });
  fireEvent.scroll(window);
}
function navbar() {
  return screen.getByRole("link", { name: "zindozang" }).parentElement!.parentElement!;
}
beforeEach(() => scrollTo(0));
afterEach(() => scrollTo(0));

test("아래로 스크롤하면 숨기고 위로 스크롤하거나 상단으로 돌아오면 보여준다", () => {
  render(<Navbar />);
  scrollTo(50);
  expect(navbar()).not.toHaveClass("hidden");
  scrollTo(150);
  expect(navbar()).toHaveClass("hidden");
  scrollTo(147);
  expect(navbar()).toHaveClass("hidden");
  scrollTo(130);
  expect(navbar()).not.toHaveClass("hidden");
  scrollTo(200);
  expect(navbar()).toHaveClass("hidden");
  scrollTo(0);
  expect(navbar()).not.toHaveClass("hidden");
});
test("모바일 메뉴가 열린 동안에는 스크롤해도 메뉴를 숨기지 않는다", () => {
  render(<Navbar />);
  fireEvent.click(screen.getByRole("button", { name: "메뉴 열기" }));
  scrollTo(200);
  expect(navbar()).not.toHaveClass("hidden");
  expect(screen.getByRole("navigation", { name: "모바일 메뉴" })).toBeInTheDocument();
});
test("키보드로 메뉴에 접근하면 숨겨진 네브바를 다시 보여준다", () => {
  render(<Navbar />);
  scrollTo(200);
  expect(navbar()).toHaveClass("hidden");
  fireEvent.focus(screen.getByRole("link", { name: "Blog" }));
  expect(navbar()).not.toHaveClass("hidden");
});
