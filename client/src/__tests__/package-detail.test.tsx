import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  publicApiRequest: vi.fn(),
}));

vi.mock("@/lib/api-client", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/api-client")>();
  return { ...actual, publicApiRequest: mocks.publicApiRequest };
});

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    unoptimized,
  }: {
    src: string;
    alt: string;
    unoptimized?: boolean;
  }) => (
    <span
      role="img"
      aria-label={alt}
      data-src={src}
      data-unoptimized={String(unoptimized ?? false)}
    />
  ),
}));

vi.mock("@/features/bookings/customer-booking-cta", () => ({
  CustomerBookingCta: () => <span>Booking CTA</span>,
}));

import { PackageDetail } from "@/features/public-catalog/package-detail";

const PACKAGE_ID = "66f000000000000000000101";
const PACKAGE_IMAGE =
  "http://localhost:5000/uploads/packages/65f000000000000000000001/package.jpg";
const MENU_IMAGE =
  "http://localhost:5000/uploads/packages/65f000000000000000000001/dish.jpg";

const PACKAGE = {
  id: PACKAGE_ID,
  name: "Garden Wedding Feast",
  slug: "garden-wedding-feast",
  description: "Seasonal menu for a wedding reception.",
  images: [
    {
      url: PACKAGE_IMAGE,
      width: 1200,
      height: 800,
      sortOrder: 0,
    },
  ],
  pricePerPerson: "1850",
  currency: "BDT",
  minGuestCount: 40,
  maxGuestCount: null,
  isFeatured: true,
  category: { id: "category-1", name: "Wedding", slug: "wedding" },
  createdAt: "2026-12-19T10:00:00.000Z",
  updatedAt: "2026-12-19T10:00:00.000Z",
  menuItems: [
    {
      name: "Phyllo Bites",
      description: "Crisp pastry with spinach and feta.",
      category: "Appetizer",
      isVegetarian: true,
      isIncluded: true,
      image: { url: MENU_IMAGE, width: 600, height: 400 },
    },
    {
      name: "Garden Salad",
      description: "Seasonal greens.",
      category: "Appetizer",
      isVegetarian: true,
      isIncluded: true,
      image: null,
    },
  ],
  manager: null,
};

function renderPackageDetail() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <PackageDetail packageId={PACKAGE_ID} />
    </QueryClientProvider>,
  );
}

describe("public package detail menu", () => {
  beforeEach(() => {
    mocks.publicApiRequest.mockReset();
    mocks.publicApiRequest.mockResolvedValue({
      success: true,
      data: PACKAGE,
      meta: {},
    });
  });

  it("renders uploaded menu item images with the related dish", async () => {
    renderPackageDetail();

    expect(await screen.findByText("Phyllo Bites")).toBeInTheDocument();
    const dishImage = screen.getByRole("img", { name: "Phyllo Bites dish" });
    expect(dishImage).toHaveAttribute(
      "data-src",
      "/uploads/packages/65f000000000000000000001/dish.jpg",
    );
    expect(dishImage).toHaveAttribute("data-unoptimized", "false");
  });

  it("keeps menu items without images readable", async () => {
    renderPackageDetail();

    expect(await screen.findByText("Garden Salad")).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: "Garden Salad dish" }),
    ).not.toBeInTheDocument();
  });
});
