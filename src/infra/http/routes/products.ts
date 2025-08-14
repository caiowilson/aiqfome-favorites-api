import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth';
import { listProducts } from '../../external/FakeStoreService';
import { z } from 'zod';

const router = Router();

/**
 * @openapi
 * /v1/products:
 *   get:
 *     summary: Listar produtos da FakeStore (cache + circuit breaker)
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
  const schema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().min(1).optional(),
    category: z.string().min(1).optional(),
  });
  try {
    const qp = schema.parse(req.query);
    const all = await listProducts();
    // Optional in-memory filtering
    let filtered = all as any[];
    if (qp.search) {
      const s = qp.search.toLowerCase();
      filtered = filtered.filter(p => p.title?.toLowerCase().includes(s));
    }
    if (qp.category) {
      filtered = filtered.filter(p => p.category === qp.category);
    }
    const start = (qp.page - 1) * qp.limit;
    const data = filtered.slice(start, start + qp.limit);
    return res.json({ page: qp.page, limit: qp.limit, total: filtered.length, data });
  } catch (err) {
    return next(err);
  }
});

export { router as productsRouter };