import { cn } from "@/lib/utils";

/** DevHub wordmark + glyph — an isometric cube (your projects, stacked in one hub). */
export function Logo({
  className,
  showText = true,
  size = 28,
}: {
  className?: string;
  showText?: boolean;
  size?: number;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden
      >
        <rect width="32" height="32" rx="8" className="fill-primary" />
        <g
          fill="none"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          className="stroke-primary-foreground"
        >
          <path d="M16 5.5 25.5 11 25.5 21 16 26.5 6.5 21 6.5 11Z" />
          <path d="M16 16 25.5 11" />
          <path d="M16 16 6.5 11" />
          <path d="M16 16 16 26.5" />
        </g>
      </svg>
      {showText && (
        <span className="text-[1.05rem] tracking-tight">
          Dev<span className="text-primary">Hub</span>
        </span>
      )}
    </span>
  );
}
