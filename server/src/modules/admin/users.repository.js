import { hashPassword } from "better-auth/crypto";
import { getCollection, getMongoClient } from "../../database/connection.js";
import { registerCollectionIndexes } from "../../database/indexes.js";
import { toBetterAuthMongoId } from "../../utils/better-auth-id.js";
import { AppError } from "../../utils/app-error.js";
import { recordAdminAudit } from "./audit.repository.js";

registerCollectionIndexes("users", [
  {
    key: { role: 1, createdAt: -1, _id: -1 },
    name: "admin_user_role_counts",
  },
]);

const USER_PROJECTION = {
  _id: 1,
  name: 1,
  email: 1,
  image: 1,
  profileImageUrl: 1,
  phone: 1,
  role: 1,
  status: 1,
  managerApplicationStatus: 1,
  managerApplicationBusinessName: 1,
  managerApplicationMessage: 1,
  managerApplicationSubmittedAt: 1,
  managerApplicationReviewedAt: 1,
  managerApplicationReviewedBy: 1,
  businessProfile: 1,
  createdAt: 1,
  updatedAt: 1,
};

function serializeUser(user) {
  if (!user) return null;
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    image: user.image ?? user.profileImageUrl ?? null,
    phone: user.phone ?? null,
    role: user.role,
    status: user.status ?? "active",
    managerApplication: {
      status: user.managerApplicationStatus ?? "none",
      businessName: user.managerApplicationBusinessName ?? null,
      message: user.managerApplicationMessage ?? "",
      submittedAt: user.managerApplicationSubmittedAt ?? null,
      reviewedAt: user.managerApplicationReviewedAt ?? null,
      reviewedBy: user.managerApplicationReviewedBy ?? null,
    },
    businessProfile: user.businessProfile
      ? {
          name: user.businessProfile.name ?? "",
          description: user.businessProfile.description ?? "",
          contactNumber: user.businessProfile.contactNumber ?? null,
          address: user.businessProfile.address ?? null,
          imageUrl: user.businessProfile.imageUrl ?? null,
        }
      : null,
    createdAt: user.createdAt?.toISOString?.() ?? null,
    updatedAt: user.updatedAt?.toISOString?.() ?? null,
  };
}

