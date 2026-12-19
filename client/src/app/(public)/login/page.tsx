import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign in to your CaterPro account to manage bookings, payments, and events.",
};

export default function LoginPage() {
  return (
    <main
      id="main-content"
      className="flex flex-1 items-center justify-center px-5 py-12 sm:px-8"
    >
      <Suspense
        fallback={
          <p className="text-muted-foreground text-sm" role="status">
            Loading sign-in form…
          </p>
        }
      >
        <LoginForm />
      </Suspense>
    </main>
  );
}
