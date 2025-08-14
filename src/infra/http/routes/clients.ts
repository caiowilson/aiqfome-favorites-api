import { Router } from 'express';
import { CreateClientUseCase } from '../../../application/clients/CreateClientUseCase';
import { GetClientsUseCase } from '../../../application/clients/GetClientsUseCase';
import { UpdateClientUseCase } from '../../../application/clients/UpdateClientUseCase';
import { DeleteClientUseCase } from '../../../application/clients/DeleteClientUseCase';
import { clientRepo } from '../../persistence/repositories';
import { z } from 'zod';
import { authMiddleware } from '../middlewares/auth';
import { ownershipMiddleware, enforceClientOwnership } from '../middlewares/ownership';

/**
 * Router for client resources. Defines CRUD endpoints for clients and
 * delegates business logic to use cases. Each handler validates input
 * using Zod schemas and passes errors to the centralized error handler.
 */
const router = Router();

// Instantiate use cases once per router to reuse repository instances
const createClient = new CreateClientUseCase(clientRepo);
const listClients = new GetClientsUseCase(clientRepo);
const updateClient = new UpdateClientUseCase(clientRepo);
const deleteClient = new DeleteClientUseCase(clientRepo);

// Create a new client
/**
 * @openapi
 * /v1/clients:
 *   post:
 *     summary: Criar cliente
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email]
 *             properties:
 *               name: { type: string }
 *               email: { type: string, format: email }
 *     responses:
 *       201:
 *         description: Cliente criado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Client'
 *       409:
 *         description: E-mail duplicado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Não autenticado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 *       422:
 *         description: Erro de validação
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 */
router.post('/', authMiddleware, async (req, res, next) => {
  const schema = z.object({
    name: z.string().min(1),
    email: z.string().email(),
  });
  try {
    const data = schema.parse(req.body);
  const user = (req as any).user as { id: string };
  const client = await createClient.execute({ ...data, ownerId: user.id });
    return res.status(201).json(client);
  } catch (err) {
    return next(err);
  }
});

// List all clients
/**
 * @openapi
 * /v1/clients:
 *   get:
 *     summary: Listar clientes do usuário autenticado
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 20 }
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de clientes
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/PaginatedClients' }
 *       401:
 *         description: Não autenticado
 *         content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 *       422:
 *         description: Erro de validação
 *         content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 */
router.get('/', authMiddleware, async (req, res, next) => {
  try {
    const qp = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) }).parse(req.query);
    const user = (req as any).user as { id: string };
    const start = (qp.page - 1) * qp.limit;
    // If underlying repo supports findPage use it; else fallback to slice
    const repoAny: any = clientRepo;
    if (typeof repoAny.findPage === 'function') {
      const { rows, total } = await repoAny.findPage(start, qp.limit, user.id);
      return res.json({ page: qp.page, limit: qp.limit, total, data: rows });
    } else {
      const all = await listClients.execute(user.id);
      const paged = all.slice(start, start + qp.limit);
      return res.json({ page: qp.page, limit: qp.limit, total: all.length, data: paged });
    }
  } catch (err) {
    return next(err);
  }
});

// Show a single client by ID
/**
 * @openapi
 * /v1/clients/{id}:
 *   get:
 *     summary: Obter cliente
 *     security: [ { bearerAuth: [] } ]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Cliente
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Client' }
 *       404:
 *         description: Não encontrado
 *         content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 *       401: { description: Não autenticado, content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } } }
 */
router.get('/:id', authMiddleware, ownershipMiddleware, async (req, res, next) => {
  try {
    const client = await clientRepo.findById(req.params.id);
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }
  enforceClientOwnership(client, req);
    return res.json(client);
  } catch (err) {
    return next(err);
  }
});

// Update a client
/**
 * @openapi
 * /v1/clients/{id}:
 *   patch:
 *     summary: Atualizar cliente
 *     security: [ { bearerAuth: [] } ]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               email: { type: string, format: email }
 *     responses:
 *       200:
 *         description: Cliente atualizado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Client' }
 *       404: { description: Não encontrado }
 *       409: { description: E-mail duplicado }
 *       401: { description: Não autenticado }
 *       422: { description: Erro de validação }
 */
router.patch('/:id', authMiddleware, ownershipMiddleware, async (req, res, next) => {
  const schema = z.object({
    name: z.string().min(1).optional(),
    email: z.string().email().optional(),
  });
  try {
    const data = schema.parse(req.body);
  const existing = await clientRepo.findById(req.params.id);
  if (!existing) return res.status(404).json({ message: 'Client not found' });
  enforceClientOwnership(existing, req);
    const client = await updateClient.execute(req.params.id, data);
    return res.json(client);
  } catch (err) {
    return next(err);
  }
});

// Soft delete a client
/**
 * @openapi
 * /v1/clients/{id}:
 *   delete:
 *     summary: Remover (soft delete) cliente
 *     security: [ { bearerAuth: [] } ]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       204: { description: Removido }
 *       404: { description: Não encontrado }
 *       401: { description: Não autenticado }
 */
router.delete('/:id', authMiddleware, ownershipMiddleware, async (req, res, next) => {
  try {
  const existing = await clientRepo.findById(req.params.id);
  if (!existing) return res.status(404).json({ message: 'Client not found' });
  enforceClientOwnership(existing, req);
    await deleteClient.execute(req.params.id);
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export { router as clientsRouter };