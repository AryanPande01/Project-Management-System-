"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * A slim top progress bar that flashes briefly on every route change — a subtle,
 * professional "something is loading" cue. Respects reduced-motion via CSS.
 */
export function RouteProgress() {
  const pathname = usePathname();
  const [active, setActive] = React.useState(false);

  React.useEffect(() => {
    setActive(true);
    const t = setTimeout(() => setActive(false), 650);
    return () => clearTimeout(t);
  }, [pathname]);

  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden transition-opacity duration-300",
        active ? "opacity-100" : "opacity-0",
      )}
    >
      <div className="h-full w-2/5 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary)/0.6)] animate-progress" />
    </div>
  );
}
