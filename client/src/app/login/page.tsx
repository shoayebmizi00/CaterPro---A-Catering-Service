import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-12 sm:px-8">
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
