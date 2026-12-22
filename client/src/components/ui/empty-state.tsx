import type { ReactNode } from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "border-border bg-card/70 rounded-card relative flex flex-col items-center overflow-hidden border border-dashed px-6 py-14 text-center",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="via-brand-gold/60 pointer-events-none absolute inset-x-10 top-0 h-px bg-linear-to-r from-transparent to-transparent"
      />
      <div className="bg-brand-forest-soft text-brand-forest ring-border/60 flex size-13 items-center justify-center rounded-full ring-1">
        {icon ?? <Inbox aria-hidden="true" size={21} />}
      </div>
      <h3 className="font-display mt-5 text-2xl leading-tight tracking-tight">
        {title}
      </h3>
      <p className="text-muted-foreground mt-2 max-w-md text-sm leading-6">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </section>
  );
}
