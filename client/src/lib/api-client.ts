import { authClient } from "./auth-client";
import { apiBaseUrl } from "./api-config";

interface ApiErrorDetail {
  code?: string;
  message?: string;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  message?: string;
  data: T;
  meta: Record<string, unknown>;
}

type ApiEnvelope<T> =
  | {
      success: true;
      message?: string;
      data: T;
      meta?: Record<string, unknown>;
      errors?: ApiErrorDetail[];
    }
  | {
      success: false;
      message?: string;
      errors?: ApiErrorDetail[];
    };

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

async function requestApi<T>(
  path: string,
  init: RequestInit = {},
  authenticated: boolean,
): Promise<ApiSuccessEnvelope<T>> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");

  if (authenticated) {
    let tokenResult: Awaited<ReturnType<typeof authClient.token>>;
    try {
      tokenResult = await authClient.token();
    } catch {
      throw new ApiRequestError(
        "The authentication service is temporarily unavailable.",
        503,
        "AUTHENTICATION_UNAVAILABLE",
      );
    }

    const { data, error } = tokenResult;
    if (error || !data?.token) {
      throw new ApiRequestError(
        "Your session has expired. Please sign in again.",
        401,
        "UNAUTHENTICATED",
      );
    }
    headers.set("Authorization", `Bearer ${data.token}`);
  } else {
    headers.delete("Authorization");
  }

  const isFormData =
    typeof FormData !== "undefined" && init.body instanceof FormData;
  if (init.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      credentials: "omit",
      headers,
    });
  } catch (requestError) {
    if (
      requestError instanceof DOMException &&
      requestError.name === "AbortError"
    ) {
      throw requestError;
    }

    throw new ApiRequestError(
      "We could not reach CaterPro. Check your connection and try again.",
      503,
      "NETWORK_ERROR",
    );
  }

  let envelope: ApiEnvelope<T> | null = null;
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "success" in body) {
      envelope = body as ApiEnvelope<T>;
    }
  } catch {
    envelope = null;
  }

  if (!envelope || typeof envelope.success !== "boolean") {
    throw new ApiRequestError(
      "CaterPro returned an unreadable response. Please try again.",
      response.status,
      "INVALID_API_RESPONSE",
    );
  }

  if (!response.ok || !envelope.success) {
    const firstError = envelope.errors?.[0];
    throw new ApiRequestError(
      envelope.message || "The API request failed.",
      response.status,
      firstError?.code,
    );
  }

  return {
    success: true,
    message: envelope.message,
    data: envelope.data,
    meta: envelope.meta ?? {},
  };
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await requestApi<T>(path, init, true);
  return response.data;
}

export function authenticatedApiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<ApiSuccessEnvelope<T>> {
  return requestApi<T>(path, init, true);
}

export function publicApiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<ApiSuccessEnvelope<T>> {
  return requestApi<T>(path, init, false);
}
