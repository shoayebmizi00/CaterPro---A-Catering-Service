import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Utensils } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { isLocalUploadUrl } from "@/lib/image-url";
import { formatPrice, isSupportedImageUrl } from "./api";
import type { PublicPackage } from "./types";

export function PackageCard({
  package: packageItem,
}: {
  package: PublicPackage;
}) {
  const image = packageItem.images[0]?.url;

  return (
    <article className="group min-w-0">
      <Link
        href={`/packages/${encodeURIComponent(packageItem.id)}`}
        className="focus-visible:ring-ring block rounded-[1.4rem] outline-none focus-visible:ring-3"
      >
        <div className="bg-brand-forest-soft relative aspect-[4/3] overflow-hidden rounded-[1.4rem]">
          {isSupportedImageUrl(image) ? (
            <Image
              src={image}
              alt={`${packageItem.name} catering`}
              fill
              sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 30vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.035]"
              unoptimized={isLocalUploadUrl(image)}
            />
          ) : (
            <div
              role="img"
              aria-label={`${packageItem.name} catering image unavailable`}
              className="text-brand-forest flex size-full items-center justify-center"
            >
              <Utensils aria-hidden="true" size={32} />
            </div>
          )}
          {packageItem.category && (
            <span className="bg-background/90 text-foreground absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-medium backdrop-blur">
              {packageItem.category.name}
            </span>
          )}
        </div>
        <div className="pt-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-2xl leading-tight tracking-tight">
              {packageItem.name}
            </h3>
            <ArrowUpRight
              aria-hidden="true"
              className="text-muted-foreground mt-1 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              size={18}
            />
          </div>
          <p className="text-muted-foreground mt-2 line-clamp-2 text-sm leading-6">
            {packageItem.description}
          </p>
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <p className="text-foreground font-medium">
              {formatPrice(packageItem.pricePerPerson, packageItem.currency)}
              <span className="text-muted-foreground ml-1 text-xs font-normal">
                / person
              </span>
            </p>
            <p className="text-muted-foreground text-xs">
              From {packageItem.minGuestCount} guests
            </p>
          </div>
          <span
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "mt-4 w-full",
            )}
          >
            View details
          </span>
        </div>
      </Link>
    </article>
  );
}
