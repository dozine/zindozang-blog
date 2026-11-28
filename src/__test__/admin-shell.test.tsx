import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import AdminShell from "@/app/admin/AdminShell";

jest.mock("next/navigation", () => ({ usePathname: () => "/admin/stats" }));
jest.mock("@/components/themeToggle/ThemeToggle", () => () => null);
jest.mock("@/components/navbar/navbar.module.css", () => ({ logo: "logo" }));

test("현재 화면을 표시하고 별도 관리 화면으로 연결한다", () => {
  render(
    <AdminShell>
      <h1>통계</h1>
    </AdminShell>
  );
  expect(screen.getByRole("link", { name: "통계" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "포스트 관리" })).toHaveAttribute("href", "/admin/posts");
  expect(screen.getByRole("link", { name: "카테고리·태그" })).toHaveAttribute(
    "href",
    "/admin/taxonomies"
  );
});
test("작은 화면의 메뉴를 열고 Escape나 메뉴 선택으로 닫는다", () => {
  render(<AdminShell>본문</AdminShell>);
  const toggle = screen.getByRole("button", { name: "메뉴 열기" });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  fireEvent.keyDown(toggle, { key: "Escape" });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(toggle).toHaveFocus();
  fireEvent.click(toggle);
  fireEvent.click(screen.getAllByRole("link", { name: "포스트 관리" }).at(-1)!);
  expect(toggle).toHaveAttribute("aria-expanded", "false");
});
