import Link from "next/link";

import { Bell, Search } from "lucide-react";

import { signOut } from "@/app/login/actions";
import { SidebarTrigger } from "@/components/sidebar-trigger";
import { Button, buttonVariants } from "@/components/ui/button";
import { getUnreadNotificationCount } from "@/lib/notifications";
import { getOwnProfile } from "@/lib/profile";
import { ThemeToggle } from "@/components/theme-toggle";

const NAV_LINK =
  "text-sm text-muted-foreground underline-offset-[6px] transition-colors hover:text-foreground hover:decoration-primary/60 hover:underline";

export async function SiteHeader() {
  let handle: string | null = null;
  let unread = 0;
  let moderator = false;
  try {
    const profile = await getOwnProfile();
    handle = profile?.handle ?? null;
    if (handle) unread = await getUnreadNotificationCount();
    moderator = profile?.role === "moderator" || profile?.role === "admin";
  } catch {
    // Supabase not configured (fresh clone / preview) — render signed-out state.
  }

  return (
    <header className="sticky top-0 z-20 border-b bg-background">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-2 px-4 sm:gap-3">
        <SidebarTrigger />
        <Link
          href="/"
          className="flex shrink-0 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="text-[21px] leading-none font-bold tracking-tight">
            Strimer
          </span>
        </Link>
        {/* Site-wide college search — a plain GET form, works without JS */}
        <form
          method="get"
          action="/colleges"
          role="search"
          className="flex min-w-0 flex-1 items-center justify-center px-1 sm:px-3"
        >
          <div className="relative w-full max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              type="search"
              name="q"
              placeholder="Search colleges…"
              aria-label="Search colleges"
              className="h-9 w-full rounded-md border border-input bg-card pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            />
          </div>
        </form>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <ThemeToggle />
          {handle ? (
            <>
              {moderator ? (
                <Link href="/admin" className={`${NAV_LINK} hidden sm:inline`}>
                  Moderation
                </Link>
              ) : null}
              <Link
                href="/notifications"
                aria-label={
                  unread > 0
                    ? `Notifications, ${unread} unread`
                    : "Notifications"
                }
                className="relative inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Bell className="size-4" aria-hidden />
                {unread > 0 ? (
                  <span className="absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-sm bg-primary px-1 text-[10px] leading-none font-bold text-primary-foreground tabular-nums">
                    {unread > 9 ? "9+" : unread}
                  </span>
                ) : null}
              </Link>
              <Link
                href={`/u/${handle}`}
                className="rounded-md border px-2 py-1 text-xs font-medium tabular-nums transition-colors outline-none hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring"
              >
                @{handle}
              </Link>
              <form action={signOut}>
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  className="hidden text-muted-foreground sm:inline-flex"
                >
                  Sign out
                </Button>
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground sm:hidden"
                >
                  Exit
                </Button>
              </form>
            </>
          ) : (
            <Link href="/login" className={buttonVariants({ size: "sm" })}>
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
