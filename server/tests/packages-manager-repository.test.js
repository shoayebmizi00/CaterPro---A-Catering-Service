import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId } from "mongodb";

const { getCollection } = vi.hoisted(() => ({
  getCollection: vi.fn(),
}));

vi.mock("../src/database/connection.js", () => ({ getCollection }));

const {
  archiveManagerPackage,
  findManagerPackage,
  findUnreferencedPackageAssets,
  updateManagerPackage,
} = await import("../src/modules/packages/packages.repository.js");

describe("manager package repository ownership", () => {
  beforeEach(() => {
    getCollection.mockReset();
  });

  it("scopes package reads to the authenticated manager", async () => {
    const packages = { findOne: vi.fn().mockResolvedValue(null) };
    getCollection.mockReturnValue(packages);

    await expect(
      findManagerPackage("manager-one", "66f000000000000000000001"),
    ).resolves.toBeNull();

    expect(packages.findOne).toHaveBeenCalledWith(
      {
        _id: new ObjectId("66f000000000000000000001"),
        managerId: "manager-one",
      },
      expect.any(Object),
    );
  });

  it("scopes edits and archival to the owner without modifying booking snapshots", async () => {
    const packageId = "66f000000000000000000001";
    const managerId = "manager-one";
    const updatedPackage = {
      _id: new ObjectId(packageId),
      managerId,
      categoryId: new ObjectId("66f000000000000000000002"),
      publicationStatus: "archived",
      isActive: false,
      images: [],
      menuItems: [],
    };
    const packages = {
      findOneAndUpdate: vi.fn().mockResolvedValue(updatedPackage),
    };
    const categories = {
      findOne: vi.fn().mockResolvedValue(null),
    };
    getCollection.mockImplementation((name) =>
      name === "packages" ? packages : categories,
    );

    await updateManagerPackage(managerId, packageId, {
      publicationStatus: "draft",
      name: "Updated",
    });
    const updateFilter = packages.findOneAndUpdate.mock.calls[0][0];
    expect(updateFilter).toMatchObject({
      managerId,
      publicationStatus: { $ne: "archived" },
    });
    expect(getCollection).not.toHaveBeenCalledWith("bookings");

    await archiveManagerPackage(managerId, packageId);
    const archiveCall = packages.findOneAndUpdate.mock.calls[1];
    expect(archiveCall[0]).toMatchObject({ managerId });
    expect(archiveCall[1].$set).toMatchObject({
      publicationStatus: "archived",
      isActive: false,
    });
    expect(getCollection).not.toHaveBeenCalledWith("bookings");
  });

  it("keeps Cloudinary assets referenced by immutable booking snapshots", async () => {
    const publicId =
      "caterpro/packages/manager-one/8d4edb36-5d6e-4e16-a3df-2ca68f193856";
    const asset = {
      managerId: "manager-one",
      publicId,
    };
    const cursorWith = (documents) => ({
      toArray: vi.fn().mockResolvedValue(documents),
    });
    const packageAssets = {
      find: vi.fn(() => cursorWith([asset])),
    };
    const packages = {
      find: vi.fn(() => cursorWith([])),
    };
    const bookings = {
      find: vi.fn(() =>
        cursorWith([
          {
            menuSnapshot: [{ image: { publicId } }],
          },
        ]),
      ),
    };
    getCollection.mockImplementation((name) => {
      if (name === "packageAssets") return packageAssets;
      if (name === "packages") return packages;
      return bookings;
    });

    await expect(
      findUnreferencedPackageAssets("manager-one", [publicId]),
    ).resolves.toEqual([]);
    expect(bookings.find.mock.calls[0][0]).toMatchObject({
      managerId: "manager-one",
    });
    expect(bookings.find.mock.calls[0][0].$or).toContainEqual({
      "menuSnapshot.image.publicId": { $in: [publicId] },
    });
  });
});
