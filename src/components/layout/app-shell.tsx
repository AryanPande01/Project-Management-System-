"use client";

import { usePathname } from "next/navigation";
import { TopNav } from "./top-nav";
import { RouteProgress } from "./route-progress";

interface ShellUser {
  name: string;
  email: string;
  avatarUrl: string | null;
  isDemo: boolean;
}

/** The authenticated app frame: top navbar + page content (natural scroll). */
export function AppShell({
  user,
  children,
}: {
  user: ShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen flex-col">
      <RouteProgress />
      <TopNav user={user} />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-[1440px] px-3 py-6 sm:px-4 lg:px-6">
          {/* key on pathname replays the reveal animation on each navigation */}
          <div key={pathname} className="reveal">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
