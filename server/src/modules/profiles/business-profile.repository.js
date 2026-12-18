import { randomUUID } from "node:crypto";
import { getCollection } from "../../database/connection.js";
import { toBetterAuthMongoId } from "../../utils/better-auth-id.js";

function emptyAddress() {
  return {
    addressLine: "",
    city: "",
    postalCode: "",
    country: "",
  };
}

function serializeBusinessProfile(user) {
  if (!user) return null;
  const profile = user.businessProfile;
  if (!profile) return null;
  return {
    name: profile.name,
    slug: profile.slug ?? null,
    description: profile.description ?? "",
    contactNumber: profile.contactNumber ?? null,
    address: { ...emptyAddress(), ...profile.address },
    imageUrl: profile.imageUrl ?? null,
  };
}

export async function findManagerBusinessProfile(managerId) {
  const user = await getCollection("users").findOne(
    {
      _id: toBetterAuthMongoId(managerId),
      role: "manager",
      status: "active",
    },
    { projection: { businessProfile: 1 } },
  );
  return serializeBusinessProfile(user);
}

export async function saveManagerBusinessProfile(managerId, input) {
  const users = getCollection("users");
  const _id = toBetterAuthMongoId(managerId);
  const currentUser = await users.findOne(
    { _id, role: "manager", status: "active" },
    { projection: { businessProfile: 1 } },
  );
  if (!currentUser) return null;

  const current = currentUser.businessProfile ?? {};
  const slugBase = input.name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60);
  const slug =
    current.slug ??
    `${slugBase || "catering-business"}-${randomUUID().slice(0, 8)}`;
  const businessProfile = {
    name: input.name,
    slug,
    description: input.description,
    contactNumber: input.contactNumber,
    address: input.address,
    imageUrl: current.imageUrl ?? null,
  };
  const updatedUser = await users.findOneAndUpdate(
    { _id, role: "manager", status: "active" },
    { $set: { businessProfile, updatedAt: new Date() } },
    { returnDocument: "after", projection: { businessProfile: 1 } },
  );
  return serializeBusinessProfile(updatedUser);
}

export async function updateManagerBusinessImage(managerId, imageUrl) {
  const user = await getCollection("users").findOneAndUpdate(
    {
      _id: toBetterAuthMongoId(managerId),
      role: "manager",
      status: "active",
    },
    {
      $set: {
        "businessProfile.imageUrl": imageUrl,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after", projection: { businessProfile: 1 } },
  );
  return serializeBusinessProfile(user);
}
