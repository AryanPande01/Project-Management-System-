import { cn } from "@/lib/utils";

/** Loading placeholder block. */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  // `shimmer` adds a soft sweeping highlight (see globals.css) for a more
  // polished loading state than a plain pulse.
  return <div className={cn("shimmer rounded-md bg-muted", className)} {...props} />;
}

export { Skeleton };
