import { Request, Response, NextFunction } from 'express';
import { ForbiddenError } from '../../../domain/errors';

// Ownership check: user.id in JWT must match clientId path param (or id)
export function ownershipMiddleware(req: Request, _res: Response, next: NextFunction) {
  const user = (req as any).user as { id?: string } | undefined;
  const targetClientId = req.params.clientId || req.params.id;
  // Allow listing creation route (POST /v1/clients) to pass without check here
  if (!targetClientId) return next();
  // Attach flag so downstream can skip repeated repo fetch if needed
  if (!user || !user.id) return next(new ForbiddenError());
  (req as any).ownershipChecked = true;
  (req as any).requestedClientId = targetClientId;
  // Defer existence validation to route handler/use case; enforce only identity match later
  return next();
}

// Helper after loading client to enforce ownerId match
export function enforceClientOwnership(client: { ownerId: string }, req: Request) {
  const user = (req as any).user as { id: string };
  if (client.ownerId !== user.id) {
    throw new ForbiddenError();
  }
}
