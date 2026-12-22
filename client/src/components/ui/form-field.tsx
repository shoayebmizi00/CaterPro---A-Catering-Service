import { Children, cloneElement, isValidElement, type ReactNode } from "react";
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
  const fieldDescriptionIds = [descriptionId, errorId].filter(
    (value): value is string => Boolean(value),
  );

  const controls = Children.map(children, (child) => {
    if (
      !isValidElement<{
        id?: string;
        "aria-describedby"?: string;
      }>(child) ||
      child.props.id !== id
    ) {
      return child;
    }

    const existingDescription =
      child.props["aria-describedby"]?.split(/\s+/).filter(Boolean) ?? [];
    const describedBy = Array.from(
      new Set([...existingDescription, ...fieldDescriptionIds]),
    ).join(" ");

    return cloneElement(child, {
      "aria-describedby": describedBy || undefined,
    });
  });

  return (
    <div className={cn("space-y-2.5", className)}>
      <label
        className="text-foreground text-[13px] leading-5 font-medium"
        htmlFor={id}
      >
        {label}
      </label>
      {controls}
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
          className="bg-destructive/8 text-destructive rounded-lg px-2.5 py-1.5 text-xs leading-5"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
