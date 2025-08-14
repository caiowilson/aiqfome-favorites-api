# Aiqfome Favorites API

Simple Node.js + TypeScript API to manage clients and their favorite products (fetched from FakeStore API). Includes JWT auth (demo), in-memory repositories, caching, observability (metrics, structured errors, correlation IDs), and Vitest e2e tests.

## Table of Contents

- [Aiqfome Favorites API](#aiqfome-favorites-api)
  - [Table of Contents](#table-of-contents)
  - [Features](#features)
  - [Development](#development)
  - [Build](#build)
  - [Docker](#docker)
    - [Docker Compose (API + Postgres)](#docker-compose-api--postgres)
      - [Authentication \& Admin Seed](#authentication--admin-seed)
      - [Security \& Hardening](#security--hardening)
    - [Environment Variables](#environment-variables)
  - [Scaling Notes](#scaling-notes)
  - [Português (Brasil)](#português-brasil)
    - [Visão Geral](#visão-geral)
    - [Funcionalidades](#funcionalidades)
    - [Desenvolvimento](#desenvolvimento)
    - [Build (Compilação)](#build-compilação)
    - [Docker Compose](#docker-compose)
      - [Autenticação \& Usuário Admin](#autenticação--usuário-admin)
      - [Segurança \& Hardening](#segurança--hardening)
    - [Variáveis de Ambiente (ver `.env.example`)](#variáveis-de-ambiente-ver-envexample)
    - [Escalabilidade / Próximos Passos](#escalabilidade--próximos-passos)
  - [License](#license)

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

## Build

```bash
pnpm build
pnpm start
```

## Docker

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

Planned / recommended next steps:

- Switch to Argon2id (memory-hard) or configurable bcrypt cost via env.
- Persist lockout counters & rate limit keys in Redis for horizontal scaling.
- CSRF protection (if a browser-based client with cookies is introduced).
- Input schema validation (e.g. Zod) for auth & mutation endpoints.
- Per-user credential management (registration, password reset flows).
- Refresh token rotation & short-lived access tokens.
- Threat model & dedicated SECURITY.md documenting assumptions.

### Environment Variables

Core:

- `PORT` (default 3000)
- `JWT_SECRET` (default 'supersecret' – must override in production)

External API:

- `FAKESTORE_BASE_URL` (override FakeStore endpoint)
- `PRODUCT_FETCH_TIMEOUT_MS` (default 3000)

Database (enable Postgres persistence when set):

- `DB_HOST`, `DB_PORT` (default 5432), `DB_USER` (default app), `DB_PASSWORD` (default app), `DB_NAME` (default app)

Admin seed (demo auth/testing):

- `ADMIN_USER_ID`, `ADMIN_USER_EMAIL`, `ADMIN_USER_NAME`, `ADMIN_PASSWORD` (bcrypt-hashed on startup)

See `.env.example` for a complete template.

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
- Métricas Prometheus em /metrics (HTTP, chamadas externas, circuito)

### Desenvolvimento

```bash
pnpm install
pnpm dev
```

Testes:

```bash
pnpm test
```

### Build (Compilação)

```bash
pnpm build
pnpm start
```

### Docker Compose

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

Próximos / recomendados:

- Migrar para Argon2id ou custo configurável do bcrypt.
- Persistir contadores de lockout/rate em Redis para escala horizontal.
- CSRF (caso clientes web com cookies) e CORS mais restrito.
- Validação de entrada (Zod) para endpoints de autenticação e mutação.
- Gerenciamento de credenciais por usuário (registro, reset de senha).
- Refresh tokens com rotação e revogação.
- Documento de ameaça (threat model) e SECURITY.md.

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


## License

MIT
