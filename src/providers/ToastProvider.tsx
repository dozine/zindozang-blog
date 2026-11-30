"use client";

import { useContext } from "react";
import { Toaster } from "sonner";
import { ThemeContext } from "@/context/ThemeContext";

export default function ToastProvider() {
  const { theme } = useContext(ThemeContext);
  return (
    <Toaster
      theme={theme === "dark" ? "dark" : "light"}
      position="bottom-center"
      duration={4000}
      closeButton
    />
  );
}
