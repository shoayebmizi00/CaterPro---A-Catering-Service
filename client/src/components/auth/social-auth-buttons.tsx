"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { getSafeCallbackPath } from "@/lib/auth-redirect";

type SocialProvider = "google" | "github";

const providerLabels: Record<SocialProvider, string> = {
  google: "Google",
  github: "GitHub",
};

export function SocialAuthButtons({
  callbackURL,
  disabled = false,
  onError,
}: {
  callbackURL: string | null;
  disabled?: boolean;
  onError: (message: string) => void;
}) {
  const [pendingProvider, setPendingProvider] = useState<SocialProvider | null>(
    null,
  );

  async function signInWith(provider: SocialProvider) {
    setPendingProvider(provider);
    onError("");
    const callbackPath = getSafeCallbackPath(
      callbackURL,
      window.location.origin,
    );
    const errorCallbackURL = new URL("/login", window.location.origin);
    errorCallbackURL.searchParams.set("error", "oauth");
    errorCallbackURL.searchParams.set("provider", provider);
    if (callbackPath !== "/dashboard") {
      errorCallbackURL.searchParams.set("callbackURL", callbackPath);
    }

    try {
      const { error } = await authClient.signIn.social({
        provider,
        callbackURL: `${window.location.origin}${callbackPath}`,
        errorCallbackURL: errorCallbackURL.toString(),
      });
      if (error) {
        onError(
          `${providerLabels[provider]} sign-in failed. Please try again.`,
        );
      }
    } catch {
      onError(
        `${providerLabels[provider]} sign-in is temporarily unavailable.`,
      );
    } finally {
      setPendingProvider(null);
    }
  }

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Button
          type="button"
          variant="outline"
          className="w-full justify-center gap-2"
          disabled={disabled || pendingProvider !== null}
          onClick={() => void signInWith("google")}
        >
          <svg
            aria-hidden="true"
            className="size-4"
            viewBox="0 0 48 48"
            fill="none"
          >
            <path
              fill="#4285F4"
              d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"
            />
            <path
              fill="#34A853"
              d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"
            />
            <path
              fill="#FBBC05"
              d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z"
            />
            <path
              fill="#EA4335"
              d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z"
            />
          </svg>
          {pendingProvider === "google"
            ? "Connecting…"
            : "Continue with Google"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full justify-center gap-2"
          disabled={disabled || pendingProvider !== null}
          onClick={() => void signInWith("github")}
        >
          <svg
            aria-hidden="true"
            className="size-4 fill-current"
            viewBox="0 0 24 24"
          >
            <path d="M12 .9a11.1 11.1 0 0 0-3.5 21.6c.6.1.8-.2.8-.5v-2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.6-1.3-1.6-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.8 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.5-2.7 5.5-5.3 5.8.4.3.7 1 .7 2v3c0 .3.2.6.8.5A11.1 11.1 0 0 0 12 .9Z" />
          </svg>
          {pendingProvider === "github"
            ? "Connecting…"
            : "Continue with GitHub"}
        </Button>
      </div>
      <div className="text-muted-foreground my-6 flex items-center gap-3 text-xs">
        <span className="bg-border h-px flex-1" />
        <span>OR WITH EMAIL</span>
        <span className="bg-border h-px flex-1" />
      </div>
    </>
  );
}
