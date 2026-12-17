export default function DashboardPage() {
  return (
    <section>
      <h2 className="text-xl font-semibold">Your CaterPro account</h2>
      <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
        Your account is authenticated and its current role has been verified by
        the CaterPro API. Role-specific booking and business tools will appear
        here as their modules are implemented.
      </p>
    </section>
  );
}
