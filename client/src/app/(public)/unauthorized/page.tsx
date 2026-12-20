import type { Metadata } from "next";
import { PageContainer } from "@/components/layout/containers";
import { AccessDenied } from "@/components/auth/access-denied";

export const metadata: Metadata = {
  title: "Access restricted",
  description:
    "This CaterPro area requires a different account role. Sign in with an authorized account or return to your dashboard.",
  robots: { index: false, follow: false },
};

const accessRoles = new Set(["admin", "manager", "customer"]);

export default async function UnauthorizedPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const { role } = await searchParams;
  const accessRole =
    role && accessRoles.has(role)
      ? (role as "admin" | "manager" | "customer")
      : undefined;

  return (
    <main id="main-content" className="py-section flex flex-1 items-center">
      <PageContainer>
        <AccessDenied role={accessRole} />
      </PageContainer>
    </main>
  );
}
