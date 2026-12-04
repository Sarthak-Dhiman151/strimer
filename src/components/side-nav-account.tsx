import Link from "next/link";

import { signOut } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { getOwnProfile } from "@/lib/profile";

/**
 * Profile + sign-out, rendered server-side and passed into the nav drawer.
 * On phones the header drops the handle plate and sign-out (no room next to
 * the search bar), so the drawer is where account actions live.
 */
export async function SideNavAccount() {
  let handle: string | null = null;
  try {
    const profile = await getOwnProfile();
    handle = profile?.handle ?? null;
  } catch {
    // Supabase not configured — signed-out rendering.
  }

  if (!handle) {
    return (
      <Link
        href="/login"
        className="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
      >
        Log in
      </Link>
    );
  }

  return (
    <div className="flex flex-col gap-0.5">
      <Link
        href={`/u/${handle}`}
        className="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
      >
        <span className="truncate">
          <span className="font-medium text-foreground">@{handle}</span>
          <span className="text-xs"> · profile</span>
        </span>
      </Link>
      <form action={signOut}>
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          className="w-full justify-start px-2 text-muted-foreground"
        >
          Sign out
        </Button>
      </form>
    </div>
  );
}
