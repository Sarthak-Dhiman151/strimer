"use client";

import { Menu } from "lucide-react";

import { useSidebar } from "@/components/sidebar-context";

/**
 * Hamburger in the top bar — opens the navigation drawer on mobile/tablet
 * (<lg). On desktop the rail has its own collapse toggle, so this button is
 * hidden there.
 */
export function SidebarTrigger() {
  const { openMobile } = useSidebar();
  return (
    <button
      type="button"
      onClick={openMobile}
      aria-label="Open navigation"
      aria-haspopup="true"
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
    >
      <Menu className="size-4" aria-hidden />
    </button>
  );
}
