"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiGrid, FiFileText, FiBarChart2, FiFolder, FiHome } from "react-icons/fi";
import ThemeToggle from "@/components/themeToggle/ThemeToggle";
import navbarStyles from "@/components/navbar/navbar.module.css";
import styles from "./admin.module.css";

const links = [
  { href: "/admin", label: "대시보드", icon: FiGrid },
  { href: "/admin/posts", label: "포스트 관리", icon: FiFileText },
  { href: "/admin/stats", label: "통계", icon: FiBarChart2 },
  { href: "/admin/taxonomies", label: "카테고리·태그", icon: FiFolder },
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
          <div className={`${navbarStyles.links} ${styles.mobileLinks}`}>
            <button
              type="button"
              ref={toggle}
              className={`${navbarStyles.burger} ${styles.menuToggle}`}
              aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
              aria-expanded={open}
              aria-controls="admin-mobile-navigation"
              onClick={() => setOpen(!open)}
            >
              <span className={navbarStyles.line} />
              <span className={navbarStyles.line} />
              <span className={navbarStyles.line} />
            </button>
            {open && (
              <nav
                id="admin-mobile-navigation"
                className={`${navbarStyles.responsiveMenu} ${styles.mobileMenu}`}
                aria-label="모바일 메뉴"
              >
                {links.map(({ href, label }) => (
                  <Link
                    key={href}
                    href={href}
                    className={navbarStyles.burgerLink}
                    aria-current={pathname === href ? "page" : undefined}
                    onClick={closeMenu}
                  >
                    {label}
                  </Link>
                ))}
                <Link href="/" className={navbarStyles.burgerLink} onClick={closeMenu}>
                  블로그 보기
                </Link>
                <div className={`${navbarStyles.mobileTheme} ${styles.mobileTheme}`}>
                  <span>화면 테마</span>
                  <ThemeToggle />
                </div>
              </nav>
            )}
          </div>
        </div>
        <div id="admin-navigation" className={styles.navigation}>
          <div>
            <p className={styles.navigationLabel}>WORKSPACE</p>
            <nav aria-label="관리자 메뉴">
              {links.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={pathname === href ? "page" : undefined}
                  onClick={closeMenu}
                >
                  <Icon aria-hidden="true" />
                  {label}
                </Link>
              ))}
            </nav>
          </div>
          <div className={styles.sidebarBottom}>
            <Link href="/" className={styles.backLink}>
              <FiHome aria-hidden="true" />
              블로그 보기
            </Link>
            <div className={styles.themeSetting}>
              <span>다크 모드</span>
              <ThemeToggle variant="switch" />
            </div>
          </div>
        </div>
      </aside>
      <main key={pathname} className={styles.main}>
        {children}
      </main>
    </div>
  );
}
