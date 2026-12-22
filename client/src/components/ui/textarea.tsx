import * as React from "react";
import { cn } from "cn";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "border-input bg-card placeholder:text-muted-foreground/80 hover:border-foreground/35 focus-visible:border-ring focus-visible:ring-ring/25 disabled:bg-muted/60 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-card/60 dark:disabled:bg-input/50 dark:aria-invalid:border-destructive/60 dark:aria-invalid:ring-destructive/35 flex field-sizing-content min-h-28 w-full rounded-xl border px-3.5 py-3 text-sm shadow-[inset_0_1px_0_0_oklch(1_0_0/0.04)] transition-[border-color,box-shadow,background-color] duration-200 outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:ring-3",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
