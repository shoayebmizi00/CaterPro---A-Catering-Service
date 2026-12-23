import Image from "next/image";
import { cn } from "@/lib/utils";

export const BRAND_LOGO_SRC = "/caterpro-logo.jpg";

export function BrandLogo({
  alt = "CaterPro logo",
  className,
  priority = false,
  sizes = "96px",
}: {
  alt?: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  return (
    <Image
      src={BRAND_LOGO_SRC}
      alt={alt}
      width={731}
      height={419}
      priority={priority}
      sizes={sizes}
      className={cn(
        "bg-brand-gold size-10 shrink-0 rounded-full object-cover",
        className,
      )}
    />
  );
}
