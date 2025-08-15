import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth';
import { listProducts } from '../../external/FakeStoreService';
import { z } from 'zod';
import { getPagination } from '../utils/pagination';
import { env } from '../../../config/env';

const router = Router();

/**
 * @openapi
 * /v1/products:
 *   get:
 *     summary: Listar produtos (DB-backed when available; fallback to FakeStore)
 *     security: [ { bearerAuth: [] } ]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 20 }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Lista de produtos
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaginatedProducts'
 *       503:
 *         description: Serviço externo indisponível
 *         content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 *       401:
 *         description: Não autenticado
 *         content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 *       422:
 *         description: Erro de validação
 *         content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 */
router.get('/products', authMiddleware, async (req, res, next) => {
  const filtersSchema = z.object({
    search: z.string().min(1).optional(),
    category: z.string().min(1).optional()
  });
  try {
    const { page, limit, start } = getPagination(req.query);
    const qp = filtersSchema.parse(req.query);
    // If DB configured, use server-side listing for scalability
    if (env.dbHost) {
      const { PgProductRepository } = await import('../../persistence/pg/PgProductRepository');
      const repo = new PgProductRepository();
      const { rows, total } = await repo.list({
        offset: start,
        limit,
        search: qp.search,
        category: qp.category
      });
      return res.json({ page, limit, total, data: rows });
    }
    // Fallback: external API + in-memory filter for local/dev
    const all = await listProducts();
    let filtered = all as any[];
    if (qp.search) {
      const s = qp.search.toLowerCase();
      filtered = filtered.filter((p) => p.title?.toLowerCase().includes(s));
    }
    if (qp.category) {
      filtered = filtered.filter((p) => p.category === qp.category);
    }
    const data = filtered.slice(start, start + limit);
    return res.json({ page, limit, total: filtered.length, data });
  } catch (err) {
    return next(err);
  }
});

export { router as productsRouter };
