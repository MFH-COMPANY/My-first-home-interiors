# Phase 0 — Production Architecture and Database Audit

Audit date: 2026-11-27  
Scope: repository and read-only database investigation only. No application files, database records, migrations, or schema operations were changed.

## Executive conclusion

The repository contains a working React/Vite public site, customer dashboard, AI assistant, catalogue, consultation workflow, private room uploads, and an early company/staff RBAC foundation. It is not yet an enterprise delivery/project-management platform. The six-dashboard lifecycle is mostly not implemented.

The production database situation is **BLOCKED**. The configured PostgreSQL server at `localhost:5432` was unreachable, so the live `_prisma_migrations` table, checksums, schema, constraints, indexes, records, and the reported missing Design Studio migration could not be independently verified. The working tree also contains uncommitted schema/RBAC changes and a local migration `0005_milestone_1_company_rbac`; these must be treated as user-owned pending work, not as an approved production state.

## 1. Existing architecture report

### Repository structure

| Area | Evidence | Assessment |
|---|---|---|
| Frontend | `src/main.jsx`, `src/AdminApp.jsx`, `src/CustomerApp.jsx`, CSS files, Vite config through `package.json` | React/Vite SPA with public portfolio, customer journal, and admin/staff entry points. No route library; view selection is component/state driven. |
| Backend | `backend/src/*.controller.ts`, `app.module.ts`, `main.ts` | NestJS modular monolith. Controllers directly use Prisma; domain services are limited. |
| Persistence | `backend/prisma/schema.prisma`, migrations `0001`–`0004` in `HEAD`; working-tree `0005` | PostgreSQL + Prisma. Current working schema includes company/RBAC additions but no procurement, payment, vendor, delivery, or site-execution domain. |
| Authentication | `auth.controller.ts`, `auth.ts` | Password bcrypt hashing, short-lived access JWT, rotated refresh sessions, server-side session hash/revocation. |
| Authorization | `authorization.ts`, `authorization.service.ts`, company/invitation controllers | Legacy `UserRole` plus new company permission model coexist. Company context selects the first active membership, not an explicit tenant context. |
| Storage | `uploads.service.ts`, `uploads.controller.ts` | R2-compatible S3 private customer uploads with signed read URLs; admin project/product media can use a configured public base URL. |
| AI | `ai.service.ts`, `chat.controller.ts`, room/design models | OpenAI Responses and embeddings integration, grounded against published database records. The current product is a customer AI assistant, not a complete multi-user Design Studio. |
| Payments | repository search | No payment gateway, payment intent, webhook, reconciliation, or settlement implementation found. |
| Tests | `backend/src/*.spec.ts`, Jest | 12 suites and 23 tests pass in this checkout. Tests are mostly controller/service unit tests with mocked Prisma; no integration or end-to-end suite was found. |
| CI/deployment | repository search | No repository CI workflow, Docker/Compose definition, or deployment manifest was found. |

### Current user journeys

Implemented persistence-backed journeys include customer registration/login, customer profile, enquiry submission, consultation booking, private room upload, AI chat, saved designs, design modifications, admin catalogue/project/knowledge management, staff invitations, staff role/status management, and published portfolio browsing.

The public frontend also contains an illustrative portfolio dataset in `src/data/projects.js`. Those records are explicitly presented as demo/illustrative content and are separate from the backend catalogue/project records.

## 2. Current database and migration discrepancy report

### Repository evidence

- `HEAD` contains migrations `0001_init`, `0002_add_testimonials`, `0003_ai_knowledge_pgvector`, and `0004_customer_dashboard`.
- The working tree contains an untracked `0005_milestone_1_company_rbac` migration and a heavily modified `schema.prisma` adding `Company`, `StaffMembership`, roles, permissions, invitations, and project tenant columns.
- The current schema has no `DesignStudioSession`, `DesignStudioRevision`, `Vendor`, `MaterialRequest`, `Quotation`, `Payment`, `DeliveryProject`, `ProjectAssignment`, `SiteReport`, `Notification`, or customer-company membership models.
- No local SQL file for `20261125182742_add_design_studio_sessions_and_revisions` was found. Its contents must not be reconstructed by inference.
- `prisma validate` passes against the working-tree schema.

### Live evidence

`npx prisma migrate status --schema prisma/schema.prisma` loaded the configured `.env`, identified database `my_first_home_interiors` on `localhost:5432`, then failed with Prisma `P1001: Can't reach database server`. Therefore the following are **not verified** in this audit:

