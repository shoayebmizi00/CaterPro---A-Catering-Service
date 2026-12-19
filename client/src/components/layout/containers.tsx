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
        "mb-8 flex flex-col gap-5 sm:mb-10 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
            {eyebrow}
          </p>
        )}
        <Title className="font-display mt-3 text-3xl leading-tight tracking-tight sm:text-4xl">
          {title}
        </Title>
        {description && (
          <p className="text-muted-foreground mt-3 max-w-xl text-sm leading-6 sm:text-base">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
