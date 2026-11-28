"use client";

import Image from "next/image";
import styles from "./themeToggle.module.css";
import { useContext } from "react";
import { ThemeContext } from "@/context/ThemeContext";

const ThemeToggle = ({ variant = "button" }: { variant?: "button" | "switch" }) => {
  const { toggle, theme } = useContext(ThemeContext);
  const claudeOrange: string = "#f9a03f";
  if (variant === "switch") {
    return (
      <button
        type="button"
        className={`${styles.button} ${styles.switch}`}
        role="switch"
        aria-checked={theme === "dark"}
        aria-label="다크 모드"
        onClick={toggle}
      >
        <span className={styles.thumb} aria-hidden="true">
          <Image src={theme === "dark" ? "/moon.png" : "/sun.png"} alt="" width={16} height={16} />
        </span>
      </button>
    );
  }
  return (
    <button
      className={styles.button}
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      style={{
        borderColor: claudeOrange,
        color: theme === "dark" ? claudeOrange : "#333",
      }}
    >
      <span className={styles.icon}>
        {theme === "dark" ? (
          <Image src="/moon.png" alt="Light mode" width={20} height={20} />
        ) : (
          <Image src="/sun.png" alt="Dark mode" width={20} height={20} />
        )}
      </span>
      <span className={styles.text}>{theme === "dark"}</span>
    </button>
  );
};

export default ThemeToggle;
