import { sendSuccess } from "../../utils/api-response.js";

export function getCurrentUser(request, response) {
  const { id, name, email, image, phone, role, status } =
    request.authenticatedUser;

  sendSuccess(response, 200, "Current user retrieved.", {
    id,
    name,
    email,
    image,
    phone,
    role,
    status,
  });
}
