"use client";

import { Moon, Sun } from "lucide-react";

/**
 * Light/dark toggle. The initial class on <html> is set by the inline
 * bootstrap script in the root layout (localStorage → system preference) so
 * there is no flash of the wrong theme; the icon swap is pure CSS
 * (`dark:` variants) so server and client render identically.
 */
export function ThemeToggle() {
  function toggle() {
    const dark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("strimer-theme", dark ? "dark" : "light");
    } catch {
      // private mode / storage disabled — the class still applies for now
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle dark mode"
      title="Toggle dark mode"
      className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Sun className="size-4 dark:hidden" aria-hidden />
      <Moon className="hidden size-4 dark:block" aria-hidden />
    </button>
  );
}
