import { sendSuccess } from "../../utils/api-response.js";
import {
  approveUserAsManager,
  changeUserRole,
  changeUserStatus,
  createManagerAccount,
  getAdminUser,
  reviewManagerApplicationRequest,
  searchAdminUsers,
} from "./users.service.js";

export async function listAdminUsersController(request, response) {
  const result = await searchAdminUsers(request.validated.query);
  sendSuccess(response, 200, "Users retrieved.", result.data, result.meta);
}

export async function getAdminUserController(request, response) {
  const user = await getAdminUser(request.validated.params.userId);
  sendSuccess(response, 200, "User retrieved.", user);
}

export async function updateUserRole(request, response) {
  const user = await changeUserRole({
    userId: request.validated.params.userId,
    role: request.validated.body.role,
    actorId: request.authenticatedUser.id,
  });

  sendSuccess(response, 200, "User role updated.", user);
}

export async function approveManager(request, response) {
  const user = await approveUserAsManager({
    userId: request.validated.params.userId,
    actorId: request.authenticatedUser.id,
  });
  sendSuccess(response, 200, "Manager account approved.", user);
}

export async function reviewManagerApplicationController(request, response) {
  const user = await reviewManagerApplicationRequest({
    userId: request.validated.params.userId,
    decision: request.validated.body.decision,
    actorId: request.authenticatedUser.id,
  });
  sendSuccess(response, 200, "Manager application reviewed.", user);
}

export async function createManagerAccountController(request, response) {
  const user = await createManagerAccount({
    ...request.validated.body,
    actorId: request.authenticatedUser.id,
  });

  sendSuccess(response, 201, "Manager account created.", user);
}

export async function updateUserStatusController(request, response) {
  const user = await changeUserStatus({
    userId: request.validated.params.userId,
    status: request.validated.body.status,
    actorId: request.authenticatedUser.id,
  });
  sendSuccess(response, 200, "User status updated.", user);
}
