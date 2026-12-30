import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cleanupManagerPackageImages: vi.fn(),
  cleanupAdminPackageImages: vi.fn(),
  createManagerPackage: vi.fn(),
  fetchAdminPackage: vi.fn(),
  fetchManagerCategories: vi.fn(),
  fetchManagerPackage: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  updateManagerPackage: vi.fn(),
  updateAdminPackage: vi.fn(),
  uploadAdminPackageImage: vi.fn(),
  uploadManagerPackageImage: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));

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

vi.mock("@/features/public-catalog/api", () => ({
  fetchPublicCategories: mocks.fetchManagerCategories,
}));

vi.mock("@/features/manager-packages/api", () => ({
  cleanupManagerPackageImages: mocks.cleanupManagerPackageImages,
  createManagerPackage: mocks.createManagerPackage,
  fetchManagerPackage: mocks.fetchManagerPackage,
  updateManagerPackage: mocks.updateManagerPackage,
  uploadManagerPackageImage: mocks.uploadManagerPackageImage,
}));

vi.mock("@/features/admin-dashboard/api", () => ({
  cleanupAdminPackageImages: mocks.cleanupAdminPackageImages,
  fetchAdminPackage: mocks.fetchAdminPackage,
  updateAdminPackage: mocks.updateAdminPackage,
  uploadAdminPackageImage: mocks.uploadAdminPackageImage,
}));

vi.mock("sonner", () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}));

import { PackageForm } from "@/features/manager-packages/package-form";

function renderPackageForm({
  mode = "create",
  scope = "manager",
  packageId,
}: {
  mode?: "create" | "edit";
  scope?: "manager" | "admin";
  packageId?: string;
} = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PackageForm mode={mode} scope={scope} packageId={packageId} />
    </QueryClientProvider>,
  );
}

