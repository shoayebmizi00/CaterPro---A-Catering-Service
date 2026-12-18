import { sendSuccess } from "../../utils/api-response.js";
import {
  editOwnBusinessProfile,
  getOwnBusinessProfile,
  uploadOwnBusinessImage,
} from "./business-profile.service.js";

export async function getOwnBusinessProfileController(request, response) {
  const profile = await getOwnBusinessProfile(request.authenticatedUser.id);
  sendSuccess(response, 200, "Business profile retrieved.", profile);
}

export async function editOwnBusinessProfileController(request, response) {
  const profile = await editOwnBusinessProfile(
    request.authenticatedUser.id,
    request.validated.body,
  );
  sendSuccess(response, 200, "Business profile updated.", profile);
}

export async function uploadOwnBusinessImageController(request, response) {
  const profile = await uploadOwnBusinessImage(
    request.authenticatedUser.id,
    request.file,
  );
  sendSuccess(response, 200, "Business image updated.", profile);
}
