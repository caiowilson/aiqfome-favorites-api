import { Router } from 'express';
import { AddFavoriteUseCase } from '../../../application/favorites/AddFavoriteUseCase';
import { ListFavoritesUseCase } from '../../../application/favorites/ListFavoritesUseCase';
import { RemoveFavoriteUseCase } from '../../../application/favorites/RemoveFavoriteUseCase';
import { clientRepo, favoriteRepo } from '../../persistence/repositories';
import { z } from 'zod';
import { authMiddleware } from '../middlewares/auth';
import { ownershipMiddleware, enforceClientOwnership } from '../middlewares/ownership';

/**
 * Router for favourites. Handles adding, listing and removing favourite
 * products for a given client. All routes are nested under the client
 * resource to reflect the ownership relationship.
 */
const router = Router();

// Instantiate use cases once to reuse repository instances
const addFavourite = new AddFavoriteUseCase(clientRepo, favoriteRepo);
const listFavourites = new ListFavoritesUseCase(clientRepo, favoriteRepo);
const removeFavourite = new RemoveFavoriteUseCase(clientRepo, favoriteRepo);

// Add a product to the client's favourites
/**
 * @openapi
 * /v1/clients/{clientId}/favorites:
 *   post:
 *     summary: Adicionar produto favorito
 *     security: [ { bearerAuth: [] } ]
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [productId]
 *             properties:
 *               productId: { type: integer }
 *     responses:
 *       201:
 *         description: Favorito criado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Favorite' }
 *       404: { description: Cliente ou produto não encontrado }
 *       409: { description: Já favoritado }
 *       401: { description: Não autenticado }
 *       422: { description: Erro de validação }
 */
router.post('/:clientId/favorites', authMiddleware, ownershipMiddleware, async (req, res, next) => {
  const schema = z.object({ productId: z.coerce.number().int().positive() });
  try {
    const data = schema.parse(req.body);
  const client = await clientRepo.findById(req.params.clientId);
  if (!client) return res.status(404).json({ message: 'Client not found' });
  enforceClientOwnership(client, req);
  const fav = await addFavourite.execute(req.params.clientId, data.productId);
    return res.status(201).json(fav);
  } catch (err) {
    return next(err);
  }
});

// List all favourites of a client
/**
 * @openapi
 * /v1/clients/{clientId}/favorites:
 *   get:
 *     summary: Listar favoritos do cliente
 *     security: [ { bearerAuth: [] } ]
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Lista paginada de favoritos
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/PaginatedFavorites' }
 *       404: { description: Cliente não encontrado }
 *       401: { description: Não autenticado }
 *       422: { description: Erro de validação }
 */
router.get('/:clientId/favorites', authMiddleware, ownershipMiddleware, async (req, res, next) => {
  try {
	const client = await clientRepo.findById(req.params.clientId);
	if (!client) return res.status(404).json({ message: 'Client not found' });
	enforceClientOwnership(client, req);
    const qp = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) }).parse(req.query);
    const start = (qp.page - 1) * qp.limit;
    const anyFav: any = favoriteRepo;
    if (typeof anyFav.findPageByClient === 'function') {
      const { rows, total } = await anyFav.findPageByClient(req.params.clientId, start, qp.limit);
      return res.json({ page: qp.page, limit: qp.limit, total, data: rows });
    }
    // fallback to in-memory list + slice
    const list = await listFavourites.execute(req.params.clientId);
    const paged = list.slice(start, start + qp.limit);
    return res.json({ page: qp.page, limit: qp.limit, total: list.length, data: paged });
  } catch (err) {
    return next(err);
  }
});

// Remove a favourite product
/**
 * @openapi
 * /v1/clients/{clientId}/favorites/{productId}:
 *   delete:
 *     summary: Remover favorito
 *     security: [ { bearerAuth: [] } ]
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema: { type: string }
 *       - in: path
 *         name: productId
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       204: { description: Removido }
 *       404: { description: Cliente ou favorito não encontrado }
 *       401: { description: Não autenticado }
 */
router.delete('/:clientId/favorites/:productId', authMiddleware, ownershipMiddleware, async (req, res, next) => {
  try {
    const productId = Number(req.params.productId);
  const client = await clientRepo.findById(req.params.clientId);
  if (!client) return res.status(404).json({ message: 'Client not found' });
  enforceClientOwnership(client, req);
    await removeFavourite.execute(req.params.clientId, productId);
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export { router as favoritesRouter };