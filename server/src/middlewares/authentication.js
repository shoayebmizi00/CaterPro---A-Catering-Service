import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "../config/env.js";
import { getCollection } from "../database/connection.js";
import { AppError } from "../utils/app-error.js";
import { toBetterAuthMongoId } from "../utils/better-auth-id.js";

const ALLOWED_ROLES = new Set(["admin", "manager", "customer"]);
let remoteJwks;

function getRemoteJwks() {
  if (!remoteJwks) {
    remoteJwks = createRemoteJWKSet(new URL(env.JWT_JWKS_URL));
  }
  return remoteJwks;
}

async function findUserById(userId) {
  return getCollection("users").findOne(
    { _id: toBetterAuthMongoId(userId) },
    {
      projection: {
        _id: 1,
        name: 1,
        email: 1,
        image: 1,
        phone: 1,
        role: 1,
        status: 1,
      },
    },
  );
}

export function createRequireAuth({
  jwks = getRemoteJwks(),
  loadUser = findUserById,
} = {}) {
  return async function requireAuth(request, response, next) {
    const authorization = request.get("authorization");
    const match =
      typeof authorization === "string" &&
      authorization.match(/^Bearer ([^\s]+)$/i);

    if (!match) {
      next(
        new AppError(
          401,
          "UNAUTHENTICATED",
          "A valid bearer token is required.",
        ),
      );
      return;
    }

    let payload;
    try {
      ({ payload } = await jwtVerify(match[1], jwks, {
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        algorithms: ["EdDSA"],
      }));
    } catch {
      next(
        new AppError(
          401,
          "INVALID_TOKEN",
          "The bearer token is invalid or expired.",
        ),
      );
      return;
    }

    if (
      typeof payload.sub !== "string" ||
      payload.sub.length === 0 ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000) ||
      payload.tokenUse !== "caterpro-api"
    ) {
      next(
        new AppError(
          401,
          "INVALID_TOKEN",
          "The bearer token is invalid or expired.",
        ),
      );
      return;
    }

    const user = await loadUser(payload.sub);
    if (!user) {
      next(
        new AppError(401, "UNAUTHENTICATED", "The account is not available."),
      );
      return;
    }

    if (user.status !== "active") {
      next(new AppError(403, "ACCOUNT_INACTIVE", "The account is inactive."));
      return;
    }

    if (!ALLOWED_ROLES.has(user.role)) {
      next(
        new AppError(403, "FORBIDDEN", "The account has no permitted role."),
      );
      return;
    }

    request.authenticatedUser = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      image: user.image ?? null,
      phone: user.phone ?? null,
      role: user.role,
      status: user.status,
    };
    next();
  };
}

export const requireAuth = createRequireAuth();
