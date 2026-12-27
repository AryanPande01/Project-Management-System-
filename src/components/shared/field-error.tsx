import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Consistent inline error text for forms. Renders nothing when there's no
 * message, so you can drop it under any field: <FieldError>{errors.email}</FieldError>
 */
export function FieldError({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className={cn(
        "mt-1.5 flex items-start gap-1.5 text-xs font-medium text-destructive",
        className,
      )}
    >
      <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
