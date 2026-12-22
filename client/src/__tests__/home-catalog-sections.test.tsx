import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({
  publicApiRequest: vi.fn(),
}));

vi.mock("@/lib/api-client", () => ({
  publicApiRequest: apiMocks.publicApiRequest,
}));

import { CatalogSections } from "@/features/public-catalog/catalog-sections";

const CATEGORY = {
  id: "66f000000000000000000010",
  name: "Wedding",
  slug: "wedding",
  description: "Catering for wedding celebrations.",
  image: null,
  icon: null,
  isActive: true,
};

const FEATURED_PACKAGE = {
  id: "66f000000000000000000101",
  name: "Garden Wedding Feast",
  slug: "garden-wedding-feast",
  description: "Seasonal menu for a wedding reception.",
  images: [],
  pricePerPerson: "1850",
  currency: "BDT",
  minGuestCount: 40,
  maxGuestCount: null,
  isFeatured: true,
  category: { id: CATEGORY.id, name: CATEGORY.name, slug: CATEGORY.slug },
  createdAt: "2026-12-19T10:00:00.000Z",
  updatedAt: "2026-12-19T10:00:00.000Z",
};

const PUBLISHED_PACKAGE = {
  ...FEATURED_PACKAGE,
  id: "66f000000000000000000102",
  name: "Conference Working Lunch",
  slug: "conference-working-lunch",
  description: "A productive lunch for conference attendees.",
  pricePerPerson: "950",
  isFeatured: false,
  category: { id: "cat-2", name: "Conference", slug: "conference" },
};

function envelope<T>(data: T) {
  return {
    success: true,
    data,
    meta: { page: 1, limit: 12, total: Array.isArray(data) ? data.length : 1 },
  };
}

function mockApi({
  featured,
  packages,
}: {
  featured: () => Promise<unknown>;
  packages: () => Promise<unknown>;
}) {
  apiMocks.publicApiRequest.mockImplementation((path: string) => {
    if (path.startsWith("/packages/featured?")) return featured();
    if (path.startsWith("/packages?")) return packages();
    if (path.startsWith("/categories?"))
      return Promise.resolve(envelope([CATEGORY]));
    return Promise.reject(new Error(`Unexpected request: ${path}`));
  });
}

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

describe("public home catering services section", () => {
  beforeEach(() => {
    apiMocks.publicApiRequest.mockReset();
  });

  it("falls back to published packages when no packages are featured", async () => {
    mockApi({
      featured: () => Promise.resolve(envelope([])),
      packages: () => Promise.resolve(envelope([PUBLISHED_PACKAGE])),
    });

    renderWithQuery(<CatalogSections />);

    expect(
      await screen.findByText("Conference Working Lunch"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Conference Working Lunch/ }),
    ).toHaveAttribute("href", `/packages/${PUBLISHED_PACKAGE.id}`);
    expect(
      screen.queryByText("Catering services are coming soon"),
    ).not.toBeInTheDocument();
    expect(apiMocks.publicApiRequest).toHaveBeenCalledWith(
      "/packages/featured?page=1&limit=12",
      expect.anything(),
    );
    expect(apiMocks.publicApiRequest).toHaveBeenCalledWith(
      "/packages?page=1&limit=12&sort=featured",
      expect.anything(),
    );
  });

  it("shows featured packages and their category tiles when available", async () => {
    const packages = vi.fn();

    mockApi({
      featured: () => Promise.resolve(envelope([FEATURED_PACKAGE])),
      packages,
    });

    renderWithQuery(<CatalogSections />);

    expect(await screen.findByText("Garden Wedding Feast")).toBeInTheDocument();
    expect(
      await screen.findByText("Catering for wedding celebrations."),
    ).toBeInTheDocument();
    expect(packages).not.toHaveBeenCalled();
  });

  it("uses published packages when the featured endpoint is unavailable", async () => {
    mockApi({
      featured: () => Promise.reject(new Error("Featured endpoint failed")),
      packages: () => Promise.resolve(envelope([PUBLISHED_PACKAGE])),
    });

    renderWithQuery(<CatalogSections />);

    expect(
      await screen.findByText("Conference Working Lunch"),
    ).toBeInTheDocument();
  });

  it("shows the empty state only when no published packages exist", async () => {
    mockApi({
      featured: () => Promise.resolve(envelope([])),
      packages: () => Promise.resolve(envelope([])),
    });

    renderWithQuery(<CatalogSections />);

    expect(
      await screen.findByText("Catering services are coming soon"),
    ).toBeInTheDocument();
  });

  it("shows an error and retries when the catalog is unreachable", async () => {
    const user = userEvent.setup();
    let recovered = false;

    apiMocks.publicApiRequest.mockImplementation((path: string) => {
      if (path.startsWith("/categories?")) {
        return Promise.resolve(envelope([CATEGORY]));
      }
      if (!recovered) return Promise.reject(new Error("Network error"));
      if (path.startsWith("/packages/featured?")) {
        return Promise.resolve(envelope([]));
      }
      return Promise.resolve(envelope([PUBLISHED_PACKAGE]));
    });

    renderWithQuery(<CatalogSections />);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    recovered = true;
    await user.click(screen.getByRole("button", { name: /try again/i }));

    await waitFor(() =>
      expect(screen.getByText("Conference Working Lunch")).toBeInTheDocument(),
    );
  });
});
