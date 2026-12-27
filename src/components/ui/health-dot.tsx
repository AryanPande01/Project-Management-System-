import { cn } from "@/lib/utils";
import { SERVICE_HEALTH } from "@/lib/constants";

/** A pulsing status dot for service health (Healthy/Degraded/Down/Unknown). */
export function HealthDot({
  health,
  className,
  pulse = true,
}: {
  health: keyof typeof SERVICE_HEALTH | string;
  className?: string;
  pulse?: boolean;
}) {
  const meta = SERVICE_HEALTH[health as keyof typeof SERVICE_HEALTH] ?? SERVICE_HEALTH.UNKNOWN;
  const shouldPulse = pulse && (health === "DOWN" || health === "DEGRADED");
  return (
    <span className="relative inline-flex" aria-label={meta.label}>
      <span
        className={cn("inline-block h-2.5 w-2.5 rounded-full", className)}
        style={{ backgroundColor: meta.dot }}
      />
      {shouldPulse && (
        <span
          className="absolute inline-flex h-2.5 w-2.5 rounded-full opacity-60 animate-pulse-dot"
          style={{ backgroundColor: meta.dot }}
        />
      )}
    </span>
  );
}
