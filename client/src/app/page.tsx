import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-16 sm:px-8">
      <section className="w-full max-w-4xl py-10">
        <p className="text-primary text-sm font-semibold tracking-[0.18em] uppercase">
          Catering service management
        </p>
        <h1 className="mt-5 max-w-3xl text-5xl font-semibold tracking-tight sm:text-6xl">
          Good events start with the right team.
        </h1>
        <p className="text-muted-foreground mt-6 max-w-2xl text-lg leading-8">
          Create a CaterPro account to plan your event, connect with catering
          professionals, and keep everything organized in one place.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            className="bg-primary text-primary-foreground rounded-md px-5 py-2.5 text-sm font-medium"
            href="/register"
          >
            Create an account
          </Link>
          <Link
            className="border-border rounded-md border px-5 py-2.5 text-sm font-medium"
            href="/login"
          >
            Sign in
          </Link>
        </div>
      </section>
    </main>
  );
}
