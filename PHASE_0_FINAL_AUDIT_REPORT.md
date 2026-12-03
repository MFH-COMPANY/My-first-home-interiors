# Phase 0 Final Audit Report

Project: My First Home Interiors  
Audit mode: read-only local source review and non-database verification  
Audit date: 2026-11-27

## Final decision

# BLOCKED – INSUFFICIENT DATABASE EVIDENCE

Phase 1 is not authorised. The blocking conditions are:

1. Live PostgreSQL migration history, checksums, schema, and the database-only Design Studio migration remain unverified because no pgAdmin exports have been supplied.
2. Critical tenant-scoping gaps remain in admin enquiries, bookings, catalogue/knowledge access, and related endpoints.
3. Authentication uses both legacy `User.role` and company membership permissions; there is no confirmed single tenant context or owner/delegated-manager policy.
4. Vendor, Site Engineer, procurement, quotation, payment, and client financial visibility domains do not exist in the current source.
5. No safe migration/rollback strategy has been approved against the unknown live schema.

No application feature or security logic was changed during this audit.

## 1. Scope and evidence reviewed

Inspected:

- [PHASE_0_ARCHITECTURE_AUDIT.md](./PHASE_0_ARCHITECTURE_AUDIT.md)
- [DBA_EVIDENCE_PACKAGE_FINAL.sql](./DBA_EVIDENCE_PACKAGE_FINAL.sql)
- [DBA_EVIDENCE_PGADMIN_GUIDE.md](./DBA_EVIDENCE_PGADMIN_GUIDE.md)
- [DBA_EVIDENCE_SUBMISSION_CHECKLIST.md](./DBA_EVIDENCE_SUBMISSION_CHECKLIST.md)
- [DBA_MIGRATION_RECONCILIATION_WORKSHEET.md](./DBA_MIGRATION_RECONCILIATION_WORKSHEET.md)
- [backend/prisma/schema.prisma](./backend/prisma/schema.prisma)
- Local migrations `0001_init` through working-tree `0005_milestone_1_company_rbac`
- Authentication, authorization, uploads, AI, customer, admin, company, invitation, booking, chat, project, catalogue and knowledge controllers/services
- All existing backend unit/spec files
- `backend/package.json`, `backend/.env.example`, `backend/README.md`
- Frontend entry points and API calls where relevant

No PostgreSQL connection, SQL execution, migration command, seed, backfill, or database operation was performed.

## 2. Current verification results

| Check | Actual result | Limit |
|---|---|---|
| Backend NestJS build | Passed | Compile/build only |
| Frontend Vite build | Passed | Compile/bundle only |
| Backend Jest suite | 12 suites passed, 23 tests passed | Unit tests with mocked Prisma; no live DB |
| Prisma migration status | Not run in this audit | Explicitly prohibited; prior attempt was P1001 |
| PostgreSQL schema/migration evidence | Not verified | Awaiting DBA pgAdmin exports |
| Integration/E2E/security tests | Not available | Must be added before release |

## 3. Phase 0 scorecard

