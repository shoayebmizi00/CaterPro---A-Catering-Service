import { AppError } from "../../utils/app-error.js";

export function toPaymentMinorUnits(value, code = "PAYMENT_AMOUNT_INVALID") {
  const text = value?.toString?.() ?? String(value ?? "");
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) {
    throw new AppError(
      422,
      code,
      "The payment amount is not a valid BDT amount.",
    );
  }

  const minorUnits =
    BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  if (minorUnits <= 0n || minorUnits > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new AppError(
      422,
      code,
      "The payment amount is outside the supported range.",
    );
  }

  return Number(minorUnits);
}
