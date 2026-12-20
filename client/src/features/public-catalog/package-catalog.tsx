"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  PageContainer,
  ResponsiveGrid,
  SectionHeader,
} from "@/components/layout/containers";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { fetchPublicCategories, fetchPublicPackages, getPageMeta } from "./api";
import { PackageCard } from "./package-card";

function packageSkeletons() {
  return (
    <ResponsiveGrid columns={3}>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="space-y-4">
          <Skeleton className="aspect-[4/3] rounded-[1.4rem]" />
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ))}
    </ResponsiveGrid>
  );
}

export function PackageCatalog({ embedded = false }: { embedded?: boolean }) {
  const searchParams = useSearchParams();
  const searchString = searchParams.toString();
  return (
    <PackageCatalogView
      key={searchString}
      searchString={searchString}
      embedded={embedded}
    />
  );
}

function PackageCatalogView({
  searchString,
  embedded,
}: {
  searchString: string;
  embedded: boolean;
}) {
  const router = useRouter();
  const basePath = embedded ? "/dashboard/customer/packages" : "/packages";
  const searchParams = new URLSearchParams(searchString);
  const searchFromUrl = searchParams.get("q") ?? "";
  const [search, setSearch] = useState(searchFromUrl);
  const [categoryId, setCategoryId] = useState(
    searchParams.get("categoryId") ?? "",
  );
  const [minimumPrice, setMinimumPrice] = useState(
    searchParams.get("minPrice") ?? "",
  );
  const [maximumPrice, setMaximumPrice] = useState(
    searchParams.get("maxPrice") ?? "",
  );
  const [sort, setSort] = useState(searchParams.get("sort") ?? "featured");
  const [priceRangeError, setPriceRangeError] = useState("");

  useEffect(() => {
    const query = search.trim();
    if (query === searchFromUrl) return;

    const timeoutId = window.setTimeout(() => {
      const params = new URLSearchParams(searchString);
      if (query) {
        params.set("q", query);
      } else {
        params.delete("q");
      }
      params.set("page", "1");
      if (!params.has("limit")) params.set("limit", "12");
      if (!params.has("sort")) params.set("sort", "featured");
      router.replace(`${basePath}?${params.toString()}`, { scroll: false });
    }, 350);

    return () => window.clearTimeout(timeoutId);
  }, [basePath, router, search, searchFromUrl, searchString]);

  const categoryQuery = useQuery({
    queryKey: ["public-categories"],
    queryFn: ({ signal }) => fetchPublicCategories(signal),
  });
  const packagesQuery = useQuery({
    queryKey: ["public-packages", searchString],
    queryFn: ({ signal }) =>
      fetchPublicPackages(
        searchString || "page=1&limit=12&sort=featured",
        signal,
      ),
  });
  const pageMeta = packagesQuery.data
    ? getPageMeta(packagesQuery.data.meta)
    : undefined;

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      minimumPrice &&
      maximumPrice &&
      Number(minimumPrice) > Number(maximumPrice)
    ) {
      setPriceRangeError("Maximum price must be at least the minimum price.");
      return;
    }

    setPriceRangeError("");
    const params = new URLSearchParams();
    const query = search.trim();

    if (query) params.set("q", query);
    if (categoryId) params.set("categoryId", categoryId);
    if (minimumPrice) params.set("minPrice", minimumPrice);
    if (maximumPrice) params.set("maxPrice", maximumPrice);

    params.set("sort", sort);
    params.set("page", "1");
    params.set("limit", "12");
    router.push(`${basePath}?${params.toString()}`, { scroll: false });
  }

  function changePage(page: number) {
    const params = new URLSearchParams(searchString);
    params.set("page", String(page));
    if (!params.has("limit")) params.set("limit", "12");
    if (!params.has("sort")) params.set("sort", "featured");
    router.push(`${basePath}?${params.toString()}`, { scroll: false });
  }

  function clearFilters() {
    setSearch("");
    setCategoryId("");
    setMinimumPrice("");
    setMaximumPrice("");
    setSort("featured");
    setPriceRangeError("");
    router.push(basePath, { scroll: false });
  }

  const content = (
    <PageContainer className={embedded ? "px-0 sm:px-0" : undefined}>
      <SectionHeader
        eyebrow="Catering services"
        title="Find the right menu for your gathering."
        titleAs={embedded ? "h2" : "h1"}
        description="Compare published packages by occasion, guest count and per-person price."
      />

      <form
        aria-label="Filter catering packages"
        className="border-border bg-card/60 mb-9 grid gap-4 rounded-2xl border p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[1.4fr_1fr_0.8fr_0.8fr_1fr_auto] lg:items-end"
        onSubmit={applyFilters}
      >
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="package-search">
            Search packages
          </label>
          <Input
            id="package-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            placeholder="Try “wedding”"
            maxLength={100}
            aria-describedby="package-search-hint"
          />
          <p id="package-search-hint" className="text-muted-foreground text-xs">
            Results update when you pause typing.
          </p>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="package-category">
            Category
          </label>
          <NativeSelect
            id="package-category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.currentTarget.value)}
            disabled={categoryQuery.isPending || categoryQuery.isError}
          >
            <option value="">All categories</option>
            {categoryQuery.data?.data.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="minimum-price">
            Min price
          </label>
          <Input
            id="minimum-price"
            type="number"
            min="0"
            step="0.01"
            value={minimumPrice}
            onChange={(event) => {
              setMinimumPrice(event.currentTarget.value);
              setPriceRangeError("");
            }}
            inputMode="decimal"
            aria-invalid={Boolean(priceRangeError)}
            aria-describedby={
              priceRangeError ? "package-price-error" : undefined
            }
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="maximum-price">
            Max price
          </label>
          <Input
            id="maximum-price"
            type="number"
            min="0"
            step="0.01"
            value={maximumPrice}
            onChange={(event) => {
              setMaximumPrice(event.currentTarget.value);
              setPriceRangeError("");
            }}
            inputMode="decimal"
            aria-invalid={Boolean(priceRangeError)}
            aria-describedby={
              priceRangeError ? "package-price-error" : undefined
            }
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="package-sort">
            Sort by
          </label>
          <NativeSelect
            id="package-sort"
            value={sort}
            onChange={(event) => setSort(event.currentTarget.value)}
          >
            <option value="featured">Featured first</option>
            <option value="newest">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </NativeSelect>
        </div>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
          <Button className="flex-1" type="submit">
            Apply
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={clearFilters}
            aria-label="Clear package filters"
          >
            Clear
          </Button>
        </div>
        {priceRangeError && (
          <p
            id="package-price-error"
            className="text-destructive text-sm sm:col-span-2 lg:col-span-6"
            role="alert"
          >
            {priceRangeError}
          </p>
        )}
      </form>

      {categoryQuery.isError && (
        <ErrorState
          className="mb-6"
          title="Categories could not be loaded"
          description={categoryQuery.error.message}
          action={
            <button
              type="button"
              className="text-foreground text-sm font-medium underline underline-offset-4"
              onClick={() => void categoryQuery.refetch()}
            >
              Retry category list
            </button>
          }
        />
      )}

      <div className="mb-5 flex min-h-7 items-center justify-between gap-4">
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {packagesQuery.isPending
            ? "Loading available packages…"
            : pageMeta
              ? `${pageMeta.total} published ${pageMeta.total === 1 ? "package" : "packages"}`
              : ""}
        </p>
      </div>

      {packagesQuery.isPending ? (
        packageSkeletons()
      ) : packagesQuery.isError ? (
        <ErrorState
          title="Catering packages could not be loaded"
          description={packagesQuery.error.message}
          action={
            <button
              type="button"
              className="text-foreground text-sm font-medium underline underline-offset-4"
              onClick={() => void packagesQuery.refetch()}
            >
              Try again
            </button>
          }
        />
      ) : packagesQuery.data.data.length === 0 ? (
        <EmptyState
          title="No packages match those filters"
          description="Try another search or clear the filters to see all published services."
          action={
            <Button type="button" variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <>
          <ResponsiveGrid columns={3}>
            {packagesQuery.data.data.map((packageItem) => (
              <PackageCard key={packageItem.id} package={packageItem} />
            ))}
          </ResponsiveGrid>
          {pageMeta && pageMeta.totalPages > 1 && (
            <div className="mx-auto mt-10 max-w-md">
              <Pagination
                currentPage={pageMeta.page}
                totalPages={pageMeta.totalPages}
                onPageChange={changePage}
              />
            </div>
          )}
        </>
      )}

      <div className="border-border mt-12 border-t pt-6">
        <Link
          className={cn(
            buttonVariants({ variant: "link" }),
            "h-auto p-0 text-sm",
          )}
          href="/contact?subject=Package%20question"
        >
          Have a question about a package? Contact CaterPro.
        </Link>
      </div>
    </PageContainer>
  );

  if (embedded) {
    return (
      <section aria-label="Explore catering packages" className="min-w-0">
        {content}
      </section>
    );
  }

  return (
    <main id="main-content" className="py-section flex-1">
      {content}
    </main>
  );
}