| Area | Status | Evidence and assessment |
|---|---|---|
| 1. Existing application foundation | PASS | React/Vite frontend, NestJS backend, Prisma schema, auth, uploads, AI and customer/admin flows exist. Builds pass; 12/23 tests pass. This is a foundation, not the target platform. |
| 2. Target system architecture | FAIL | The six-dashboard delivery lifecycle is not implemented. The schema has no vendor, procurement, quotation, delivery-project, payment, site-report or handover domain. Evidence: [schema.prisma](./backend/prisma/schema.prisma), [app.module.ts](./backend/src/app.module.ts). |
| 3. Company and tenant isolation | FAIL | `AuthorizationService.getContext()` selects the first active membership; `AdminWorkflowsController`, booking admin endpoints, and overview/catalogue/knowledge paths contain global or insufficiently tenant-scoped queries. Evidence: [authorization.service.ts](./backend/src/authorization.service.ts), [admin-workflows.controller.ts](./backend/src/admin-workflows.controller.ts), [bookings.controller.ts](./backend/src/bookings.controller.ts), [admin.controller.ts](./backend/src/admin.controller.ts). |
| 4. Staff membership and RBAC | FAIL | Staff memberships, roles, permissions and invitations exist, but legacy `User.role`/`RolesGuard` remains authoritative on many routes. There is no explicit owner role or selected company context. Evidence: [auth.ts](./backend/src/auth.ts), [authorization.service.ts](./backend/src/authorization.service.ts), [company.controller.ts](./backend/src/company.controller.ts). |
| 5. Customer ownership and project access | FAIL | Customer dashboard/chat/design/upload ownership filters are present and tested. However, public `POST /bookings` only validates selected design/upload ownership when an authenticated user is present, and admin booking access is not tenant-scoped. Evidence: [customer.controller.ts](./backend/src/customer.controller.ts), [chat.controller.ts](./backend/src/chat.controller.ts), [bookings.controller.ts](./backend/src/bookings.controller.ts), [customer.controller.spec.ts](./backend/src/customer.controller.spec.ts). |
| 6. Vendor access and procurement boundaries | FAIL | No vendor membership, material request, manager approval, purchase order, vendor delivery, or vendor API exists. |
| 7. Designer and Site Engineer access boundaries | FAIL | Designer project filtering exists in `CompanyController.projects()` and is tested indirectly through `AuthorizationService`; no Site Engineer role, assignment, report, or API exists. Evidence: [company.controller.ts](./backend/src/company.controller.ts), [authorization.service.spec.ts](./backend/src/authorization.service.spec.ts). |
| 8. Client data visibility | FAIL | No client company membership, approved quotation projection, published-cost API, progress projection, or handover API exists. |
| 9. Financial data confidentiality | FAIL | No financial domain exists. Consultation booking data includes `budgetInfo`, `chatSummary`, and `internalNotes`; response DTO allowlists are not consistently applied to admin responses. Evidence: [schema.prisma](./backend/prisma/schema.prisma), [bookings.controller.ts](./backend/src/bookings.controller.ts). |
| 10. Payment architecture | FAIL | No payment provider, payment initiation, verification, signed webhook, idempotency, reconciliation, refund, or settlement implementation exists. Repository/configuration search found no gateway. |
| 11. Prisma schema and migration consistency | BLOCKED – EXTERNAL EVIDENCE REQUIRED | Local migrations and working schema can be inspected, but live `_prisma_migrations`, checksums, schema, and `20261125182742_add_design_studio_sessions_and_revisions` require DBA exports. |
| 12. AI data isolation and security | FAIL | Customer chat/session ownership is filtered. AI retrieval in [ai.service.ts](./backend/src/ai.service.ts) uses published catalogue/projects/knowledge globally, with no company/project authorization model. Design Studio session/revision migration is unknown. |
| 13. Testing and build reliability | PASS | Backend/frontend builds pass; 12 suites and 23 tests pass. This is only a unit-test baseline; integration, E2E, migration, and authorization matrix coverage are absent. |
| 14. Production configuration and secrets | BLOCKED – EXTERNAL EVIDENCE REQUIRED | `.env.example` shows required secrets and integrations, but actual production secret management, deployment, CI, TLS, backups, logging and runtime configuration were not available for inspection. |

## 4. Existing security controls that are supported by source evidence

- Passwords are bcrypt-hashed in [auth.controller.ts](./backend/src/auth.controller.ts).
- Access and refresh sessions are stored as hashes and revoked server-side in [auth.controller.ts](./backend/src/auth.controller.ts) and [auth.ts](./backend/src/auth.ts).
- Global Nest validation is configured in [main.ts](./backend/src/main.ts).
- Customer chat/session history is filtered by authenticated user in [chat.controller.ts](./backend/src/chat.controller.ts).
- Customer design ownership is checked in [customer.controller.ts](./backend/src/customer.controller.ts).
- Private room-upload access checks `userId` before generating a signed URL in [uploads.service.ts](./backend/src/uploads.service.ts).
- Project access checks company and designer assignment in [authorization.service.ts](./backend/src/authorization.service.ts).
- Invitation acceptance uses an atomic claim and has replay tests in [invitations.controller.ts](./backend/src/invitations.controller.ts) and [invitations.controller.spec.ts](./backend/src/invitations.controller.spec.ts).
- Role escalation and self-lockout scenarios have tests in [company.authorization.spec.ts](./backend/src/company.authorization.spec.ts).

These controls do not close the tenant and financial gaps identified above.

## 5. Database verification status

Database verification remains blocked. Required external evidence is listed in [DBA_EVIDENCE_SUBMISSION_CHECKLIST.md](./DBA_EVIDENCE_SUBMISSION_CHECKLIST.md):

