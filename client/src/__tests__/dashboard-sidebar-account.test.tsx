import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  replace: vi.fn(),
  signOut: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh, replace: mocks.replace }),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { signOut: mocks.signOut },
}));

vi.mock("sonner", () => ({
  toast: { error: mocks.toastError },
}));

import {
  DashboardSidebarAccount,
  DashboardSidebarSignOut,
} from "@/components/dashboard/dashboard-sidebar-account";

describe("dashboard sidebar account", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signOut.mockResolvedValue({ error: null });
  });

  it("shows the role and account details at the top of the sidebar", () => {
    render(
      <DashboardSidebarAccount
        user={{ name: "Amina Rahman", email: "amina@example.test" }}
        roleLabel="Catering Manager"
      />,
    );

    expect(screen.getByText("Catering Manager")).toBeVisible();
    expect(screen.getByText("Amina Rahman")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });

  it("signs out from the sidebar sign-out control", async () => {
    const user = userEvent.setup();
    render(<DashboardSidebarSignOut />);
    await user.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => {
      expect(mocks.signOut).toHaveBeenCalledOnce();
      expect(mocks.replace).toHaveBeenCalledWith("/");
      expect(mocks.refresh).toHaveBeenCalledOnce();
    });
  });
});
