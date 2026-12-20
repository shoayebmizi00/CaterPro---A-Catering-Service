import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  setTheme: vi.fn(),
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: mocks.setTheme }),
}));

import { DashboardProfileMenu } from "@/components/dashboard/dashboard-profile-menu";

describe("dashboard profile menu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes the profile link and one theme toggle from the avatar menu", async () => {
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
    expect(
      screen.getByRole("menuitem", { name: "Switch to dark mode" }),
    ).toBeVisible();
    expect(screen.queryByRole("menuitem", { name: "Sign out" })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Light theme" })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Dark theme" })).toBeNull();
    await user.click(
      screen.getByRole("menuitem", { name: "Switch to dark mode" }),
    );
    expect(mocks.setTheme).toHaveBeenCalledWith("dark");
  });
});
