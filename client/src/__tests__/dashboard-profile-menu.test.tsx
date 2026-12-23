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

import { DashboardProfileMenu } from "@/components/dashboard/dashboard-profile-menu";

function renderMenu() {
  return render(
    <DashboardProfileMenu
      user={{ name: "Amina Rahman", email: "amina@example.test" }}
      profileHref="/dashboard/manager/business-profile"
      profileLabel="Business profile"
    />,
  );
}

async function openProfileMenu() {
  const user = userEvent.setup();
  const trigger = screen.getByRole("button", {
    name: "Open profile menu for Amina Rahman",
  });
  await user.pointer({ target: trigger, keys: "[MouseLeft]" });
  return user;
}

describe("dashboard profile menu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signOut.mockResolvedValue({ error: null });
  });

  it("exposes the profile link without dashboard theme controls", async () => {
    renderMenu();
    await openProfileMenu();

    expect(
      await screen.findByRole("menuitem", { name: "Business profile" }),
    ).toHaveAttribute("href", "/dashboard/manager/business-profile");
    expect(screen.queryByRole("menuitem", { name: /theme|mode/i })).toBeNull();
  });

  it("signs out from the profile dropdown", async () => {
    renderMenu();
    const user = await openProfileMenu();

    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));

    await waitFor(() => {
      expect(mocks.signOut).toHaveBeenCalledOnce();
      expect(mocks.replace).toHaveBeenCalledWith("/");
      expect(mocks.refresh).toHaveBeenCalledOnce();
    });
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it("shows an error when sign out fails", async () => {
    mocks.signOut.mockResolvedValueOnce({ error: { message: "Failed" } });
    renderMenu();
    const user = await openProfileMenu();

    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Unable to sign out. Please try again.",
      );
    });
    expect(mocks.replace).not.toHaveBeenCalled();
  });
});
