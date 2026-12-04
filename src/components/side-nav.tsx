"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import {
  BadgeCheck,
  Building2,
  ChevronsLeft,
  ChevronsRight,
  HelpCircle,
  Home,
  MessagesSquare,
  Star,
  X,
  type LucideIcon,
} from "lucide-react";

import { useSidebar } from "@/components/sidebar-context";

type NavItem = { href: string; label: string; icon: LucideIcon };

const PRIMARY: NavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/colleges", label: "All colleges", icon: Building2 },
  { href: "/reviews", label: "Reviews", icon: Star },
  { href: "/questions", label: "Questions", icon: HelpCircle },
  { href: "/community", label: "Community", icon: MessagesSquare },
];

const SECONDARY: NavItem[] = [
  { href: "/verify", label: "Get verified", icon: BadgeCheck },
];

const SECTION_LABEL =
  "px-2 pb-1 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

function NavLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active =
    item.href === "/"
      ? pathname === "/"
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={`flex items-center gap-3 rounded-md px-2 py-1.5 text-sm transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        collapsed ? "justify-center px-0" : ""
      } ${
        active
          ? "bg-accent font-medium text-foreground shadow-[inset_2px_0_0_0_var(--primary)]"
          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
      }`}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className={collapsed ? "sr-only" : "truncate"}>{item.label}</span>
    </Link>
  );
}

function NavList({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <>
      {!collapsed ? <p className={SECTION_LABEL}>Explore</p> : null}
      <nav aria-label="Site" className="flex flex-col gap-0.5">
        {PRIMARY.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
      <div
        aria-hidden
        className={`my-2 border-t ${collapsed ? "mx-2" : "mx-1"}`}
      />
      <nav aria-label="Account" className="flex flex-col gap-0.5">
        {SECONDARY.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
    </>
  );
}

/**
 * Collapsible site navigation. Desktop (≥lg): a sticky rail that collapses
 * to an icon strip. Mobile/tablet: a slide-in drawer opened by the header
 * hamburger, with a click-away backdrop.
 */
export function SideNav({
  account,
}: {
  /** Server-rendered account block (profile + sign-out) for the drawer. */
  account?: ReactNode;
}) {
  const { desktopOpen, toggleDesktop, mobileOpen, closeMobile } = useSidebar();

  return (
    <>
      {/* Desktop rail */}
      <aside
        className={`sticky top-14 hidden h-[calc(100dvh-3.5rem)] shrink-0 flex-col border-r bg-card py-3 transition-[width] lg:flex ${
          desktopOpen ? "w-56" : "w-14"
        }`}
      >
        <div
          className={`flex flex-col gap-0.5 ${desktopOpen ? "px-2" : "px-1"}`}
        >
          <NavList collapsed={!desktopOpen} />
        </div>
        <button
          type="button"
          onClick={toggleDesktop}
          aria-label={desktopOpen ? "Collapse navigation" : "Expand navigation"}
          aria-expanded={desktopOpen}
          className={`mt-auto inline-flex items-center gap-3 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors outline-none hover:bg-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring ${
            desktopOpen ? "mx-2" : "mx-1 justify-center"
          }`}
        >
          {desktopOpen ? (
            <>
              <ChevronsLeft className="size-4 shrink-0" aria-hidden />
              <span>Collapse</span>
            </>
          ) : (
            <ChevronsRight className="size-4" aria-hidden />
          )}
        </button>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={closeMobile}
            className="absolute inset-0 bg-foreground/50"
          />
          <div className="absolute inset-y-0 left-0 flex w-64 flex-col border-r bg-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between pb-2">
              <span className="text-[15px] font-bold tracking-tight">
                Strimer
              </span>
              <button
                type="button"
                onClick={closeMobile}
                aria-label="Close navigation"
                data-testid="sidebar-close"
                className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <div className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
              <NavList collapsed={false} onNavigate={closeMobile} />
            </div>
            {account ? (
              <div className="mt-2 border-t pt-2">
                <div onClick={closeMobile}>{account}</div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
