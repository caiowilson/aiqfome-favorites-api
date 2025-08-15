# Aiqfome Favorites API

Simple Node.js + TypeScript API to manage clients and their favorite products (fetched from FakeStore API). Includes JWT auth (demo), in-memory repositories, caching, observability (metrics, structured errors, correlation IDs), and Vitest e2e tests.

## Table of Contents

- [Aiqfome Favorites API](#aiqfome-favorites-api)
  - [Table of Contents](#table-of-contents)
  - [Design rationale](#design-rationale)
  - [Features](#features)
  - [Folder structure](#folder-structure)
  - [Development](#development)
    - [Products listing at scale](#products-listing-at-scale)
  - [Build](#build)
  - [Docker (recommended)](#docker-recommended)
    - [Docker Compose (API + Postgres)](#docker-compose-api--postgres)
      - [Authentication \& Admin Seed](#authentication--admin-seed)
      - [Security \& Hardening](#security--hardening)
    - [Environment Variables](#environment-variables)
  - [API docs \& Postman artifacts](#api-docs--postman-artifacts)
  - [Scaling Notes](#scaling-notes)
  - [Português (Brasil)](#português-brasil)
    - [Visão Geral](#visão-geral)
    - [Racionalização das escolhas do design](#racionalização-das-escolhas-do-design)
    - [Funcionalidades](#funcionalidades)
    - [Desenvolvimento](#desenvolvimento)
    - [Build (Compilação)](#build-compilação)
    - [Docker Compose (recomendado)](#docker-compose-recomendado)
      - [Autenticação \& Usuário Admin](#autenticação--usuário-admin)
      - [Segurança \& Hardening](#segurança--hardening)
  - [Próximos / recomendados\*\*](#próximos--recomendados)
    - [Variáveis de Ambiente (ver `.env.example`)](#variáveis-de-ambiente-ver-envexample)
    - [Escalabilidade / Próximos Passos](#escalabilidade--próximos-passos)
    - [Listagem de produtos em escala](#listagem-de-produtos-em-escala)

## Design rationale

This API deliberately uses Express instead of heavier frameworks such as NestJS or Next.js because:

- Simplicity and flexibility – Express is a fast, unopinionated, minimalist web framework (see the official docs at [expressjs.com](https://expressjs.com/)). It adds a thin layer of routing and middleware without hiding Node.js features, so adding JWT authentication, rate limiting, caching, or logging is straightforward, and you can structure your code however you like. For a small API with no front-end, frameworks like Next.js (designed for React-based server-rendered pages) or NestJS (which adds Angular-style modules and dependency injection) introduce unnecessary complexity. NestJS even uses Express under the hood, so Express middleware can be reused when the project grows.

- Clear separation of concerns – The code is organised into controllers, services, and repositories. This hints at a hexagonal (ports-and-adapters) approach, where domain logic sits at the core and communicates with external systems through abstract ports. By isolating business rules from frameworks and infrastructure, it becomes easy to swap the HTTP framework or database by providing new adapters while leaving the core untouched. This design also makes unit testing simpler because the core can be tested in isolation.

- Clean and SOLID principles – Clean architecture emphasises separating the core from user interfaces, databases, and other external concerns, and inverting dependencies so that outer layers depend on abstractions defined in the core. The single-responsibility principle (part of SOLID) states that each class should have only one reason to change. In this project, controllers handle HTTP details, services handle business logic, and repositories handle persistence. Following these principles makes the code easier to understand, test, and extend.

By using Express as a lightweight foundation and organising the code with hexagonal and clean-architecture patterns, the project remains easy to maintain today and ready to scale tomorrow.

## Features

- CRUD for clients (soft delete)
- Add / list / remove favorites with product snapshot
- FakeStore product fetch with in-memory TTL cache
- JWT auth middleware + /v1/login demo endpoint + /v1/me current user
- Admin seed user (env-configurable) with role-based (admin) example endpoint
- Centralized error handling
- OpenAPI (Swagger UI) at /docs
- Rate limiting (global + login-specific), CORS, logging (pino)
- Health & readiness probes (/healthz, /ready)
- Security headers (helmet), password hashing (bcrypt), lockout/backoff on failed logins

## Folder structure

This service follows a clean layering that maps to common Clean/Hexagonal Architecture terms:

- `src/domain` — pure domain (entities, errors, repository interfaces). No framework or IO code.
- `src/application` — use cases/business rules orchestrating domain and ports.
- `src/infra` — adapters and IO (HTTP server, external services, persistence implementations).
  - `infra/http` — Express server, routes, middlewares, Swagger wiring.
  - `infra/persistence` — in-memory and Postgres repositories; `pg/` contains DB-specific code.
  - `infra/external` — HTTP clients for third-party APIs (e.g., FakeStore).
- `src/config` — environment and runtime configuration.
- `scripts/` — maintenance/export scripts (OpenAPI → Postman, etc.).
- `migrations/` — SQL migrations applied on startup when Postgres is configured.
- `tests/` — unit and e2e tests (Vitest).
- `artifacts/postman` — generated API artifacts (OpenAPI JSON, Postman collection, env).

The key idea: domain and application are framework-agnostic; infra can be swapped without touching core logic.

## Development

Install deps and run dev server:

```bash
pnpm install
pnpm dev
```

Run tests:

```bash
pnpm test
```

Other useful scripts:

- Tests: `pnpm test:unit`, `pnpm test:e2e`, `pnpm test:watch`, `pnpm test:coverage`, `pnpm test:coverage:c8`, `pnpm test:ci`
- Lint/format: `pnpm lint`, `pnpm lint:fix`, `pnpm format`
- Docker helpers: `pnpm docker:up`, `pnpm docker:rebuild`, `pnpm docker:down`

### Products listing at scale

- When database env vars are set, `/v1/products` uses the `products` table with server-side filters and pagination. Apply migrations (004_products.sql) and populate via a periodic sync from FakeStore API.
- Without DB config, it falls back to querying FakeStore and filtering in-memory (suitable for dev only).
- Caveat: The product sync included here is a simple initial pull to make the table usable. For production, schedule a periodic sync (cron/worker) and add monitoring/retries.

## Build

```bash
pnpm build
pnpm start
```

## Docker (recommended)

Build image:

```bash
docker build -t favorites-api .
```

Run:

```bash
docker run -p 3000:3000 favorites-api
```

Health:

```bash
curl http://localhost:3000/healthz
```

### Docker Compose (API + Postgres)

Unified (hot reload) API + Postgres:

```bash
docker compose up --build api db
```

This uses the `dev` stage (hot reload with ts-node-dev). Re-run with `--build` after adding dependencies; for code-only edits skip `--build`.

Access API:

- <http://localhost:3000>

Swagger: <http://localhost:3000/docs> (or :3001 for dev)
Metrics: <http://localhost:3000/metrics>
Health: <http://localhost:3000/healthz> • Readiness: <http://localhost:3000/ready>

Database migrations run automatically on startup (SQL files in migrations/). For dev you can modify a migration and restart the dev service (non‑destructive if guarded with IF NOT EXISTS).

#### Authentication & Admin Seed

The app seeds (on startup) an admin user using environment variables:

```bash
ADMIN_USER_ID=admin-user        # if not a valid UUID a random one will be generated
ADMIN_USER_EMAIL=admin@example.com
ADMIN_USER_NAME=Admin
ADMIN_PASSWORD=Admin123!
```

Quick start flow:

1. Obtain a token (password required; default seeded password shown below):

```bash
curl -s -X POST http://localhost:3000/v1/login -H 'Content-Type: application/json' -d '{"password":"Admin123!"}' | jq
```

1. Call a protected endpoint:

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/v1/login -H 'Content-Type: application/json' -d '{"password":"Admin123!"}' | jq -r .token)
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/v1/me
```

1. Admin-only example endpoint:

```bash
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/v1/admin/clients
```

Custom user for local testing (no admin role):

```bash
curl -s -X POST http://localhost:3000/v1/login \
  -H 'Content-Type: application/json' \
  -d '{"id":"tester-1","email":"tester1@example.com","password":"anything"}'
```

Returned JWT payload shape: `{ id: string, role?: 'admin' }` (role present only for admin).

#### Security & Hardening

Current safeguards (demo scope):

- Password hashing: seeded admin password stored as bcrypt hash (cost 10). Change `ADMIN_PASSWORD` immediately in any non-local environment.
- Password policy: minimum 8 characters (basic demo policy; strengthen in production).
- JWT secrets: default `supersecret` is for local dev only – always set a strong `JWT_SECRET`.
- Helmet: standard security headers (X-Content-Type-Options, HSTS, etc.).
- Rate limiting: global limiter + dedicated, tighter login limiter to slow brute force.
- Exponential backoff & temporary lockout: repeated failed logins incur increasing delay (resets on success). Stored in-memory (not distributed – resets on restart).
- Error responses avoid leaking whether a user (admin) exists beyond generic invalid credentials messaging.

### Environment Variables

Core:

- `PORT` (default 3000)
- `JWT_SECRET` (default 'supersecret')

External API:

- `FAKESTORE_BASE_URL` (override FakeStore endpoint)
- `PRODUCT_FETCH_TIMEOUT_MS` (default 3000)

Database (enable Postgres persistence when set):

- `DB_HOST`, `DB_PORT` (default 5432), `DB_USER` (default app), `DB_PASSWORD` (default app), `DB_NAME` (default app)

Admin seed (demo auth/testing):

- `ADMIN_USER_ID`, `ADMIN_USER_EMAIL`, `ADMIN_USER_NAME`, `ADMIN_PASSWORD` (bcrypt-hashed on startup)

See `.env.example` for a complete template.

## API docs & Postman artifacts

- Swagger UI is served from the running app at `/docs`.
- Scripts generate OpenAPI and Postman assets into `artifacts/postman/`:
  - `pnpm postman:export` → writes `openapi.json` from the live app/spec
  - `pnpm postman:collection` → converts OpenAPI → `collection.json`
  - `pnpm postman:patch` → applies small tweaks (auth, examples) to the collection
  - `pnpm postman:bootstrap` → runs all of the above
  - `pnpm postman:run` → executes the collection with Newman using the local environment
- Notes:
  - Files under `artifacts/postman/*.json` are generated; prefer regenerating over manual edits.
  - You can import `collection.json` and `favorites-api-local.postman_environment.json` into Postman/Hoppscotch.
  - Override BASE_URL for export: `BASE_URL=http://localhost:3001 pnpm postman:export`.

## Scaling Notes

Already implemented: structured logging (pino), Prometheus metrics, basic circuit breaker, global & login rate limiting, password hashing, security headers.

Next steps for production hardening:

- Move in-memory caches & lockout tracking to Redis (shared state across replicas).
- Stronger password hashing (Argon2id) and configurable cost factors.
- CSRF defenses (if cookies / browser clients) & stricter CORS per environment.
- Add input validation layer (Zod / Joi) with centralized schema errors.
- Introduce refresh tokens & token revocation list (Redis) for logout.
- Full tracing with OpenTelemetry (spans for external calls & DB queries).
- Per-user credential lifecycle (registration, password reset, rotation policies).
- Secrets management via vault/KMS instead of .env in production.
- Container image hardening (distroless / minimal base, non-root user) & SAST/DAST pipeline checks.
- Adopt SECURITY.md and threat model documentation.

## Português (Brasil)

### Visão Geral

API simples em Node.js + TypeScript para gerenciar clientes e seus produtos favoritos (dados vindos da FakeStore API). Inclui autenticação JWT (demo), repositórios em memória ou Postgres, cache em memória, observabilidade (métricas Prometheus, logs estruturados, IDs de correlação), tratamento de erros padronizado e testes e2e com Vitest.

### Racionalização das escolhas do design

Esta API usa propositalmente Express em vez de frameworks mais pesados como NestJS ou Next.js porque:

- Simplicidade e flexibilidade – Express é um framework web rápido, não opinativo e minimalista (veja a documentação oficial em [expressjs.com](https://expressjs.com/)). Ele adiciona uma camada fina de roteamento e middlewares sem esconder os recursos do Node.js, então adicionar autenticação JWT, rate limiting, cache ou logging é direto e você pode estruturar o código como preferir. Para uma API pequena, sem front-end, frameworks como Next.js (focado em páginas server-rendered para React) ou NestJS (que adiciona módulos e injeção de dependências no estilo Angular) trazem complexidade desnecessária. O NestJS inclusive usa Express por baixo dos panos, permitindo reaproveitar middlewares do Express quando o projeto crescer.

- Separação clara de responsabilidades – O código é organizado em controllers, services e repositories. Isso indica uma abordagem hexagonal (ports-and-adapters), em que a lógica de domínio fica no núcleo e se comunica com sistemas externos por meio de portas abstratas. Ao isolar as regras de negócio de frameworks e infraestrutura, fica fácil trocar o framework HTTP ou o banco de dados fornecendo novos adapters, sem tocar no núcleo. Essa organização também facilita testes unitários, pois o core pode ser testado em isolamento.

- Princípios Clean e SOLID – Clean Architecture enfatiza separar o núcleo de interfaces de usuário, bancos de dados e outras preocupações externas, invertendo dependências para que camadas externas dependam de abstrações definidas no core. O princípio da responsabilidade única (parte do SOLID) diz que cada classe deve ter apenas um motivo para mudar. Neste projeto, controllers lidam com detalhes HTTP, services com a lógica de negócio e repositories com persistência. Seguir esses princípios torna o código mais fácil de entender, testar e evoluir.

Ao usar Express como base leve e organizar o código com padrões de arquitetura hexagonal e clean, o projeto permanece fácil de manter hoje e pronto para escalar amanhã.

### Funcionalidades

- CRUD de clientes (soft delete)
- Adicionar / listar / remover favoritos com snapshot do produto
- Busca de produtos da FakeStore com cache TTL em memória + circuit breaker
- Autenticação JWT via middleware e endpoint de login demo (/v1/login) + /v1/me (usuário atual)
- Usuário admin semeado via variáveis de ambiente (role=admin) + endpoint exemplo somente admin
- Tratamento centralizado de erros (schema padrão com code / message / traceId)
- Documentação OpenAPI (Swagger UI) em /docs
- Rate limiting (global + login), CORS, logging (pino), IDs de correlação
- Health (/healthz) e readiness (/ready)
- Cabeçalhos de segurança (helmet), hashing de senha (bcrypt), lockout/backoff em falhas de login
- Métricas Prometheus em /metrics (HTTP, chamadas externas)

### Desenvolvimento

```bash
pnpm install
pnpm dev
```

Testes:

```bash
pnpm test
```

Outros scripts úteis:

- Testes: `pnpm test:unit`, `pnpm test:e2e`, `pnpm test:watch`, `pnpm test:coverage`, `pnpm test:coverage:c8`, `pnpm test:ci`
- Lint/format: `pnpm lint`, `pnpm lint:fix`, `pnpm format`
- Docker: `pnpm docker:up`, `pnpm docker:rebuild`, `pnpm docker:down`
- Postman/OpenAPI: `pnpm postman:export`, `pnpm postman:collection`, `pnpm postman:patch`, `pnpm postman:bootstrap`, `pnpm postman:run`

### Build (Compilação)

```bash
pnpm build
pnpm start
```

### Docker Compose (recomendado)

API unificada (hot reload) + Postgres:

```bash
docker compose up --build api db
```

Usa o estágio `dev` (hot reload com ts-node-dev). Reexecute com `--build` após adicionar dependências; para mudanças só de código pode omitir `--build`.

API:

- <http://localhost:3000>

Swagger: <http://localhost:3000/docs>
Métricas: <http://localhost:3000/metrics>
Saúde: <http://localhost:3000/healthz> • Readiness: <http://localhost:3000/ready>

Migrações de banco rodam automaticamente (arquivos SQL em migrations/).

#### Autenticação & Usuário Admin

Na inicialização a aplicação semeia um usuário admin usando variáveis de ambiente:

```bash
ADMIN_USER_ID=admin-user        # se não for UUID válido um aleatório será gerado
ADMIN_USER_EMAIL=admin@example.com
ADMIN_USER_NAME=Admin
ADMIN_PASSWORD=Admin123!
```

Fluxo rápido:

1. Obter token (senha obrigatória – senha padrão abaixo):

```bash
curl -s -X POST http://localhost:3000/v1/login -H 'Content-Type: application/json' -d '{"password":"Admin123!"}' | jq
```

1. Chamar endpoint protegido:

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/v1/login -H 'Content-Type: application/json' -d '{"password":"Admin123!"}' | jq -r .token)
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/v1/me
```

1. Endpoint somente admin:

```bash
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/v1/admin/clients
```

Usuário customizado (sem role admin):

```bash
curl -s -X POST http://localhost:3000/v1/login \
  -H 'Content-Type: application/json' \
  -d '{"id":"tester-1","email":"tester1@example.com","password":"qualquer"}'
```

Payload do JWT: `{ id: string, role?: 'admin' }` (role só presente para admin).

#### Segurança & Hardening

Controles atuais (escopo demo):

- Hash de senha: senha semeada do admin armazenada como hash bcrypt (custo 10). Altere `ADMIN_PASSWORD` fora de dev.
- Política de senha: mínimo 8 caracteres (exemplo – endurecer em produção).
- Segredo JWT: valor padrão é apenas para desenvolvimento – definir `JWT_SECRET` forte em produção.
- Helmet: cabeçalhos padrão de segurança (X-Content-Type-Options, HSTS, etc.).
- Rate limiting: limitador global + limitador específico de login (mais restrito).
- Backoff exponencial & lockout temporário: falhas repetidas aumentam atraso (reinicia no sucesso). Armazenado em memória (reinicia ao subir o processo).

## Próximos / recomendados**

- Argon2id ou custo configurável do bcrypt
- Lockout/rate em Redis
- CSRF/CORS restrito
- Validação (Zod) em autenticação/mutação
- Gestão de credenciais (registro/reset)
- Refresh tokens/rotação/revogação
- SECURITY.md e threat model

### Variáveis de Ambiente (ver `.env.example`)

Core:

- `PORT` (padrão 3000)
- `JWT_SECRET` (trocar em produção)

API Externa:

- `FAKESTORE_BASE_URL` (opcional)
- `PRODUCT_FETCH_TIMEOUT_MS` (padrão 3000)

Banco de Dados (habilita Postgres):

- `DB_HOST`, `DB_PORT` (padrão 5432), `DB_USER` (padrão app), `DB_PASSWORD` (padrão app), `DB_NAME` (padrão app)

Seed Admin (teste):

- `ADMIN_USER_ID`, `ADMIN_USER_EMAIL`, `ADMIN_USER_NAME`, `ADMIN_PASSWORD`

### Escalabilidade / Próximos Passos

Já implementado: logging estruturado (pino), métricas Prometheus, circuit breaker básico, rate limiting (global + login), hashing de senha, cabeçalhos de segurança.

Próximos para produção:

- Redis para cache compartilhado e lockout/rate distribuído.
- Argon2id ou ajuste de custo do bcrypt.
- CSRF (se front web com cookies) & CORS restrito.
- Validação de entrada (Zod) centralizada.
- Refresh tokens e revogação.
- Tracing completo com OpenTelemetry.
- Gestão de credenciais (registro, reset, rotação de senhas).
- Gestão de segredos via vault/KMS.
- Base de imagem minimalista e usuário não-root.
- Documentação SECURITY.md e threat model.

### Listagem de produtos em escala

- Quando variáveis de BD estão definidas, o endpoint `/v1/products` usa a tabela `products` com filtros e paginação no servidor. Aplique as migrações (004_products.sql) e popule via sincronização periódica com a FakeStore API.
- Sem BD configurado, o endpoint faz fallback para consultar a FakeStore diretamente e filtrar em memória (apenas para desenvolvimento).
- Observação: A sincronização de produtos incluída aqui é um pull inicial simples para tornar a tabela utilizável. Em produção, agendar uma sincronização periódica (cron/worker) e inclua monitoramento e retentativas.
