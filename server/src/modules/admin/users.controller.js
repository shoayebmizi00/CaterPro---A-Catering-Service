import { sendSuccess } from "../../utils/api-response.js";
import { changeUserRole } from "./users.service.js";

export async function updateUserRole(request, response) {
  const user = await changeUserRole({
    userId: request.validated.params.userId,
    role: request.validated.body.role,
    actorId: request.authenticatedUser.id,
  });

  sendSuccess(response, 200, "User role updated.", user);
}
