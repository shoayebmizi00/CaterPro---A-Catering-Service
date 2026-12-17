import { RegisterForm } from "@/components/auth/register-form";

interface RegisterPageProps {
  searchParams: Promise<{ callbackURL?: string }>;
}

export default async function RegisterPage({
  searchParams,
}: RegisterPageProps) {
  const { callbackURL = null } = await searchParams;
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-12 sm:px-8">
      <RegisterForm callbackURL={callbackURL} />
    </main>
  );
}
