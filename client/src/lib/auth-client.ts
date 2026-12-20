"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins";
import { authBaseUrl } from "./api-config";

export const authClient = createAuthClient({
  baseURL: authBaseUrl,
  fetchOptions: {
    credentials: "include",
  },
  plugins: [
    inferAdditionalFields({
      user: {
        role: { type: "string", required: false, input: false },
        status: { type: "string", required: false, input: false },
        phone: { type: "string", required: false },
        requestedRole: { type: "string", required: false, input: true },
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
      },
    }),
    jwtClient(),
  ],
});
