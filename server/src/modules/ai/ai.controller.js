import { sendSuccess } from "../../utils/api-response.js";
import { recommendPackages } from "./ai.service.js";

export async function recommendPackagesController(request, response) {
  const result = await recommendPackages(request.validated.body);
  sendSuccess(
    response,
    200,
    "Catering recommendations retrieved.",
    result,
  );
}
