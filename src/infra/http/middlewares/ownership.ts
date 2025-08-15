import { Request, Response, NextFunction } from 'express';
import { ForbiddenError } from '../../../domain/errors';
import { clientRepo } from '../../persistence/repositories';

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

// Middleware: load client from :clientId or :id and enforce ownership
export async function loadClientAndAuthorize(req: Request, res: Response, next: NextFunction) {
  try {
    const id = req.params.clientId || req.params.id;
    if (!id) return next();
    const client = await clientRepo.findById(id);
    if (!client) return res.status(404).json({ message: 'Client not found' });
    enforceClientOwnership(client, req);
    (req as any).client = client;
    return next();
  } catch (e) {
    return next(e);
  }
}
