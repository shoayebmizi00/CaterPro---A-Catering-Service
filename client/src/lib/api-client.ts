import { authClient } from "./auth-client";
import { apiBaseUrl } from "./api-config";

interface ApiErrorDetail {
  code?: string;
  message?: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: ApiErrorDetail[];
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const { data, error } = await authClient.token();
  if (error || !data?.token) {
    throw new ApiRequestError(
      "Your session has expired. Please sign in again.",
      401,
      "UNAUTHENTICATED",
    );
  }

  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Authorization", `Bearer ${data.token}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    credentials: "omit",
    headers,
  });
  const envelope = (await response.json()) as ApiEnvelope<T>;

  if (!response.ok || !envelope.success) {
    const firstError = envelope.errors?.[0];
    throw new ApiRequestError(
      envelope.message || "The API request failed.",
      response.status,
      firstError?.code,
    );
  }

  return envelope.data;
}
