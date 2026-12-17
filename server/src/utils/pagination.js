import { paginationQuerySchema } from "../validators/common.validation.js";

export function parsePagination(query = {}) {
  const { page, limit } = paginationQuerySchema.parse(query);

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
}