function escapedSearch(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isTransactionsUnsupported(error) {
  return (
    error?.code === 20 ||
    (error?.codeName === "IllegalOperation" &&
      /transaction/i.test(error?.message ?? ""))
  );
}

async function withAdminTransaction(operation) {
  const session = getMongoClient().startSession();
  try {
    return await session.withTransaction(() => operation(session), {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
      readPreference: "primary",
    });
  } catch (error) {
    if (isTransactionsUnsupported(error)) {
      throw new AppError(
        503,
        "ADMIN_TRANSACTIONS_REQUIRED",
        "Administrative account changes require MongoDB transactions. Configure a replica set or MongoDB Atlas.",
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function listAdminUsers(query) {
  const filter = {};
  if (query.role) filter.role = query.role;
  if (query.status) filter.status = query.status;
  if (query.managerApplicationStatus) {
    filter.managerApplicationStatus = query.managerApplicationStatus;
  }
  if (query.q) {
    const expression = { $regex: escapedSearch(query.q), $options: "i" };
    filter.$or = [{ name: expression }, { email: expression }];
  }

  const users = getCollection("users");
  const [documents, total] = await Promise.all([
    users
      .find(filter, { projection: USER_PROJECTION })
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    users.countDocuments(filter),
  ]);
  return {
    data: documents.map(serializeUser),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
      hasNextPage: query.page * query.limit < total,
      hasPreviousPage: query.page > 1,
    },
  };
}

export async function findAdminUserById(userId) {
  const user = await getCollection("users").findOne(
    { _id: toBetterAuthMongoId(userId) },
    { projection: USER_PROJECTION },
  );
  if (!user) return null;

  const userIdString = String(user._id);
  const bookingField = user.role === "manager" ? "managerId" : "customerId";
  const [packages, bookings, bookingCount] = await Promise.all([
    user.role === "manager"
      ? getCollection("packages")
          .find(
            { managerId: userIdString },
            {
              projection: {
                name: 1,
                publicationStatus: 1,
                pricePerPerson: 1,
                createdAt: 1,
              },
            },
          )
          .sort({ updatedAt: -1, _id: -1 })
          .limit(10)
          .toArray()
      : [],
    getCollection("bookings")
      .find(
        { [bookingField]: userIdString },
        {
          projection: {
            eventType: 1,
            eventDate: 1,
            packageSnapshot: 1,
            totalAmount: 1,
            bookingStatus: 1,
            paymentStatus: 1,
            createdAt: 1,
          },
        },
      )
      .sort({ createdAt: -1, _id: -1 })
      .limit(10)
      .toArray(),
    getCollection("bookings").countDocuments({ [bookingField]: userIdString }),
  ]);

  return {
    ...serializeUser(user),
    associatedPackages: packages.map((packageDocument) => ({
      id: String(packageDocument._id),
      name: packageDocument.name,
      publicationStatus: packageDocument.publicationStatus,
      pricePerPerson:
        packageDocument.pricePerPerson?.toString?.() ??
        String(packageDocument.pricePerPerson ?? "0"),
      createdAt: packageDocument.createdAt?.toISOString?.() ?? null,
    })),
    associatedBookings: bookings.map((booking) => ({
      id: String(booking._id),
      eventType: booking.eventType,
      eventDate: booking.eventDate?.toISOString?.() ?? null,
      packageName: booking.packageSnapshot?.name ?? "Package unavailable",
      totalAmount:
        booking.totalAmount?.toString?.() ?? String(booking.totalAmount ?? "0"),
      bookingStatus: booking.bookingStatus,
      paymentStatus: booking.paymentStatus,
      createdAt: booking.createdAt?.toISOString?.() ?? null,
    })),
    associatedBookingCount: bookingCount,
  };
}

async function changeUser(
  userId,
  actorId,
  action,
  changes,
  { expectedRole, expectedManagerApplicationStatus } = {},
) {
  return withAdminTransaction(async (session) => {
    await getCollection("adminLocks").updateOne(
      { _id: "active-admin-role-change" },
      {
        $inc: { sequence: 1 },
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true, session },
    );

    const users = getCollection("users");
    const _id = toBetterAuthMongoId(userId);
    const current = await users.findOne(
      { _id },
      { session, projection: USER_PROJECTION },
    );
    if (!current) return null;
    if (expectedRole && current.role !== expectedRole) {
      throw new AppError(
        409,
        "USER_ROLE_CHANGED",
        "Only an existing Customer account can be approved as a Manager.",
      );
    }
    if (
      expectedManagerApplicationStatus &&
      current.managerApplicationStatus !== expectedManagerApplicationStatus
    ) {
      throw new AppError(
        409,
        "MANAGER_APPLICATION_CHANGED",
        "This manager application is no longer awaiting review.",
      );
    }

    const nextRole = changes.role ?? current.role;
    const nextStatus = changes.status ?? current.status ?? "active";
    const effectiveChanges = { ...changes };
    if (
      nextRole === "manager" &&
      current.managerApplicationStatus === "pending" &&
      !("managerApplicationStatus" in effectiveChanges)
    ) {
      effectiveChanges.managerApplicationStatus = "approved";
      effectiveChanges.managerApplicationReviewedAt = new Date().toISOString();
      effectiveChanges.managerApplicationReviewedBy = actorId;
    }
    if (
      nextRole === current.role &&
      nextStatus === (current.status ?? "active") &&
      effectiveChanges.managerApplicationStatus ===
        current.managerApplicationStatus
    ) {
      return serializeUser(current);
    }

    const isRemovingActiveAdmin =
      current.role === "admin" &&
      (current.status ?? "active") === "active" &&
      (nextRole !== "admin" || nextStatus !== "active");
    if (isRemovingActiveAdmin) {
      const activeAdmins = await users.countDocuments(
        { role: "admin", status: "active" },
        { session },
      );
      if (activeAdmins <= 1) {
        throw new AppError(
          409,
          "LAST_ACTIVE_ADMIN",
          "The last active administrator cannot be demoted or deactivated.",
        );
      }
    }

    const result = await users.updateOne(
      { _id, role: current.role, status: current.status },
      {
        $set: {
          ...effectiveChanges,
          updatedAt: new Date(),
        },
      },
      { session },
    );
    if (result.matchedCount !== 1) {
      throw new AppError(
        409,
        "USER_CHANGED",
        "The account changed during this operation. Refresh and try again.",
      );
    }

    const updated = await users.findOne(
      { _id },
      { session, projection: USER_PROJECTION },
    );
    await recordAdminAudit(
      {
        actorId,
        action,
        resourceType: "user",
        resourceId: userId,
        details: {
          previousRole: current.role,
          role: updated.role,
          previousStatus: current.status ?? "active",
          status: updated.status ?? "active",
          previousManagerApplicationStatus:
            current.managerApplicationStatus ?? "none",
          managerApplicationStatus: updated.managerApplicationStatus ?? "none",
        },
      },
      session,
    );
    return serializeUser(updated);
  });
}

export function updateUserRole(userId, role, actorId) {
  return changeUser(userId, actorId, "USER_ROLE_CHANGED", { role });
}

export function updateUserStatus(userId, status, actorId) {
  return changeUser(userId, actorId, "USER_STATUS_CHANGED", { status });
}

export function approveManagerAccount(userId, actorId) {
  return changeUser(
    userId,
    actorId,
    "MANAGER_ACCOUNT_APPROVED",
    { role: "manager" },
    { expectedRole: "customer" },
  );
}

export function reviewManagerApplication(userId, decision, actorId) {
  return changeUser(
    userId,
    actorId,
    `MANAGER_APPLICATION_${decision.toUpperCase()}`,
    {
      ...(decision === "approved" ? { role: "manager" } : {}),
      managerApplicationStatus: decision,
      managerApplicationReviewedAt: new Date().toISOString(),
      managerApplicationReviewedBy: actorId,
    },
    {
      expectedRole: "customer",
      expectedManagerApplicationStatus: "pending",
    },
  );
}

function isDuplicateKeyError(error) {
  return error?.code === 11000;
}

export async function insertManagerAccount({ name, email, password, phone }) {
  const users = getCollection("users");
  const existing = await users.findOne({ email }, { projection: { _id: 1 } });
  if (existing) return { duplicate: true };

  const passwordHash = await hashPassword(password);
  const now = new Date();

  let result;
  try {
    result = await users.insertOne({
      name,
      email,
      emailVerified: false,
      role: "manager",
      status: "active",
      ...(phone ? { phone } : {}),
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) return { duplicate: true };
    throw error;
  }

  const userId = String(result.insertedId);
  try {
    await getCollection("accounts").insertOne({
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    await users.deleteOne({ _id: result.insertedId });
    throw error;
  }

  return { duplicate: false, userId };
}
