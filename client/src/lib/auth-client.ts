"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins";
import { authBaseUrl } from "./api-config";

export const authClient = createAuthClient({
  baseURL: authBaseUrl,
  fetchOptions: {
    credentials: "include",
    // A sleeping Render free instance can take tens of seconds to wake up.
    // Bound the wait so "Checking session…" and auth forms never hang forever.
    timeout: 15_000,
  },
  sessionOptions: {
    // Session state is fetched once on mount; do not re-request it through the
    // Render backend every time a tab regains focus.
    refetchOnWindowFocus: false,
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
