import { cn } from "@/lib/utils";
import { SERVICE_HEALTH } from "@/lib/constants";

/**
 * Compact pill showing a project's live deployment status (feature B1). Maps the
 * reused ServiceHealth values to developer-facing labels:
 *   HEALTHY -> Live · DEGRADED -> Slow · DOWN -> Down · UNKNOWN -> Not checked
 */

const LABELS: Record<string, string> = {
  HEALTHY: "Live",
  DEGRADED: "Slow",
  DOWN: "Down",
  UNKNOWN: "Not checked",
};

export function LiveBadge({
  status,
  responseMs,
  className,
}: {
  status: string;
  responseMs?: number | null;
  className?: string;
}) {
  const meta = SERVICE_HEALTH[status as keyof typeof SERVICE_HEALTH] ?? SERVICE_HEALTH.UNKNOWN;
  const label = LABELS[status] ?? "Not checked";
  const title =
    responseMs != null && (status === "HEALTHY" || status === "DEGRADED")
      ? `${label} · ${responseMs}ms`
      : label;
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        className,
      )}
    >
      <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.dot }} />
      {label}
    </span>
  );
}
