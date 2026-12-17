import pinoHttp from "pino-http";
import { logger } from "../config/logger.js";

export function requestLogger() {
  return pinoHttp({
    logger,
    genReqId: (request) => request.id,
    serializers: {
      req: (request) => ({
        id: request.id,
        method: request.method,
        url: request.url.split("?")[0],
        remoteAddress: request.remoteAddress,
      }),
      res: (response) => ({
        statusCode: response.statusCode,
      }),
    },
  });
}
