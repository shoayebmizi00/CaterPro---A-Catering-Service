import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cleanupManagerPackageImages: vi.fn(),
  createManagerPackage: vi.fn(),
  fetchManagerCategories: vi.fn(),
  fetchManagerPackage: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  updateManagerPackage: vi.fn(),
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

vi.mock("sonner", () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}));

import { PackageForm } from "@/features/manager-packages/package-form";

function renderPackageForm() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PackageForm mode="create" />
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
    mocks.uploadManagerPackageImage.mockResolvedValue({
      publicId: "local/packages/66f000000000000000000002/test.png",
      url: "http://localhost:5000/uploads/packages/test.png",
      width: 1,
      height: 1,
      format: "png",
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
      ).toHaveAttribute(
        "data-src",
        "http://localhost:5000/uploads/packages/test.png",
      );
      expect(
        screen.getByRole("img", { name: "Package image 1" }),
      ).toHaveAttribute("data-unoptimized", "true");
    });
  });

  it("keeps Cloudinary package image previews optimized", async () => {
    const user = userEvent.setup();
    mocks.uploadManagerPackageImage.mockResolvedValue({
      publicId: "caterpro/packages/test.png",
      url: "https://res.cloudinary.com/caterpro/image/upload/test.png",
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
});
