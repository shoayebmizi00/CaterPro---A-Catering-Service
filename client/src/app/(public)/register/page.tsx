import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Create an account",
  description:
    "Create a CaterPro customer account to request catering packages and track events.",
};

interface RegisterPageProps {
  searchParams: Promise<{ callbackURL?: string }>;
}

export default async function RegisterPage({
  searchParams,
}: RegisterPageProps) {
  const { callbackURL = null } = await searchParams;
  return (
    <main
      id="main-content"
      className="flex flex-1 items-center justify-center px-5 py-12 sm:px-8"
    >
      <RegisterForm callbackURL={callbackURL} />
    </main>
  );
}
