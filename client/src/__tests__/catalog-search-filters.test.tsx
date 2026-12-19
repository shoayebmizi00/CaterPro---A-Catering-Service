import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  searchParams: new URLSearchParams(),
  fetchPublicCategories: vi.fn(),
  fetchPublicPackages: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
  useSearchParams: () => mocks.searchParams,
}));

vi.mock("@/features/public-catalog/api", () => ({
  fetchPublicCategories: mocks.fetchPublicCategories,
  fetchPublicPackages: mocks.fetchPublicPackages,
  getPageMeta: (meta: Record<string, unknown>) => ({
    page: typeof meta.page === "number" ? meta.page : 1,
    limit: typeof meta.limit === "number" ? meta.limit : 12,
    total: typeof meta.total === "number" ? meta.total : 0,
    totalPages: typeof meta.totalPages === "number" ? meta.totalPages : 1,
  }),
  formatPrice: (value: string) => `BDT ${value}`,
  isSupportedImageUrl: () => false,
}));

import { PackageCatalog } from "@/features/public-catalog/package-catalog";

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

const samplePackages = [
  {
    id: "66f000000000000000000001",
    name: "Royal Wedding Feast",
    slug: "royal-wedding-feast",
    description: "Multi-course catering package for weddings.",
    pricePerPerson: "1800.00",
    currency: "BDT",
    minGuestCount: 50,
    maxGuestCount: 500,
    images: [],
    isFeatured: true,
    category: { id: "cat-1", name: "Wedding", slug: "wedding" },
    manager: { id: "mgr-1", businessName: "Heritage Kitchen" },
    coverImage: null,
  },
];

describe("PackageCatalog search, filters, empty, and error states", () => {
  beforeEach(() => {
    mocks.push.mockReset();
    mocks.replace.mockReset();
    mocks.searchParams = new URLSearchParams();
    mocks.fetchPublicCategories.mockResolvedValue({
      data: [
        { id: "cat-1", name: "Wedding", slug: "wedding", description: "" },
        { id: "cat-2", name: "Corporate", slug: "corporate", description: "" },
      ],
      meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
    });
  });

  it("renders published package cards from the catalog API", async () => {
    mocks.fetchPublicPackages.mockResolvedValue({
      data: samplePackages,
      meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });

    renderWithQuery(<PackageCatalog />);

    expect(await screen.findByText("Royal Wedding Feast")).toBeInTheDocument();
  });

  it("blocks invalid price range (min > max) with an accessible error", async () => {
    const user = userEvent.setup();
    mocks.fetchPublicPackages.mockResolvedValue({
      data: samplePackages,
      meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });

    renderWithQuery(<PackageCatalog />);
    await screen.findByText("Royal Wedding Feast");

    await user.type(screen.getByLabelText(/min price/i), "3000");
    await user.type(screen.getByLabelText(/max price/i), "1000");
    await user.click(screen.getByRole("button", { name: /apply/i }));

    expect(
      await screen.findByText(
        "Maximum price must be at least the minimum price.",
      ),
    ).toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("shows empty state when no packages match filters", async () => {
    mocks.fetchPublicPackages.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 1 },
    });

    renderWithQuery(<PackageCatalog />);

    expect(
      await screen.findByText("No packages match those filters"),
    ).toBeInTheDocument();
  });

  it("shows error state and lets user retry when API fails", async () => {
    const user = userEvent.setup();
    mocks.fetchPublicPackages
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce({
        data: samplePackages,
        meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
      });

    renderWithQuery(<PackageCatalog />);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /try again/i }));

    await waitFor(() =>
      expect(screen.getByText("Royal Wedding Feast")).toBeInTheDocument(),
    );
  });
});
