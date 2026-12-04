import type { Metadata } from "next";
import { Suspense } from "react";

import { SidebarProvider } from "@/components/sidebar-context";
import { SideNav } from "@/components/side-nav";
import { SideNavAccount } from "@/components/side-nav-account";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Strimer — verified student reviews for Indian colleges",
    template: "%s",
  },
  description:
    "Product-style college reviews from verified students and alumni, with Reddit-style communities. No fake reviews, no paid placement.",
};

/**
 * Runs before paint: applies the stored (or system) theme to <html> so the
 * first frame is already correct — no flash of light mode for dark users.
 * Kept dependency-free on purpose (no next-themes).
 */
const THEME_BOOTSTRAP = `(function(){try{var s=localStorage.getItem("strimer-theme");var d=s?s==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;var c=document.documentElement.classList;d?c.add("dark"):c.remove("dark");}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body className="flex min-h-full flex-col">
        <SidebarProvider>
          <Suspense fallback={<div className="h-14 border-b" />}>
            <SiteHeader />
          </Suspense>
          <div className="mx-auto flex w-full max-w-7xl flex-1 items-stretch">
            <Suspense
              fallback={
                <div className="hidden w-56 shrink-0 border-r bg-card lg:block" />
              }
            >
              <SideNav account={<SideNavAccount />} />
            </Suspense>
            <main className="min-w-0 flex-1">{children}</main>
          </div>
          <SiteFooter />
        </SidebarProvider>
      </body>
    </html>
  );
}
