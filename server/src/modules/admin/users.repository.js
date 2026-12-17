import { getCollection } from "../../database/connection.js";
import { toBetterAuthMongoId } from "../../utils/better-auth-id.js";

export async function updateUserRole(userId, role) {
  const users = getCollection("users");
  const result = await users.updateOne(
    {
      _id: toBetterAuthMongoId(userId),
      role: { $in: ["customer", "manager"] },
    },
    {
      $set: {
        role,
        updatedAt: new Date(),
      },
    },
  );

  if (result.matchedCount !== 1) {
    return null;
  }

  const user = await users.findOne(
    { _id: toBetterAuthMongoId(userId) },
    {
      projection: {
        _id: 1,
        name: 1,
        email: 1,
        image: 1,
        role: 1,
        status: 1,
      },
    },
  );

  return user
    ? {
        id: String(user._id),
        name: user.name,
        email: user.email,
        image: user.image ?? null,
        role: user.role,
        status: user.status,
      }
    : null;
}
