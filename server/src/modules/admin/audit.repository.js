import { registerCollectionIndexes } from "../../database/indexes.js";
import { getCollection } from "../../database/connection.js";
import { toBetterAuthMongoId } from "../../utils/better-auth-id.js";

const SENSITIVE_DETAIL_KEY =
  /password|passwd|secret|token|authorization|cookie|api[_-]?key|card(?:number|no)?|cvv|cvc|security[_-]?code/i;

function isValidCardNumber(value) {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) return false;

  let sum = 0;
  let doubleDigit = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
}

function sanitizeAuditText(value) {
  return value
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]")
    .replace(
      /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
      "[REDACTED JWT]",
    )
    .replace(
      /\b(?:sk|pk)_(?:live|test)_[A-Za-z0-9_]+\b/gi,
      "[REDACTED API KEY]",
    )
    .replace(/\bAIza[A-Za-z0-9_-]{20,}\b/g, "[REDACTED API KEY]")
    .replace(
      /\b(password|passwd|secret|token|api[_ -]?key)\s*[:=]\s*["']?[^,\s;"']+/gi,
      "$1=[REDACTED]",
    )
    .replace(/\b(?:\d[ -]?){13,19}\b/g, (candidate) =>
      isValidCardNumber(candidate)
        ? "[REDACTED PAYMENT CARD]"
        : candidate,
    );
}

function sanitizeAuditDetails(value, key = "") {
  if (SENSITIVE_DETAIL_KEY.test(key)) return "[REDACTED]";
  if (typeof value === "string") return sanitizeAuditText(value);
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeAuditDetails(entry));
  }
  if (value && typeof value === "object") {
    if (value instanceof Date) return value;
    return Object.fromEntries(
      Object.entries(value).map(([entryKey, entryValue]) => [
        entryKey,
        sanitizeAuditDetails(entryValue, entryKey),
      ]),
    );
  }
  return value;
}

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
    details: sanitizeAuditDetails(details),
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