- whether the reported migration `20261125182742_add_design_studio_sessions_and_revisions` exists in live history;
- its checksum or SQL contents;
- whether local migrations `0004` and `0005` are applied;
- live table/column/index/foreign-key state;
- live application rows and relationships;
- whether the live schema matches either the committed or working-tree Prisma schema.

No `migrate deploy`, `migrate resolve`, `db push`, reset, backfill, or destructive SQL was run.

### DBA/pgAdmin read-only evidence script

Run the following against the correct production database and export the results as CSV or JSON. These statements are read-only. Replace the optional application-record filters only with approved identifiers; do not export secrets, password hashes, access tokens, refresh tokens, or private file URLs.

```sql
-- 1. Migration history and checksums
SELECT migration_name, checksum, finished_at, applied_steps_count,
       rolled_back_at, started_at, logs
FROM public."_prisma_migrations"
ORDER BY started_at, migration_name;

-- 2. Tables, views, and table owners in the application schema
SELECT table_schema, table_name, table_type
FROM information_schema.tables
WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
ORDER BY table_schema, table_name;

-- 3. Columns and defaults
SELECT table_schema, table_name, ordinal_position, column_name,
       data_type, udt_name, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
ORDER BY table_schema, table_name, ordinal_position;

-- 4. Primary keys, unique constraints, checks, and foreign keys
SELECT tc.table_schema, tc.table_name, tc.constraint_name,
       tc.constraint_type, kcu.column_name,
       ccu.table_schema AS foreign_table_schema,
       ccu.table_name AS foreign_table_name,
       ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints tc
LEFT JOIN information_schema.key_column_usage kcu
  ON tc.constraint_schema = kcu.constraint_schema
 AND tc.constraint_name = kcu.constraint_name
 AND tc.table_name = kcu.table_name
LEFT JOIN information_schema.constraint_column_usage ccu
  ON tc.constraint_schema = ccu.constraint_schema
 AND tc.constraint_name = ccu.constraint_name
WHERE tc.table_schema NOT IN ('pg_catalog', 'information_schema')
ORDER BY tc.table_schema, tc.table_name, tc.constraint_name, kcu.ordinal_position;

-- 5. Exact foreign-key actions and definitions
SELECT connamespace::regnamespace AS schema_name,
       conrelid::regclass AS table_name,
       conname,
       pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'f'
ORDER BY conrelid::regclass::text, conname;

-- 6. Index definitions
SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
ORDER BY schemaname, tablename, indexname;

-- 7. Enum types and values
SELECT n.nspname AS schema_name, t.typname AS enum_name,
       e.enumsortorder, e.enumlabel
FROM pg_type t
JOIN pg_namespace n ON n.oid = t.typnamespace
JOIN pg_enum e ON e.enumtypid = t.oid
ORDER BY n.nspname, t.typname, e.enumsortorder;

-- 8. Confirm suspected Design Studio objects without assuming names
SELECT table_schema, table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND (lower(table_name) LIKE '%design%'
       OR lower(table_name) LIKE '%studio%'
       OR lower(table_name) LIKE '%revision%')
ORDER BY table_name;

-- 9. Safe row counts only; no confidential columns
SELECT 'User' AS entity, count(*) FROM public."User"
UNION ALL SELECT 'Company', count(*) FROM public."Company"
UNION ALL SELECT 'StaffMembership', count(*) FROM public."StaffMembership"
UNION ALL SELECT 'Project', count(*) FROM public."Project"
UNION ALL SELECT 'ConsultationBooking', count(*) FROM public."ConsultationBooking"
UNION ALL SELECT 'ChatSession', count(*) FROM public."ChatSession"
UNION ALL SELECT 'RoomUpload', count(*) FROM public."RoomUpload"
UNION ALL SELECT 'GeneratedDesign', count(*) FROM public."GeneratedDesign"
UNION ALL SELECT 'AuditLog', count(*) FROM public."AuditLog";

-- 10. Relationship/profile evidence with identifiers only
SELECT u.id AS user_id, u.role, u.createdAt,
       cm.company_id, cm.membership_count
FROM public."User" u
LEFT JOIN (
  SELECT "userId" AS user_id, min("companyId") AS company_id,
         count(*) AS membership_count
  FROM public."StaffMembership"
  WHERE status = 'ACTIVE'
  GROUP BY "userId"
) cm ON cm.user_id = u.id
ORDER BY u.createdAt;

-- 11. Existing project tenant/assignment relationship
SELECT p.id, p.companyId, p.assignedDesignerUserId, p.status,
       p.createdAt, p.updatedAt
FROM public."Project" p
ORDER BY p.updatedAt DESC;

-- 12. Existing Design Studio-related customer relationships
SELECT ru.id AS room_upload_id, ru.userId, ru.kind, ru.createdAt,
       ra.id AS analysis_id, ra.status AS analysis_status,
       dg.id AS generation_id, dg.status AS generation_status,
       gd.id AS generated_design_id, gd.createdAt AS design_created_at
FROM public."RoomUpload" ru
LEFT JOIN public."RoomAnalysis" ra ON ra.roomUploadId = ru.id
LEFT JOIN public."DesignGeneration" dg ON dg.analysisId = ra.id
LEFT JOIN public."GeneratedDesign" gd ON gd.generationId = dg.id
ORDER BY ru.createdAt DESC;
```

