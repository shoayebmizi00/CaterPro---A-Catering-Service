import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function NativeSelect({
  className,
  ...props
}: ComponentProps<"select">) {
  return (
    <select
      data-slot="native-select"
      className={cn(
        "border-input bg-card text-foreground placeholder:text-muted-foreground/80 hover:border-foreground/35 focus-visible:border-ring focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-card/60 dark:aria-invalid:border-destructive/60 dark:aria-invalid:ring-destructive/35 h-11 w-full min-w-0 rounded-xl border px-3.5 pr-9 text-sm transition-[border-color,box-shadow,background-color] duration-200 outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:ring-3",
        className,
      )}
      {...props}
    />
  );
}
