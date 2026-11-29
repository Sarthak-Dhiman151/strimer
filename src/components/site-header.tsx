import Link from "next/link";

import { Bell, GraduationCap } from "lucide-react";

import { signOut } from "@/app/login/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { getUnreadNotificationCount } from "@/lib/notifications";
import { getOwnProfile } from "@/lib/profile";
import { ThemeToggle } from "@/components/theme-toggle";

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
    <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-4">
        <div className="flex min-w-0 items-center gap-1">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-md pr-2 font-bold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="size-5" aria-hidden />
            </span>
            <span className="text-lg">Strimer</span>
          </Link>
          <nav
            aria-label="Primary"
            className="ml-2 hidden items-center gap-0.5 sm:flex"
          >
            <Link
              href="/colleges"
              className={buttonVariants({
                variant: "ghost",
                size: "sm",
                className: "text-muted-foreground hover:text-foreground",
              })}
            >
              Colleges
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          {handle ? (
            <>
              {moderator ? (
                <Link
                  href="/admin"
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  <span className="sm:hidden">Admin</span>
                  <span className="hidden sm:inline">Moderation</span>
                </Link>
              ) : null}
              <Link
                href="/notifications"
                aria-label={
                  unread > 0
                    ? `Notifications, ${unread} unread`
                    : "Notifications"
                }
                className={buttonVariants({
                  variant: "ghost",
                  size: "sm",
                  className: "relative px-2",
                })}
              >
                <Bell className="size-4" aria-hidden />
                {unread > 0 ? (
                  <span className="absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-bold text-primary-foreground">
                    {unread > 9 ? "9+" : unread}
                  </span>
                ) : null}
              </Link>
              <Link
                href="/verify"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <span className="sm:hidden">Verify</span>
                <span className="hidden sm:inline">Get verified</span>
              </Link>
              <Link
                href={`/u/${handle}`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                @{handle}
              </Link>
              <form action={signOut}>
                <Button type="submit" variant="ghost" size="sm">
                  <span className="sm:hidden">Exit</span>
                  <span className="hidden sm:inline">Sign out</span>
                </Button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/colleges"
                className={buttonVariants({
                  variant: "ghost",
                  size: "sm",
                  className: "sm:hidden",
                })}
              >
                Colleges
              </Link>
              <Link href="/login" className={buttonVariants({ size: "sm" })}>
                Log in
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