The DBA must also provide the missing migration SQL or an authoritative source repository export. The migration name/checksum alone is insufficient to recreate it safely.

## 3. Security gap report

### Strengths verified

- DTO global validation uses whitelist and rejects unknown fields.
- Passwords use bcrypt; access/refresh tokens are session-bound and hashed server-side.
- Refresh rotation revokes the old session before issuing a new one.
- Customer design, chat, upload, and booking queries generally use authenticated user ownership.
- Company project reads/writes use `companyId` filters in the new company controllers.
- Private room upload access generates a short-lived signed URL after ownership validation.
- Role changes, invitations, and several sensitive admin changes create audit records.
- Existing tests cover cross-company project access, designer assignment access, invitation replay, role escalation, and customer ownership.

### High-priority gaps

1. The current tenant context chooses the first active membership. Multi-company users cannot explicitly select a company, and every request must carry a validated tenant context before the platform expands.
2. Legacy `RolesGuard` depends on `User.role`, while the new permission system depends on membership assignments. The two systems can disagree; authorization must converge on one backend policy model.
3. Admin overview counts enquiries, bookings, catalogue products, and chat sessions globally rather than restricting every count to the authorized company.
4. Catalogue and knowledge data are not consistently tenant-scoped. This is incompatible with company isolation if multiple interior companies share the database.
5. Booking DTOs accept `selectedDesignId` and `originalRoomUploadId`; the controller must validate that both belong to the authenticated customer before persisting or sharing them.
6. Existing customer consultation data includes budget information, chat summaries, and internal notes in the same record. Future client/vendor serializers need explicit allowlists so confidential data cannot leak.
7. Admin media may return a public URL. Private project/vendor/client files need a resource authorization service and signed URLs; a public base URL is not sufficient for confidential material.
8. Upload validation checks declared MIME/size but does not perform magic-byte/content scanning, malware scanning, image normalization, or decompression-bomb controls.
9. Audit logs are not paginated and the generic JSON metadata policy could accidentally record sensitive values. Audit retention, redaction, tamper resistance, and actor/company scoping need formal rules.
10. No CSRF strategy is needed for bearer-only APIs if tokens remain out of cookies, but token storage in browser `localStorage` increases XSS impact. A production decision is required.
11. No payment gateway or webhook signature/replay/idempotency handling exists. Financial workflows cannot be considered production-ready.
12. No rate-limit policy is specialized for login, registration, invitation acceptance, uploads, or AI cost-bearing operations beyond one global throttler.

## 4. Existing feature reuse matrix

| Target capability | Reuse | Gap/status |
|---|---|---|
| Owner/Admin dashboard | `AdminController`, `AdminApp`, audit/knowledge/catalogue/project models | Existing but incomplete; no owner/delegate distinction or lifecycle controls. |
| Manager dashboard | `CompanyController`, invitations, staff permissions, `StaffDashboard` | Existing but incomplete; no procurement/project execution workflows. |
| External vendor account | None | Missing; must be a separate external organization/membership model, not `User.role` staff. |
| Site engineer dashboard | None | Missing. |
| Designer dashboard | Assigned designer field and filtered project endpoint | Existing but incomplete; no internal collaboration, revisions, approvals, or assignments model. |
| Client dashboard | `CustomerController`, customer SPA | Existing but incomplete; no approved quotation/cost publication, project progress, payments, or handover. |
| AI Design Studio | Room upload, analysis, generation, design/product links, chat, AI service | Existing customer assistant foundation; session/revision structures are absent or blocked by migration uncertainty. |
| Catalogue | Public/admin catalogue controllers and Prisma models | Existing; global tenant boundary and procurement linkage missing. |
| Enquiry/consultation | Enquiry and booking controllers/models/UI | Existing; no conversion transaction into delivery project. |
| Quotation/approval | None | Missing. |
| Materials/procurement/vendor delivery | Only generic `Material` and catalogue products | Missing. |
| Payments/financial settlement | None | Missing. |
| Site progress/handover | None | Missing. |
| File storage | R2-compatible upload service | Existing foundation; private resource authorization and scanning need repair. |
| Notifications | Invitation/booking webhook delivery only | Incomplete; no durable notification/outbox architecture. |

