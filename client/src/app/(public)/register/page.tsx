import { Suspense } from "react";
import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Create an account",
  description:
    "Create a CaterPro account to plan events, explore packages, or apply to manage a catering business.",
};

interface RegisterPageProps {
  searchParams: Promise<{ callbackURL?: string }>;
}

async function RegisterPageContent({ searchParams }: RegisterPageProps) {
  const { callbackURL = null } = await searchParams;
  return <RegisterForm callbackURL={callbackURL} />;
}

export default function RegisterPage({ searchParams }: RegisterPageProps) {
  return (
    <main
      id="main-content"
      className="flex flex-1 items-center justify-center px-5 py-12 sm:px-8"
    >
      <Suspense
        fallback={
          <p className="text-muted-foreground text-sm" role="status">
            Loading account form…
          </p>
        }
      >
        <RegisterPageContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
