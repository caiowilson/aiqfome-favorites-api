import { z } from 'zod';

// Shared pagination schema and helper to keep page/limit parsing consistent
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export function getPagination(query: unknown) {
  const qp = paginationSchema.parse(query);
  const start = (qp.page - 1) * qp.limit;
  return { ...qp, start };
}