describe("manager package form", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchManagerCategories.mockResolvedValue({
      data: [
        {
          id: "66f000000000000000000001",
          name: "Wedding",
          slug: "wedding",
          description: "",
          image: null,
          icon: null,
        },
      ],
    });
    mocks.cleanupManagerPackageImages.mockResolvedValue({ deleted: 1 });
    mocks.cleanupAdminPackageImages.mockResolvedValue({ deleted: 1 });
    mocks.uploadManagerPackageImage.mockResolvedValue({
      publicId: "local/packages/66f000000000000000000002/test.png",
      url: "http://localhost:5000/uploads/packages/test.png",
      width: 1,
      height: 1,
      format: "png",
    });
    mocks.uploadAdminPackageImage.mockResolvedValue({
      publicId: "local/packages/66f000000000000000000002/admin-test.png",
      url: "http://localhost:5000/uploads/packages/admin-test.png",
      width: 1,
      height: 1,
      format: "png",
    });
    mocks.fetchAdminPackage.mockResolvedValue({
      id: "66f000000000000000000003",
      name: "Garden Feast",
      slug: "garden-feast",
      description: "Seasonal dishes for private events.",
      category: {
        id: "66f000000000000000000001",
        name: "Wedding",
        slug: "wedding",
      },
      pricePerPerson: "1250.00",
      currency: "BDT",
      minGuestCount: 20,
      images: [],
      menuItems: [],
      additionalInformation: "",
      publicationStatus: "draft",
      isActive: false,
      isFeatured: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      manager: null,
    });
    mocks.updateAdminPackage.mockResolvedValue({
      id: "66f000000000000000000003",
      name: "Garden Feast Updated",
    });
  });

  it("loads package categories and uploads a selected local image", async () => {
    const user = userEvent.setup();
    const { container } = renderPackageForm();

    expect(await screen.findByRole("option", { name: "Wedding" })).toHaveValue(
      "66f000000000000000000001",
    );

    const imageInput =
      container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!imageInput) throw new Error("Package image input was not rendered.");
    const file = new File(["image data"], "dish.png", { type: "image/png" });
    await user.upload(imageInput, file);

    await waitFor(() => {
      expect(mocks.uploadManagerPackageImage).toHaveBeenCalledWith(file);
      expect(
        screen.getByRole("img", { name: "Package image 1" }),
      ).toHaveAttribute("data-src", "/uploads/packages/test.png");
      expect(
        screen.getByRole("img", { name: "Package image 1" }),
      ).toHaveAttribute("data-unoptimized", "false");
    });
  });

  it("keeps ImgBB package image previews optimized", async () => {
    const user = userEvent.setup();
    mocks.uploadManagerPackageImage.mockResolvedValue({
      publicId: "imgbb/packages/test.png",
      url: "https://i.ibb.co/example/test.png",
      width: 1,
      height: 1,
      format: "png",
    });
    const { container } = renderPackageForm();
    await screen.findByRole("option", { name: "Wedding" });
    const imageInput =
      container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!imageInput) throw new Error("Package image input was not rendered.");

    await user.upload(
      imageInput,
      new File(["image data"], "dish.png", { type: "image/png" }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("img", { name: "Package image 1" }),
      ).toHaveAttribute("data-unoptimized", "false");
    });
  });

  it("explains when no active categories exist and prevents an unusable submission", async () => {
    mocks.fetchManagerCategories.mockResolvedValue({ data: [] });
    renderPackageForm();

    expect(
      await screen.findByText(/No active package categories are available/),
    ).toBeVisible();
    expect(screen.getByLabelText("Category")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled();
  });

  it("reports category retrieval failures instead of treating them as empty", async () => {
    mocks.fetchManagerCategories.mockRejectedValue(
      new Error("network failure"),
    );
    renderPackageForm();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Package categories could not be loaded. Refresh the page to try again.",
    );
    expect(
      screen.queryByText(/No active package categories are available/),
    ).not.toBeInTheDocument();
  });

  it("allows an Admin to edit package content while keeping moderation status separate", async () => {
    const user = userEvent.setup();
    const packageId = "66f000000000000000000003";
    renderPackageForm({ mode: "edit", scope: "admin", packageId });

    const nameInput = await screen.findByLabelText("Package name");
    expect(nameInput).toHaveValue("Garden Feast");
    expect(screen.getByText("draft")).toBeVisible();
    expect(
      screen.queryByRole("combobox", { name: "Publication status" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeVisible();

    await user.clear(nameInput);
    await user.type(nameInput, "Garden Feast Updated");
    await user.click(
      screen.getByRole("checkbox", {
        name: /Feature this package on the homepage/i,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(mocks.updateAdminPackage).toHaveBeenCalledWith(
        packageId,
        expect.objectContaining({
          name: "Garden Feast Updated",
          isFeatured: true,
        }),
      );
      expect(mocks.push).toHaveBeenCalledWith(
        `/dashboard/admin/packages/${packageId}`,
      );
    });
    expect(mocks.updateManagerPackage).not.toHaveBeenCalled();
  });

  it("uploads and cleans Admin-edited package images through Admin endpoints", async () => {
    const user = userEvent.setup();
    const packageId = "66f000000000000000000003";
    const { container } = renderPackageForm({
      mode: "edit",
      scope: "admin",
      packageId,
    });
    await screen.findByLabelText("Package name");

    const imageInput =
      container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!imageInput) throw new Error("Package image input was not rendered.");
    const file = new File(["image data"], "dish.png", { type: "image/png" });
    await user.upload(imageInput, file);

    await waitFor(() => {
      expect(mocks.uploadAdminPackageImage).toHaveBeenCalledWith(
        packageId,
        file,
      );
      expect(mocks.uploadManagerPackageImage).not.toHaveBeenCalled();
    });

    const image = await screen.findByRole("img", { name: "Package image 1" });
    expect(image).toHaveAttribute(
      "data-src",
      "/uploads/packages/admin-test.png",
    );
    await user.click(
      screen.getByRole("button", { name: "Remove package image 1" }),
    );

    await waitFor(() => {
      expect(mocks.cleanupAdminPackageImages).toHaveBeenCalledWith(packageId, [
        "local/packages/66f000000000000000000002/admin-test.png",
      ]);
    });
  });
});
