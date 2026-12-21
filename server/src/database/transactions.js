import { getMongoClient } from "./connection.js";
import { AppError } from "../utils/app-error.js";

function isTransactionsUnsupported(error) {
  return (
    error?.code === 20 ||
    (error?.codeName === "IllegalOperation" &&
      /transaction/i.test(error?.message ?? ""))
  );
}

export async function withMongoTransaction(
  operation,
  {
    unsupportedCode = "TRANSACTIONS_REQUIRED",
    unsupportedMessage = "This operation requires MongoDB transactions. Configure a replica set or MongoDB Atlas.",
  } = {},
) {
  const session = getMongoClient().startSession();
  try {
    return await session.withTransaction(
      () => operation(session),
      {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        readPreference: "primary",
      },
    );
  } catch (error) {
    if (isTransactionsUnsupported(error)) {
      throw new AppError(503, unsupportedCode, unsupportedMessage);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
