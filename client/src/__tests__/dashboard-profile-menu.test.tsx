import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { DashboardProfileMenu } from "@/components/dashboard/dashboard-profile-menu";

describe("dashboard profile menu", () => {
  it("exposes the profile link without dashboard theme controls", async () => {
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
    expect(screen.queryByRole("menuitem", { name: /theme|mode/i })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Sign out" })).toBeNull();
  });
});
