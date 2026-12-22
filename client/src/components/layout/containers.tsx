import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ClassNameProps {
  className?: string;
  children: ReactNode;
}

export function PageContainer({ className, children }: ClassNameProps) {
  return (
    <div className={cn("max-w-content mx-auto w-full px-5 sm:px-8", className)}>
      {children}
    </div>
  );
}

export function SectionContainer({ className, children }: ClassNameProps) {
  return <section className={cn("py-section", className)}>{children}</section>;
}

export function DashboardContainer({ className, children }: ClassNameProps) {
  return (
    <main
      id="main-content"
      className={cn(
        "max-w-content mx-auto w-full px-5 py-10 sm:px-8",
        className,
      )}
    >
      {children}
    </main>
  );
}

const gridColumns = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4",
} as const;

export function ResponsiveGrid({
  className,
  children,
  columns = 3,
}: ClassNameProps & { columns?: keyof typeof gridColumns }) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-5 lg:gap-6",
        gridColumns[columns],
        className,
      )}
    >
      {children}
    </div>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  action,
  className,
  titleAs: Title = "h2",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  titleAs?: "h1" | "h2";
}) {
  return (
    <div
      className={cn(
        "mb-9 flex flex-col gap-5 sm:mb-12 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="text-brand-forest inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] uppercase">
            <span
              aria-hidden="true"
              className="bg-brand-terracotta size-1.5 rounded-full"
            />
            {eyebrow}
          </p>
        )}
        <Title className="font-display mt-4 text-[2.05rem] leading-[1.08] tracking-[-0.01em] sm:text-[2.65rem]">
          {title}
        </Title>
        {description && (
          <p className="text-muted-foreground mt-4 max-w-xl text-sm leading-7 sm:text-base">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
