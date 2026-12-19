import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  replace: vi.fn(),
  setTheme: vi.fn(),
  signOut: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh, replace: mocks.replace }),
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: mocks.setTheme }),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { signOut: mocks.signOut },
}));

vi.mock("sonner", () => ({
  toast: { error: mocks.toastError },
}));

import { DashboardProfileMenu } from "@/components/dashboard/dashboard-profile-menu";

describe("dashboard profile menu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signOut.mockResolvedValue({ error: null });
  });

  it("exposes profile, appearance, and sign out actions from the avatar menu", async () => {
    const user = userEvent.setup();
    render(
      <DashboardProfileMenu
        user={{ name: "Amina Rahman", email: "amina@example.test" }}
        profileHref="/dashboard/manager/business-profile"
        profileLabel="Business profile"
      />,
    );

    const trigger = screen.getByRole("button", {
      name: "Open profile menu for Amina Rahman",
    });
    await user.pointer({ target: trigger, keys: "[MouseLeft]" });

    expect(
      await screen.findByRole("menuitem", { name: "Business profile" }),
    ).toHaveAttribute("href", "/dashboard/manager/business-profile");
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
    await user.click(screen.getByRole("menuitem", { name: "Dark theme" }));
    expect(mocks.setTheme).toHaveBeenCalledWith("dark");
    await user.pointer({ target: trigger, keys: "[MouseLeft]" });
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));

    await waitFor(() => {
      expect(mocks.signOut).toHaveBeenCalledOnce();
      expect(mocks.replace).toHaveBeenCalledWith("/");
      expect(mocks.refresh).toHaveBeenCalledOnce();
    });
  });
});
