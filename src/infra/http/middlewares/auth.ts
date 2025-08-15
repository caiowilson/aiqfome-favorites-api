import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../../config/env';
import { UnauthorizedError } from '../../../domain/errors';

/**
 * Express middleware that verifies a Bearer token and attaches the decoded
 * payload to the request object. If the token is missing or invalid,
 * an UnauthorizedError is passed to the error handler. Only routes
 * protected by this middleware require authentication.
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new UnauthorizedError());
  }
  const token = authHeader.substring('Bearer '.length);
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    // Attach the decoded token to the request for later use
    (req as any).user = decoded;
    return next();
  } catch (err) {
    return next(new UnauthorizedError());
  }
}

/** Admin-only guard; requires authMiddleware to have already populated req.user */
export function adminGuard(req: Request, _res: Response, next: NextFunction) {
  const user = (req as any).user;
  if (!user || user.role !== 'admin') {
    return next(new UnauthorizedError());
  }
  return next();
}
