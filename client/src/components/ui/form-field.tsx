import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function FormField({
  id,
  label,
  description,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  description?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={cn("space-y-2", className)}>
      <label className="text-sm font-medium" htmlFor={id}>
        {label}
      </label>
      {children}
      {description && (
        <p
          id={descriptionId}
          className="text-muted-foreground text-xs leading-5"
        >
          {description}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          className="text-destructive text-xs leading-5"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
