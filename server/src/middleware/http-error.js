export class HttpError extends Error {
  constructor(statusCode, code, message, field) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
    this.code = code;
    this.field = field;
  }
}
