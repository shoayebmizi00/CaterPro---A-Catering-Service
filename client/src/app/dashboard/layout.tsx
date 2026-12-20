import type { ReactNode } from "react";
import { DashboardLayoutClient } from "./dashboard-layout-client";

// Private content is intentionally gated on client session and role checks.
export const instant = false;

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardLayoutClient>{children}</DashboardLayoutClient>;
}
