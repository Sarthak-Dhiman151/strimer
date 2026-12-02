"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type SidebarState = {
  /** Desktop rail expanded (≥lg). Defaults to open; persisted locally. */
  desktopOpen: boolean;
  toggleDesktop: () => void;
  /** Mobile drawer (<lg) visibility. */
  mobileOpen: boolean;
  openMobile: () => void;
  closeMobile: () => void;
};

const SidebarContext = createContext<SidebarState | null>(null);

const STORAGE_KEY = "strimer-sidebar";

/**
 * Client state for the collapsible navigation sidebar. The root layout is a
 * server component, so the provider wraps it there and the header trigger +
 * nav rail consume the same context. The persisted desktop preference is
 * restored after mount (SSR renders the open rail; a collapsed preference
 * applies one frame later — same trade-off the theme bootstrap avoids with
 * its pre-paint script, accepted here for a navigation rail).
 */
export function SidebarProvider({ children }: { children: ReactNode }) {
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "collapsed") {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot restore of the persisted rail preference; runs once on mount, no loop
        setDesktopOpen(false);
      }
    } catch {
      // private mode — default to open
    }
  }, []);

  const value = useMemo<SidebarState>(
    () => ({
      desktopOpen,
      toggleDesktop: () =>
        setDesktopOpen((open) => {
          try {
            localStorage.setItem(STORAGE_KEY, open ? "collapsed" : "open");
          } catch {
            // private mode — preference just won't persist
          }
          return !open;
        }),
      mobileOpen,
      openMobile: () => setMobileOpen(true),
      closeMobile: () => setMobileOpen(false),
    }),
    [desktopOpen, mobileOpen],
  );

  return (
    <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>
  );
}

export function useSidebar(): SidebarState {
  const ctx = useContext(SidebarContext);
  if (!ctx) throw new Error("useSidebar must be used inside SidebarProvider");
  return ctx;
}
