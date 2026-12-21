type AuthFlow = "sign-in" | "sign-up";

export function getAuthErrorMessage(code: string | undefined, flow: AuthFlow) {
  switch (code) {
    case "INVALID_ORIGIN":
      return "This site is not configured to accept authentication requests from its current address.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account with this email may already exist. Sign in or use a different email.";
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Email or password is incorrect. Please try again.";
    case "PASSWORD_TOO_SHORT":
      return "Your password does not meet the minimum length requirement.";
    case "PASSWORD_TOO_LONG":
      return "Your password exceeds the maximum length requirement.";
    default:
      return flow === "sign-in"
        ? "Email or password is incorrect. Please try again."
        : "We could not create your account. Check the details or try signing in.";
  }
}
