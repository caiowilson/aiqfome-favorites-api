import swaggerJsdoc from 'swagger-jsdoc';
import { version } from '../../../package.json';

export const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Favorites API',
      version,
      description: 'API para gerenciamento de clientes e produtos favoritos (FakeStore).'
    },
    servers: [{ url: 'http://localhost:3000', description: 'Local' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      },
      schemas: {
        Client: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            ownerId: { type: 'string' },
            name: { type: 'string' },
            email: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' }
          }
        },
        Favorite: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            clientId: { type: 'string', format: 'uuid' },
            productId: { type: 'integer' },
            productTitle: { type: 'string' },
            productImage: { type: 'string' },
            productPrice: { type: 'number' },
            productRating: { type: 'object' },
            createdAt: { type: 'string', format: 'date-time' }
          }
        },
        Product: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            title: { type: 'string' },
            price: { type: 'number' },
            description: { type: 'string' },
            category: { type: 'string' },
            image: { type: 'string' },
            rating: {
              type: 'object',
              properties: { rate: { type: 'number' }, count: { type: 'integer' } }
            }
          }
        },
        PaginatedClients: {
          type: 'object',
          properties: {
            page: { type: 'integer' },
            limit: { type: 'integer' },
            total: { type: 'integer' },
            data: { type: 'array', items: { $ref: '#/components/schemas/Client' } }
          }
        },
        PaginatedFavorites: {
          type: 'object',
          properties: {
            page: { type: 'integer' },
            limit: { type: 'integer' },
            total: { type: 'integer' },
            data: { type: 'array', items: { $ref: '#/components/schemas/Favorite' } }
          }
        },
        PaginatedProducts: {
          type: 'object',
          properties: {
            page: { type: 'integer' },
            limit: { type: 'integer' },
            total: { type: 'integer' },
            data: { type: 'array', items: { $ref: '#/components/schemas/Product' } }
          }
        },
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
                traceId: { type: 'string' },
                details: { type: 'array', items: { type: 'string' } }
              },
              required: ['code', 'message', 'traceId']
            }
          }
        }
      }
    },
    security: [{ bearerAuth: [] }],
    paths: {
      '/healthz': {
        get: {
          summary: 'Liveness check',
          responses: { '200': { description: 'Service alive' } }
        }
      },
      '/ready': {
        get: {
          summary: 'Readiness check',
          responses: {
            '200': {
              description: 'Ready or degraded',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      status: { type: 'string', enum: ['ready', 'degraded'] },
                      checks: { type: 'object' }
                    }
                  }
                }
              }
            },
            '503': {
              description: 'Not ready',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      status: { type: 'string', enum: ['not_ready'] },
                      checks: { type: 'object' }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  apis: ['src/infra/http/routes/*.ts']
});
