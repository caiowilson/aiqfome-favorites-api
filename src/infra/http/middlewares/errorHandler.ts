import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../../domain/errors';
import { ZodError } from 'zod';

/**
 * Centralized error handling middleware. Transforms known application
 * errors into corresponding HTTP responses. Unexpected errors are
 * logged to the console and reported as generic 500 Internal Server
 * errors. This function must be registered after all routes.
 */
export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  const traceId = (req as any).traceId;
  if (err instanceof AppError) {
    return res
      .status(err.statusCode)
      .json({ error: { code: err.code, message: err.message, traceId } });
  }
  if (err instanceof ZodError) {
    return res
      .status(422)
      .json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request',
          traceId,
          details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        }
      });
  }
  // eslint-disable-next-line no-console
  console.error(err);
  return res
    .status(500)
    .json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error', traceId } });
}
