"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const Sheet = DialogPrimitive.Root;
const SheetTrigger = DialogPrimitive.Trigger;
const SheetClose = DialogPrimitive.Close;

const sideClasses = {
  left: "inset-y-0 left-0 h-dvh w-[min(24rem,calc(100vw-1.5rem))] border-r data-ending-style:-translate-x-3 data-starting-style:-translate-x-3",
  right:
    "inset-y-0 right-0 h-dvh w-[min(24rem,calc(100vw-1.5rem))] border-l data-ending-style:translate-x-3 data-starting-style:translate-x-3",
  top: "inset-x-0 top-0 max-h-[85dvh] w-full border-b data-ending-style:-translate-y-3 data-starting-style:-translate-y-3",
  bottom:
    "inset-x-0 bottom-0 max-h-[85dvh] w-full border-t data-ending-style:translate-y-3 data-starting-style:translate-y-3",
} as const;

function SheetContent({
  side = "right",
  className,
  children,
  showCloseButton = true,
  ...props
}: DialogPrimitive.Popup.Props & {
  side?: keyof typeof sideClasses;
  showCloseButton?: boolean;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className="bg-foreground/35 fixed inset-0 z-50 backdrop-blur-[2px] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
      <DialogPrimitive.Popup
        className={cn(
          "bg-popover text-popover-foreground shadow-lifted fixed z-50 flex flex-col gap-6 overflow-y-auto p-6 transition-[opacity,transform] duration-300 outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 sm:p-8",
          sideClasses[side],
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            aria-label="Close panel"
            className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring absolute top-4 right-4 inline-flex size-8 items-center justify-center rounded-full transition-colors focus-visible:ring-2"
          >
            <X aria-hidden="true" size={16} />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn("flex flex-col gap-2 pr-8", className)} {...props} />
  );
}

function SheetTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      className={cn("font-display text-2xl tracking-tight", className)}
      {...props}
    />
  );
}

function SheetDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      className={cn("text-muted-foreground text-sm leading-6", className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
};
