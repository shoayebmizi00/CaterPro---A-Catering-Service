import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock("@/lib/api-client", () => ({
  apiRequest: mocks.apiRequest,
  authenticatedApiRequest: mocks.apiRequest,
}));

import {
  cleanupAdminPackageImages,
  updateAdminPackage,
  uploadAdminPackageImage,
} from "@/features/admin-dashboard/api";

const packageId = "66f000000000000000000003";

describe("Admin package API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends editable package content without lifecycle or ownership fields", async () => {
    const input = {
      name: "Garden Feast Updated",
      description: "Seasonal dishes for private events.",
      categoryId: "66f000000000000000000001",
      pricePerPerson: "1500.00",
      minGuestCount: 20,
      images: [],
      menuItems: [],
      additionalInformation: "Seasonal menu.",
      publicationStatus: "published" as const,
    };

    await updateAdminPackage(packageId, input);

    expect(mocks.apiRequest).toHaveBeenCalledWith(
      `/admin/packages/${packageId}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          name: input.name,
          description: input.description,
          categoryId: input.categoryId,
          pricePerPerson: input.pricePerPerson,
          minGuestCount: input.minGuestCount,
          images: input.images,
          menuItems: input.menuItems,
          additionalInformation: input.additionalInformation,
        }),
      },
    );
    const sentBody = JSON.parse(mocks.apiRequest.mock.calls[0][1].body);
    expect(sentBody).not.toHaveProperty("publicationStatus");
    expect(sentBody).not.toHaveProperty("managerId");
    expect(sentBody).not.toHaveProperty("isFeatured");
  });

  it("sends Admin-curated featured state only when it was explicitly set", async () => {
    const input = {
      name: "Garden Feast Updated",
      description: "Seasonal dishes for private events.",
      categoryId: "66f000000000000000000001",
      pricePerPerson: "1500.00",
      minGuestCount: 20,
      images: [],
      menuItems: [],
      additionalInformation: "Seasonal menu.",
      publicationStatus: "published" as const,
      isFeatured: true,
    };

    await updateAdminPackage(packageId, input);

    const sentBody = JSON.parse(mocks.apiRequest.mock.calls[0][1].body);
    expect(sentBody.isFeatured).toBe(true);
  });

  it("uploads and removes images within the selected package scope", async () => {
    const image = new File(["image data"], "dish.png", { type: "image/png" });

    await uploadAdminPackageImage(packageId, image);
    await cleanupAdminPackageImages(packageId, ["asset-public-id"]);

    const uploadCall = mocks.apiRequest.mock.calls[0];
    expect(uploadCall[0]).toBe(`/admin/packages/${packageId}/uploads`);
    expect(uploadCall[1].method).toBe("POST");
    expect(uploadCall[1].body.get("file")).toBe(image);

    expect(mocks.apiRequest).toHaveBeenLastCalledWith(
      `/admin/packages/${packageId}/uploads`,
      {
        method: "DELETE",
        body: JSON.stringify({ publicIds: ["asset-public-id"] }),
      },
    );
  });
});
