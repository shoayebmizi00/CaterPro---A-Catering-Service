import { registerCollectionIndexes } from "../../database/indexes.js";
import { getCollection } from "../../database/connection.js";
import { toBetterAuthMongoId } from "../../utils/better-auth-id.js";

registerCollectionIndexes("auditLogs", [
  {
    key: { createdAt: -1, _id: -1 },
    name: "admin_audit_recent",
  },
  {
    key: { resourceType: 1, resourceId: 1, createdAt: -1 },
    name: "admin_audit_resource",
  },
]);

export async function recordAdminAudit(
  { actorId, action, resourceType, resourceId, details = {} },
  session,
) {
  const record = {
    actorId,
    action,
    resourceType,
    resourceId: resourceId == null ? null : String(resourceId),
    details,
    createdAt: new Date(),
  };
  await getCollection("auditLogs").insertOne(
    record,
    session ? { session } : undefined,
  );
  return record;
}

export async function listRecentAdminActivity(limit = 10) {
  const entries = await getCollection("auditLogs")
    .find({}, { projection: { actorId: 1, action: 1, resourceType: 1, resourceId: 1, details: 1, createdAt: 1 } })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .toArray();
  const actorIds = [
    ...new Set(entries.map((entry) => entry.actorId).filter(Boolean)),
  ];
  const actors = actorIds.length
    ? await getCollection("users")
        .find(
          { _id: { $in: actorIds.map(toBetterAuthMongoId) } },
          { projection: { name: 1 } },
        )
        .toArray()
    : [];
  const actorsById = new Map(
    actors.map((actor) => [String(actor._id), actor.name]),
  );
  return entries.map((entry) => ({
    id: String(entry._id),
    actorId: entry.actorId,
    actorName: actorsById.get(String(toBetterAuthMongoId(entry.actorId))) ?? null,
    action: entry.action,
    resourceType: entry.resourceType,
    resourceId: entry.resourceId,
    details: entry.details ?? {},
    createdAt: entry.createdAt?.toISOString?.() ?? null,
  }));
}
