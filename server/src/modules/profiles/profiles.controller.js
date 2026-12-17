import { sendSuccess } from "../../utils/api-response.js";
import {
  editOwnProfile,
  getOwnProfile,
  uploadOwnProfileImage,
} from "./profiles.service.js";

export async function getOwnProfileController(request, response) {
  const profile = await getOwnProfile(request.authenticatedUser.id);
  sendSuccess(response, 200, "Profile retrieved.", profile);
}

export async function editOwnProfileController(request, response) {
  const profile = await editOwnProfile(
    request.authenticatedUser.id,
    request.validated.body,
  );
  sendSuccess(response, 200, "Profile updated.", profile);
}

export async function uploadOwnProfileImageController(request, response) {
  const profile = await uploadOwnProfileImage(
    request.authenticatedUser.id,
    request.file,
  );
  sendSuccess(response, 200, "Profile image updated.", profile);
}
