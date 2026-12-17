import { randomUUID } from "node:crypto";

const SAFE_REQUEST_ID = /^[a-zA-Z0-9._-]{1,128}$/;

export function requestIdMiddleware(request, response, next) {
  const suppliedId = request.get("x-request-id");
  request.id =
    suppliedId && SAFE_REQUEST_ID.test(suppliedId) ? suppliedId : randomUUID();
  response.setHeader("X-Request-Id", request.id);
  next();
}
