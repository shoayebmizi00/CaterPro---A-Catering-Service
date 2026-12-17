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
        "border-border bg-card/60 rounded-card flex flex-col items-center border border-dashed px-6 py-12 text-center",
        className,
      )}
    >
      <div className="bg-brand-forest-soft text-brand-forest flex size-12 items-center justify-center rounded-full">
        {icon ?? <Inbox aria-hidden="true" size={20} />}
      </div>
      <h3 className="mt-4 font-medium">{title}</h3>
      <p className="text-muted-foreground mt-1 max-w-md text-sm leading-6">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </section>
  );
}