## 5. Target architecture

### Tenant and identity model

Use a shared PostgreSQL database with mandatory `companyId` on company-owned records and a request-scoped `TenantContext` selected from an explicit membership. Keep platform owner access separate from company staff roles. Model external suppliers as `VendorCompany` plus `VendorMembership`; do not place vendors in internal `StaffMembership`.

```mermaid
flowchart LR
  U[User identity] --> SM[StaffMembership]
  U --> CM[CustomerCompanyMembership]
  U --> VM[VendorMembership]
  SM --> C[Company]
  CM --> C
  VM --> VC[VendorCompany]
  C --> DP[DeliveryProject]
  DP --> PA[ProjectAssignment]
  PA --> U
  DP --> MR[MaterialRequest]
  MR --> MRA[ManagerApproval]
  MR --> PO[PurchaseOrder / VendorDelivery]
  DP --> Q[Quotation]
  Q --> QA[ClientApproval]
  Q --> PAY[Payment]
  DP --> SR[SiteReport]
  DP --> HO[Handover]
  U --> AL[AuditEvent]
  U --> N[Notification]
```

### Proposed entity relationship diagram

```mermaid
erDiagram
  User ||--o{ StaffMembership : has
  User ||--o{ CustomerCompanyMembership : has
  User ||--o{ VendorMembership : has
  Company ||--o{ StaffMembership : contains
  Company ||--o{ CustomerCompanyMembership : contains
  VendorCompany ||--o{ VendorMembership : contains
  Company ||--o{ DeliveryProject : owns
  DeliveryProject ||--o{ ProjectAssignment : assigns
  DeliveryProject ||--o{ Quotation : has
  Quotation ||--o{ QuotationLine : contains
  Quotation ||--o{ ClientApproval : receives
  DeliveryProject ||--o{ MaterialRequest : needs
  MaterialRequest ||--o{ MaterialRequestLine : contains
  MaterialRequest ||--o{ ManagerApproval : requires
  MaterialRequest ||--o{ VendorOrder : creates
  VendorOrder ||--o{ VendorDelivery : receives
  DeliveryProject ||--o{ SiteReport : records
  DeliveryProject ||--o{ Payment : receives
  DeliveryProject ||--o| Handover : closes
  DeliveryProject ||--o{ DesignStudioSession : references
  DesignStudioSession ||--o{ DesignStudioRevision : versions
  User ||--o{ AuditEvent : creates
  User ||--o{ Notification : receives
```

Recommended invariants include composite tenant foreign keys where practical, unique idempotency keys for payments/webhooks, immutable financial ledgers, append-only approval events, explicit publication snapshots for client costs, and resource-level authorization on every aggregate query.

## 6. API module architecture

NestJS should remain a modular monolith initially, with domain modules and application services rather than adding controllers that directly orchestrate many Prisma writes.

```text
IdentityModule              login, refresh, sessions, MFA-ready hooks
TenantModule                company context, memberships, roles, permissions
PortfolioModule             public published portfolio
EnquiryModule               enquiry -> consultation conversion
DesignStudioModule          sessions, revisions, AI jobs, consent, assets
QuotationModule             drafts, approval snapshots, client visibility
DeliveryProjectModule       project lifecycle, assignments, milestones
ProcurementModule           material requests, manager approval, orders
VendorModule                external vendor identity, catalogue, deliveries
SiteExecutionModule         reports, photos, progress, defects, sign-off
PaymentModule               gateway intents, webhooks, refunds, settlement
CollaborationModule         internal designer comments and mentions
NotificationModule          outbox, templates, delivery attempts
AuditModule                 append-only security/business audit events
FileModule                  private assets, scanning, signed access policy
```

Every write should use a DTO, authorization policy, transaction where multi-step, idempotency where retried, and an audit event. Response DTOs must be role-specific allowlists; never return Prisma entities directly.

## 7. Frontend dashboard architecture

Use one authenticated shell with a server-provided capability manifest. The backend must remain authoritative; the frontend only hides unavailable navigation.

```text
AuthenticatedShell
  Owner/Admin      overview | staff | permissions | quotations | finance | audit | AI Studio
  Manager          assigned projects | approvals | procurement | vendor deliveries | reports
  Vendor           assigned orders | delivery commitments | documents | payment status
  Site Engineer    assigned sites | milestones | daily reports | defects | photos
  Designer         assigned projects | studio revisions | internal collaboration | approvals
  Client           approved quotation | published progress | documents | payments | handover
```

