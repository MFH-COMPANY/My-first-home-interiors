# My First Home Interiors API

NestJS + Prisma + PostgreSQL backend for the existing Vite frontend.

## Structure

- `src/main.ts` — security middleware, CORS, validation and server bootstrap.
- `src/auth.ts` — JWT session authentication and role guard primitives.
- `src/auth.controller.ts` — customer registration/login/logout/session inspection.
- `src/projects.controller.ts` — published project listing and detail APIs.
- `src/enquiries.controller.ts` — validated enquiry persistence.
- `src/uploads.*` — authenticated private R2-compatible room uploads.
- `prisma/schema.prisma` — relational data model and indexes.

## Setup

1. Create a PostgreSQL database.
2. Copy `.env.example` to `.env` and provide real secrets and R2 credentials. The local main Docker PostgreSQL target is host port `5433`; tenant-test uses `55432`.
3. Install dependencies: `npm install`.
4. Generate Prisma client: `npm run prisma:generate`.
5. Apply committed migrations: `npm run prisma:deploy` (or create a new development migration with `npx prisma migrate dev --name describe-change`).
6. Seed the catalogue: `npm run prisma:seed`.
7. Start the API: `npm run start:dev`.

For the AI assistant, enable the `vector` PostgreSQL extension and apply migration `0003_ai_knowledge_pgvector` with `npm run prisma:deploy`. Set `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_EMBEDDING_MODEL`, and `OPENAI_TIMEOUT_MS` in `.env`. Knowledge documents are chunked and embedded on creation or reindexing; only published chunks, published catalogue products, and published projects are supplied to the model.

The API is served under `/api` and defaults to port `4000`.

## API surface

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh` (refresh token)
- `POST /api/auth/logout` (Bearer token)
- `POST /api/auth/me` (Bearer token)
- `GET /api/projects`
- `GET /api/projects/:id`
- `POST /api/enquiries`
- `GET|PATCH /api/admin/workflows/enquiries` and `/api/admin/workflows/enquiries/:id`
- `PATCH /api/admin/workflows/enquiries/:id/assign/:adminId`
- `POST /api/bookings`, `GET /api/bookings/mine`
- `GET /api/bookings` and `PATCH /api/bookings/:id/status` (ADMIN)
- `PATCH /api/bookings/:id/reschedule` (ADMIN)
- `POST /api/uploads/room` (Bearer token, multipart field `file`, required `consentAt`)
- `GET /api/uploads/room/:id` (Bearer token; returns a five-minute private signed URL after ownership validation)
- `GET /api/catalogue/categories`
- `GET /api/catalogue/products`
- `GET /api/admin/overview` (ADMIN)
- `GET|POST /api/admin/projects` and `PATCH /api/admin/projects/:id` (ADMIN)
- `GET|POST /api/admin/catalogue` and `PATCH /api/admin/catalogue/:id` (ADMIN)
- `GET|POST /api/admin/knowledge` and `GET /api/admin/audit-logs` (ADMIN)
- `POST /api/admin/knowledge/:id/reindex` and `DELETE /api/admin/knowledge/:id` (ADMIN)
- `POST /api/chat/sessions`, `GET /api/chat/sessions`, `GET /api/chat/sessions/:id`, `POST /api/chat/messages` (internal staff only: active OWNER/ADMIN, or MANAGER with explicit `design_studio.access`)
- `POST /api/public-assistant/messages` (stateless public assistant; never creates or reads internal sessions)
- `POST /api/uploads/admin` (ADMIN, multipart `file`, `entity`, `entityId`)

Project, catalogue, booking, and customer APIs should be expanded from the same Prisma models as the corresponding frontend flows are connected. No endpoint returns a fabricated persistence success: writes go through Prisma and surface database/storage failures.

Run `npm run prisma:seed` after migration to create the requested catalogue taxonomy and one clearly labelled `SAMPLE — Owner verification required` draft. It has no invented price or company claim and must be replaced before publication.

## Security notes

- Passwords are hashed with bcrypt.
- Tokens include a server-side session ID; logout revokes that session in PostgreSQL.
- Role and ownership are resolved from the authenticated database user, not request body identifiers.
- Global DTO validation rejects unknown fields.
- Helmet, CORS allowlisting, and throttling are enabled.
- Room media is written to a private R2 bucket under a user-scoped key. Public URLs are intentionally not returned.
- Access tokens are bound to hashed database sessions; refresh tokens are rotated and revoked on use.
- Booking confirmation/rescheduling runs at serializable transaction isolation and rechecks confirmed slots.
- Configure a real content-signature scanner before accepting untrusted production uploads; the current boundary validates declared MIME, size and authenticated ownership but does not yet inspect magic bytes.

## AI access model

Internal Design Studio routes require an authenticated token whose company context resolves to an active staff membership. Customer, Vendor, Site Engineer and Designer memberships are denied. Public visitors should use `/api/public-assistant/messages`, which is stateless and isolated from internal sessions. Without a configured key, either assistant returns a clear `503` and does not fabricate an answer.
