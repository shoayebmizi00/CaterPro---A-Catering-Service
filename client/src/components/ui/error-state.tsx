import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export function ErrorState({
  title = "We couldn’t load this",
  description,
  action,
  className,
}: {
  title?: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "border-brand-burgundy/25 bg-brand-burgundy/5 rounded-card border p-5 sm:p-6",
        className,
      )}
      role="alert"
    >
      <div className="flex gap-3">
        <CircleAlert
          aria-hidden="true"
          className="text-brand-burgundy mt-0.5 shrink-0"
          size={19}
        />
        <div>
          <h3 className="font-medium">{title}</h3>
          <p className="text-muted-foreground mt-1 text-sm leading-6">
            {description}
          </p>
          {action && <div className="mt-4">{action}</div>}
        </div>
      </div>
    </section>
  );
}
