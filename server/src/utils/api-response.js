export function successResponse(message, data = {}, meta = {}) {
  return {
    success: true,
    message,
    data,
    meta,
  };
}

export function errorResponse(message, errors = []) {
  return {
    success: false,
    message,
    errors,
  };
}

export function sendSuccess(
  response,
  statusCode,
  message,
  data = {},
  meta = {},
) {
  return response.status(statusCode).json(successResponse(message, data, meta));
}

export function sendError(response, statusCode, message, errors = []) {
  return response.status(statusCode).json(errorResponse(message, errors));
}
