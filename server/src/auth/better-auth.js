import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { jwt } from "better-auth/plugins";
import { z } from "zod";
import { env } from "../config/env.js";
import { getDatabase, getMongoClient } from "../database/connection.js";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email(),
  phone: z
    .string()
    .regex(/^[0-9+() -]{7,20}$/)
    .optional(),
  image: z
    .url()
    .refine((value) => new URL(value).protocol === "https:")
    .optional(),
});

export function createBetterAuth({
  database = getDatabase(),
  mongoClient = getMongoClient(),
} = {}) {
  if (!env.BETTER_AUTH_SECRET) {
    throw new Error("BETTER_AUTH_SECRET must be configured before auth startup.");
  }

  const socialProviders =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {};

  return betterAuth({
    appName: "CaterPro",
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: env.CLIENT_ORIGINS,
    database: mongodbAdapter(database, { client: mongoClient }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
    },
    socialProviders,
    account: {
      modelName: "accounts",
      accountLinking: {
        enabled: true,
        allowDifferentEmails: false,
      },
    },
    user: {
      modelName: "users",
      additionalFields: {
        role: {
          type: ["admin", "manager", "customer"],
          required: false,
          defaultValue: "customer",
          input: false,
        },
        status: {
          type: ["active", "inactive"],
          required: false,
          defaultValue: "active",
          input: false,
        },
        phone: {
          type: "string",
          required: false,
          input: true,
        },
      },
      validateUserInfo: ({ user, source }) => {
        const profile = profileSchema.safeParse({
          name: user.name,
          email: user.email,
          phone: user.phone ?? undefined,
          image: user.image ?? undefined,
        });

        if (!profile.success) {
          return {
            error: "invalid_user_info",
            errorDescription: "The submitted profile information is invalid.",
          };
        }

        if (
          source?.oauth?.providerId === "google" &&
          user.emailVerified !== true
        ) {
          return {
            error: "unverified_google_email",
            errorDescription: "Google must verify the account email address.",
          };
        }
      },
    },
    session: {
      modelName: "sessions",
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    verification: {
      modelName: "verifications",
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: {
              ...user,
              role: "customer",
              status: "active",
            },
          }),
        },
      },
    },
    advanced: {
      useSecureCookies: env.NODE_ENV === "production",
      defaultCookieAttributes: {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: env.NODE_ENV === "production" ? "none" : "lax",
      },
      database: {
        joins: true,
      },
    },
    plugins: [
      jwt({
        jwks: {
          rotationInterval: 60 * 60 * 24 * 30,
          gracePeriod: 60 * 60 * 24 * 30,
          keyPairConfig: {
            alg: "EdDSA",
            crv: "Ed25519",
          },
        },
        jwt: {
          issuer: env.JWT_ISSUER,
          audience: env.JWT_AUDIENCE,
          expirationTime: "15m",
          getSubject: ({ user }) => user.id,
          definePayload: () => ({ tokenUse: "caterpro-api" }),
        },
      }),
    ],
  });
}
