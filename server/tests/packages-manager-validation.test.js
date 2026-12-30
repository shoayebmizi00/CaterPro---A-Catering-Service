import { describe, expect, it } from "vitest";
import {
  adminPackageUpdateSchema,
  packageMutationSchema,
  packageUpdateSchema,
} from "../src/modules/packages/packages.validation.js";

const validDraft = {
  name: "Garden Feast",
  description: "Seasonal dishes for private events.",
  categoryId: "66f000000000000000000001",
  pricePerPerson: "1250.00",
  minGuestCount: 20,
  images: [],
  menuItems: [],
  additionalInformation: "",
  publicationStatus: "draft",
};

describe("manager package validation", () => {
  it("allows draft packages without images or menu items", () => {
    expect(packageMutationSchema.safeParse(validDraft).success).toBe(true);
  });

  it.each(["0", "-1", "invalid"])(
    "rejects invalid per-person price %s",
    (pricePerPerson) => {
      expect(
        packageMutationSchema.safeParse({
          ...validDraft,
          pricePerPerson,
        }).success,
      ).toBe(false);
    },
  );

  it("rejects a non-positive minimum guest count", () => {
    expect(
      packageMutationSchema.safeParse({
        ...validDraft,
        minGuestCount: 0,
      }).success,
    ).toBe(false);
  });

  it("rejects manager identity and other unrecognized body fields", () => {
    expect(
      packageMutationSchema.safeParse({
        ...validDraft,
        managerId: "66f000000000000000000002",
      }).success,
    ).toBe(false);
  });

  it("allows only admins to set the homepage featured flag on package updates", () => {
    const update = { ...validDraft };
    delete update.publicationStatus;
    expect(
      adminPackageUpdateSchema.safeParse({ ...update, isFeatured: true })
        .success,
    ).toBe(true);
    expect(
      packageUpdateSchema.safeParse({ ...update, isFeatured: true }).success,
    ).toBe(false);
    expect(
      adminPackageUpdateSchema.safeParse({ ...update, isFeatured: "yes" })
        .success,
    ).toBe(false);
  });
});
