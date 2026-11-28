"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/themeToggle/ThemeToggle";
import navbarStyles from "@/components/navbar/navbar.module.css";
import styles from "./admin.module.css";

const links = [
  { href: "/admin", label: "대시보드" },
  { href: "/admin/posts", label: "글 관리" },
  { href: "/admin/stats", label: "통계" },
  { href: "/admin/taxonomies", label: "카테고리·태그" },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  function closeMenu() {
    setOpen(false);
    toggle.current?.focus();
  }
  return (
    <div className={styles.shell}>
      <aside
        className={styles.sidebar}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) closeMenu();
        }}
      >
        <div className={styles.sidebarHeader}>
          <Link href="/" className={`${navbarStyles.logo} ${styles.brand}`}>
            zindozang<span>ADMINISTRATION</span>
          </Link>
          <button
            ref={toggle}
            className={styles.menuToggle}
            aria-expanded={open}
            aria-controls="admin-navigation"
            onClick={() => setOpen(!open)}
          >
            {open ? "메뉴 닫기" : "메뉴 열기"}
          </button>
        </div>
        <div
          id="admin-navigation"
          className={`${styles.navigation} ${open ? styles.navigationOpen : ""}`}
        >
          <nav aria-label="관리자 메뉴">
            {links.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                onClick={closeMenu}
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className={styles.sidebarBottom}>
            <Link href="/">블로그 보기</Link>
            <ThemeToggle />
          </div>
        </div>
      </aside>
      <main key={pathname} className={styles.main}>
        {children}
      </main>
    </div>
  );
}