Shared concerns: accessible navigation, responsive layouts, server-side pagination/filtering/search, optimistic UI only for non-financial changes, explicit approval states, and safe empty/error/loading states.

## 8. Dependency map for all 12 phases

| Phase | Dependency/output |
|---|---|
| 0. Audit | DBA evidence, approved architecture, security baseline. |
| 1. Migration reconciliation | Authoritative migration history/checksums and approved additive strategy. |
| 2. Identity/tenant/RBAC | Stable tenant context, memberships, owner/manager permissions, audit. |
| 3. Design Studio | Reconciled session/revision schema, private asset policy, AI job lifecycle. |
| 4. Enquiry/quotation | Customer/company linkage, pricing snapshot, approval state machine. |
| 5. Delivery projects | Conversion transaction, assignment model, lifecycle/milestones. |
| 6. Procurement | Material request approval before vendor release, vendor isolation. |
| 7. Vendor delivery | External account, order/delivery tracking, document access. |
| 8. Site execution | Engineer assignments, progress reports, defects, media. |
| 9. Payments | Gateway, webhook verification, idempotency, ledger and settlement rules. |
| 10. Collaboration/notifications | Internal designer channels, outbox, notification preferences. |
| 11. Client portal/handover | Approved-cost projection, progress projection, sign-off and handover. |
| 12. Hardening/release | Integration/E2E/security tests, observability, backups, runbooks, rollout. |

No later phase should begin production migration work until Phase 1 is approved.

## 9. Risk register and recommendations

| Risk | Severity | Recommendation |
|---|---:|---|
| Unknown live migration history/schema | Critical | DBA exports the read-only script; reconcile before any Prisma migration command. |
| Uncommitted schema/RBAC work | High | Preserve it, review it separately, and do not treat `0005` as production-applied. |
| Mixed legacy/new authorization | High | Establish one policy evaluator and remove role-only bypasses after compatibility tests. |
| Cross-company leakage in global queries | Critical | Add tenant-scoped repositories/policies and negative tests before multi-tenant rollout. |
| Missing financial model/gateway | Critical | Design immutable payment/settlement boundaries before quotation approval UI. |
| Missing vendor separation | Critical | Model external vendor company/membership explicitly. |
| Public/private file confusion | High | Centralize asset authorization and signed URL generation. |
| AI privacy/cost exposure | High | Add consent, retention, prompt/data minimization, per-company quotas, and job audit. |
| Limited test depth and no CI evidence | High | Add PostgreSQL integration, API authorization matrix, browser E2E, CI, and security scanning. |
| Missing operational controls | High | Add backup/restore proof, migration runbook, structured logs, metrics, alerting, and incident procedures. |

## 10. Area decisions

| Area | Decision | Basis |
|---|---|---|
| Repository architecture | NEEDS EVIDENCE | Code inventory is clear, but deployment/CI/runtime topology is not represented in the repository. |
| Existing customer/admin foundation | APPROVED | Builds pass and covered unit tests pass; it is a foundation, not the target platform. |
| AI assistant foundation | NEEDS EVIDENCE | OpenAI integration and tests exist, but Design Studio session/revision migration is unresolved. |
| Authentication baseline | NEEDS EVIDENCE | Good session controls are present, but production secret/configuration and threat-model evidence are absent. |
| Authorization/tenant isolation | BLOCKED | Mixed authorization models and global queries create unacceptable expansion risk. |
| File storage | NEEDS EVIDENCE | Private room-upload path is tested; admin/public media policy and production scanning are unresolved. |
| Payments | BLOCKED | No gateway, webhook, ledger, or settlement implementation exists. |
| Database migration state | BLOCKED | Live PostgreSQL unavailable and reported migration is missing locally. |
| Target architecture | APPROVED FOR DESIGN | The proposed additive modular-monolith direction preserves the existing stack and supports the six dashboards. |
| Phase 1 implementation | BLOCKED | Requires DBA evidence and explicit reconciliation approval under the master restriction. |

## Verification results

- Prisma schema validation: passed.
- Backend NestJS build: passed.
- Frontend Vite build: passed.
- Backend tests: 12 suites passed, 23 tests passed.
- Prisma migration status: blocked by unreachable PostgreSQL at `localhost:5432` (`P1001`).
- Database writes or migration operations: none performed.
- Application files changed by this audit: none.

## Recommended next step

Obtain the DBA export from the read-only SQL above, plus the authoritative SQL/checksum or source for `20261125182742_add_design_studio_sessions_and_revisions`. Then conduct a dedicated migration reconciliation review. Do not begin Phase 1 implementation or run any migration command until that review is approved.
