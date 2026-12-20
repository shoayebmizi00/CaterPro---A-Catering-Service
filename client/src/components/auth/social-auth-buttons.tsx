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
          <span
            aria-hidden="true"
            className="text-brand-gold leading-none font-bold"
          >
            G
          </span>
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
          <span aria-hidden="true" className="text-sm leading-none font-bold">
            GH
          </span>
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
