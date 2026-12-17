import { getCollection } from "../../database/connection.js";
import { toBetterAuthMongoId } from "../../utils/better-auth-id.js";

function serializeProfile(user) {
  if (!user) return null;
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    profileImageUrl: user.image ?? null,
    role: user.role,
    status: user.status,
  };
}

export async function findProfile(userId) {
  const user = await getCollection("users").findOne(
    { _id: toBetterAuthMongoId(userId) },
    {
      projection: {
        _id: 1,
        name: 1,
        email: 1,
        phone: 1,
        image: 1,
        role: 1,
        status: 1,
      },
    },
  );
  return serializeProfile(user);
}

export async function updateProfile(userId, input) {
  const updates = { updatedAt: new Date() };
  if (input.name !== undefined) updates.name = input.name;
  if (input.phone !== undefined) updates.phone = input.phone || null;
  if (input.profileImageUrl !== undefined) {
    updates.image = input.profileImageUrl;
  }

  const user = await getCollection("users").findOneAndUpdate(
    { _id: toBetterAuthMongoId(userId) },
    { $set: updates },
    {
      returnDocument: "after",
      projection: {
        _id: 1,
        name: 1,
        email: 1,
        phone: 1,
        image: 1,
        role: 1,
        status: 1,
      },
    },
  );
  return serializeProfile(user);
}
