export function validateRequest(schemas) {
  return (request, response, next) => {
    try {
      request.validated = {};
      for (const [location, schema] of Object.entries(schemas)) {
        if (schema) {
          request.validated[location] = schema.parse(request[location] ?? {});
        }
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
