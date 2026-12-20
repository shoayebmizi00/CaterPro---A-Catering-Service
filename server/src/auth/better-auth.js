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

const managerApplicationSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  message: z.string().trim().max(1000).optional(),
});

export function createBetterAuth({
  database = getDatabase(),
  mongoClient = getMongoClient(),
} = {}) {
  if (!env.BETTER_AUTH_SECRET) {
    throw new Error(
      "BETTER_AUTH_SECRET must be configured before auth startup.",
    );
  }

  const socialProviders = {};
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    socialProviders.google = {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    };
  }
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    socialProviders.github = {
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
    };
  }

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
        requestedRole: {
          type: ["customer", "manager"],
          required: false,
          defaultValue: "customer",
          input: true,
        },
        applicationBusinessName: {
          type: "string",
          required: false,
          input: true,
        },
        applicationMessage: {
          type: "string",
          required: false,
          input: true,
        },
        managerApplicationStatus: {
          type: ["none", "pending", "approved", "rejected"],
          required: false,
          defaultValue: "none",
          input: false,
        },
        managerApplicationBusinessName: {
          type: "string",
          required: false,
          input: false,
        },
        managerApplicationMessage: {
          type: "string",
          required: false,
          input: false,
        },
        managerApplicationSubmittedAt: {
          type: "string",
          required: false,
          input: false,
        },
        managerApplicationReviewedAt: {
          type: "string",
          required: false,
          input: false,
        },
        managerApplicationReviewedBy: {
          type: "string",
          required: false,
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
          user.requestedRole === "manager" &&
          !managerApplicationSchema.safeParse({
            businessName: user.applicationBusinessName,
            message: user.applicationMessage,
          }).success
        ) {
          return {
            error: "invalid_manager_application",
            errorDescription: "The manager application details are invalid.",
          };
        }

        if (
          ["google", "github"].includes(source?.oauth?.providerId) &&
          user.emailVerified !== true
        ) {
          return {
            error: "unverified_oauth_email",
            errorDescription:
              "The identity provider must verify the account email address.",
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
          before: async (user) => {
            const {
              requestedRole,
              applicationBusinessName,
              applicationMessage,
              ...userData
            } = user;
            for (const field of [
              "managerApplicationStatus",
              "managerApplicationBusinessName",
              "managerApplicationMessage",
              "managerApplicationSubmittedAt",
              "managerApplicationReviewedAt",
              "managerApplicationReviewedBy",
            ]) {
              delete userData[field];
            }

            const isManagerApplication = requestedRole === "manager";
            return {
              data: {
                ...userData,
                role: "customer",
                status: "active",
                managerApplicationStatus: isManagerApplication
                  ? "pending"
                  : "none",
                ...(isManagerApplication
                  ? {
                      managerApplicationBusinessName:
                        applicationBusinessName.trim(),
                      managerApplicationMessage:
                        applicationMessage?.trim() ?? "",
                      managerApplicationSubmittedAt: new Date().toISOString(),
                    }
                  : {}),
              },
            };
          },
        },
      },
    },
    advanced: {
      useSecureCookies: env.NODE_ENV === "production",
      defaultCookieAttributes: {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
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
