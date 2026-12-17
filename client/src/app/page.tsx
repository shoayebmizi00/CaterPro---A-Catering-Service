export default function Home() {
  return (
    <main className="bg-background flex min-h-screen items-center justify-center px-6 py-16">
      <section className="border-primary w-full max-w-3xl border-l-2 pl-6 sm:pl-10">
        <p className="text-muted-foreground text-sm font-semibold tracking-[0.18em] uppercase">
          Catering service management
        </p>
        <h1 className="text-foreground mt-4 text-5xl font-semibold tracking-tight sm:text-6xl">
          CaterPro
        </h1>
        <p className="text-muted-foreground mt-5 max-w-xl text-lg leading-8">
          The platform foundation is ready. Customer, catering manager, and
          administrator workflows will be added in later development phases.
        </p>
      </section>
    </main>
  );
}