- database identity;
- complete `_prisma_migrations` export;
- exact result for `20261125182742_add_design_studio_sessions_and_revisions`;
- public tables and columns;
- constraints, foreign keys, indexes and enum values;
- Design Studio table/column discovery;
- AI workflow relationship discovery;
- exact counts only for confirmed tables;
- authoritative SQL/source for the database-only migration.

The migration candidate must not be marked applied or unapplied until those artifacts are reviewed.

## 6. Payment architecture conclusion

The current code supports none of the required payment controls:

- secure payment initiation: absent;
- server-side provider verification: absent;
- webhook signature validation: absent;
- idempotent processing: absent;
- payment status reconciliation: absent;
- refunds: absent;
- payment audit history: absent;
- separation of client payments, vendor payments and company financial records: absent.

Provider selection is an unresolved architecture decision. Before implementation, the owner/finance team must approve the provider, supported payment methods/currencies, settlement account, refund model, webhook contract, retention policy, and whether vendor payouts are direct gateway transfers or company-mediated settlements.

## 7. Phase 1 gate result

| Gate | Result |
|---|---|
| Database migration state verified | No — blocked on DBA evidence |
| Tenant ownership model confirmed | No — design exists but current implementation is mixed/partial |
| Existing authentication compatibility checked | Partial — local source reviewed; multi-membership and legacy role compatibility unresolved |
| Critical authorization vulnerabilities fixed and tested | No — findings remain open |
| Migration reconciliation approved | No |
| Safe migration and rollback strategy approved | No |

Phase 1 must not start.

## 8. Audit limitations

## 9. Remediation verification — 2026-11-27

Application fixes were implemented and verified in source and tests. Multi-company context now fails closed, anonymous private design/upload booking references are rejected, admin workflow access is scoped to company members through assigned administrators, and AI/public response projections exclude internal fields. The database ownership model remains incomplete: several company-owned models lack `companyId`, so full tenant isolation cannot be proven for unassigned records or catalogue/knowledge administration. This is a schema requirement, not a reason to invent or apply a migration.

The final decision remains blocked because company ownership is not expressible for several company-owned aggregates in the current schema and the required DBA CSV exports and authoritative source/status for `20261125182742_add_design_studio_sessions_and_revisions` are absent. Phase 1 remains unauthorized. Tenant schema and backfill proposals are documentation only.

## 10. Migration reconciliation investigation — 2026-11-27

The missing migration was searched across all local branches, remote-tracking refs, tags, reflogs, stashes, reachable commits, unreachable Git objects, workspace archives/backups, CI files, migration documentation, Prisma schema, backend source, and frontend references. The original SQL was not recovered. No PostgreSQL evidence CSVs are present. See [PHASE_0_MISSING_MIGRATION_INVESTIGATION.md](./PHASE_0_MISSING_MIGRATION_INVESTIGATION.md), [PHASE_0_MIGRATION_INTEGRITY_MATRIX.md](./PHASE_0_MIGRATION_INTEGRITY_MATRIX.md), and [PHASE_0_FINAL_RECONCILIATION_STATUS.md](./PHASE_0_FINAL_RECONCILIATION_STATUS.md).

No database consistency conclusion is drawn from local schema validation or local migration checksums. The final status is **BLOCKED – INSUFFICIENT DATABASE EVIDENCE**.

## Superseding read-only database evidence

The later read-only inspection documented in [MIGRATION_DATABASE_RECONCILIATION_REPORT.md](./MIGRATION_DATABASE_RECONCILIATION_REPORT.md) reached PostgreSQL and found the missing migration completed, while also finding a migration-line conflict with local `0004` and `0005`. The current superseding status is **MIGRATION CONFLICT — DBA REVIEW REQUIRED**. No migration execution or database write was performed.

## Active application remediation

Application-level fixes were applied for enquiry ownership, tenant-scoped dashboard counts, public response field minimization, booking response minimization, status validation, same-company assignment errors, and Design Studio ownership authorization helpers. Automated authorization coverage now includes cross-company enquiry/booking denial and customer session/revision ownership denial. These changes do not resolve live database migration consistency or establish database-enforced tenant isolation.

- No PostgreSQL connection was attempted.
- No SQL was executed.
- No live records were reviewed.
- No production configuration or deployment environment was available.
- Existing tests use mocked Prisma and do not prove live tenant isolation.
- The missing Design Studio migration SQL was not available locally and was not reconstructed.

