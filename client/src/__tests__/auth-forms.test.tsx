import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  searchParams: new URLSearchParams(),
  signInEmail: vi.fn(),
  signInSocial: vi.fn(),
  signUpEmail: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: mocks.replace,
    push: mocks.push,
    refresh: mocks.refresh,
  }),
  useSearchParams: () => mocks.searchParams,
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signIn: {
      email: mocks.signInEmail,
      social: mocks.signInSocial,
    },
    signUp: {
      email: mocks.signUpEmail,
    },
  },
}));

import { LoginForm } from "@/components/auth/login-form";
import { RegisterForm } from "@/components/auth/register-form";

describe("Authentication forms", () => {
  beforeEach(() => {
    mocks.replace.mockReset();
    mocks.push.mockReset();
    mocks.refresh.mockReset();
    mocks.signInEmail.mockReset();
    mocks.signInSocial.mockReset();
    mocks.signUpEmail.mockReset();
    mocks.searchParams = new URLSearchParams();
  });

  it("validates email and password before calling signIn.email", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByLabelText("Email address"), "not-an-email");
    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(mocks.signInEmail).not.toHaveBeenCalled();
  });

  it("shows an alert error when credentials are rejected", async () => {
    const user = userEvent.setup();
    mocks.signInEmail.mockResolvedValue({ error: { message: "Invalid" } });
    render(<LoginForm />);

    await user.type(
      screen.getByLabelText("Email address"),
      "customer@example.test",
    );
    await user.type(screen.getByLabelText("Password"), "ValidPassword123!");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /email or password is incorrect/i,
    );
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("redirects to a safe internal callback path and blocks external open redirects", async () => {
    const user = userEvent.setup();
    mocks.signInEmail.mockResolvedValue({ error: null });
    mocks.searchParams = new URLSearchParams(
      "callbackURL=https://evil.example.invalid/phish",
    );
    render(<LoginForm />);

    await user.type(
      screen.getByLabelText("Email address"),
      "customer@example.test",
    );
    await user.type(screen.getByLabelText("Password"), "ValidPassword123!");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/dashboard"),
    );
  });

  it("surfaces oauth failure parameter cleanly on login page", () => {
    mocks.searchParams = new URLSearchParams("error=oauth");
    render(<LoginForm />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /google sign-in failed/i,
    );
  });

  it("validates registration fields and submits without privileged role/status fields", async () => {
    const user = userEvent.setup();
    mocks.signUpEmail.mockResolvedValue({ error: null });
    render(<RegisterForm callbackURL="/dashboard/customer" />);

    await user.type(screen.getByLabelText("Full name"), "A");
    await user.type(screen.getByLabelText("Email address"), "bad-email");
    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(
      screen.getByRole("button", { name: "Create customer account" }),
    );

    expect(
      await screen.findByText(/between 2 and 100 characters/i),
    ).toBeInTheDocument();
    expect(mocks.signUpEmail).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("Full name"));
    await user.type(screen.getByLabelText("Full name"), "Aisha Rahman");
    await user.clear(screen.getByLabelText("Email address"));
    await user.type(
      screen.getByLabelText("Email address"),
      "aisha@example.test",
    );
    await user.clear(screen.getByLabelText("Password"));
    await user.type(screen.getByLabelText("Password"), "StrongPassword2026!");
    await user.click(
      screen.getByRole("button", { name: "Create customer account" }),
    );

    await waitFor(() => expect(mocks.signUpEmail).toHaveBeenCalledOnce());
    const payload = mocks.signUpEmail.mock.calls[0][0];
    expect(payload).not.toHaveProperty("role");
    expect(payload).not.toHaveProperty("status");
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard/customer");
  });
});
