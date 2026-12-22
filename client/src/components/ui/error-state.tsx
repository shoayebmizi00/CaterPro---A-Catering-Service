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
        "border-brand-burgundy/25 bg-brand-burgundy/[0.045] rounded-card border border-l-4 p-5 sm:p-6",
        className,
      )}
      role="alert"
    >
      <div className="flex gap-3.5">
        <span className="bg-brand-burgundy/10 text-brand-burgundy flex size-9 shrink-0 items-center justify-center rounded-full">
          <CircleAlert aria-hidden="true" size={18} />
        </span>
        <div>
          <h3 className="leading-6 font-semibold">{title}</h3>
          <p className="text-muted-foreground mt-1 text-sm leading-6">
            {description}
          </p>
          {action && <div className="mt-4">{action}</div>}
        </div>
      </div>
    </section>
  );
}
