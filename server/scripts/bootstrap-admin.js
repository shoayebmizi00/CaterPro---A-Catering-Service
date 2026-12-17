import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import {
  closeDatabase,
  connectDatabase,
  getDatabase,
  getMongoClient,
} from "../src/database/connection.js";
import { AppError } from "../src/utils/app-error.js";

export async function bootstrapFirstAdmin(email) {
  const normalizedEmail = email?.trim().toLowerCase();
  if (!normalizedEmail) {
    throw new TypeError("BOOTSTRAP_ADMIN_EMAIL must be provided.");
  }

  const database = getDatabase();
  const users = database.collection("users");
  const user = await users.findOne(
    { email: normalizedEmail },
    { projection: { _id: 1, status: 1, role: 1 } },
  );

  if (!user || user.status !== "active" || user.role !== "customer") {
    throw new AppError(
      400,
      "BOOTSTRAP_USER_INVALID",
      "The target must be an active customer account.",
    );
  }

  const bootstrap = database.collection("authBootstrap");
  try {
    await bootstrap.insertOne({
      _id: "first-admin",
      state: "pending",
      createdAt: new Date(),
    });
  } catch (error) {
    if (error?.code !== 11000) {
      throw error;
    }
  }

  const clientSession = getMongoClient().startSession();
  try {
    await clientSession.withTransaction(async () => {
      const stateUpdate = await bootstrap.updateOne(
        { _id: "first-admin", state: "pending" },
        {
          $set: {
            state: "completed",
            adminUserId: String(user._id),
            completedAt: new Date(),
          },
        },
        { session: clientSession },
      );

      if (stateUpdate.matchedCount !== 1) {
        throw new AppError(
          409,
          "ADMIN_ALREADY_BOOTSTRAPPED",
          "The first administrator has already been created.",
        );
      }

      const adminCount = await users.countDocuments(
        { role: "admin" },
        { session: clientSession },
      );
      if (adminCount !== 0) {
        throw new AppError(
          409,
          "ADMIN_ALREADY_EXISTS",
          "An administrator account already exists.",
        );
      }

      const userUpdate = await users.updateOne(
        { _id: user._id, role: "customer", status: "active" },
        { $set: { role: "admin", updatedAt: new Date() } },
        { session: clientSession },
      );

      if (userUpdate.matchedCount !== 1) {
        throw new AppError(
          409,
          "BOOTSTRAP_USER_CHANGED",
          "The target account changed during administrator setup.",
        );
      }
    });
  } finally {
    await clientSession.endSession();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    await connectDatabase();
    await bootstrapFirstAdmin(process.env.BOOTSTRAP_ADMIN_EMAIL);
    console.log("The first administrator account was created.");
  } catch (error) {
    console.error(
      error instanceof AppError
        ? error.message
        : "Administrator bootstrap failed. Check server configuration and logs.",
    );
    process.exitCode = 1;
  } finally {
    await closeDatabase();
  }
}
