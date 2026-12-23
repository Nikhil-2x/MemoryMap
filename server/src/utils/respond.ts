import type { Pagination } from '@memorymap/shared';
import type { Response } from 'express';

export function respond<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ success: true, data });
}

export const paginate = (page: number, limit: number, total: number): Pagination => ({
  page,
  limit,
  total,
  pages: Math.ceil(total / limit),
});
