# Phase 0 Remediation Report

Date: 2026-11-27  
Decision: **REMEDIATION BLOCKED – MIGRATION HISTORY MUST BE RECONCILED FIRST**

## Outcome

The previous controller-level controls remain in place, but complete application security remediation cannot be safely finished before the missing migration history is reconciled. The current schema still cannot express ownership for several company-owned aggregates. The project is not authorized to start Phase 1.

The ownership classification and endpoint matrix are documented in [PHASE_0_TENANT_SCHEMA_DESIGN.md](./PHASE_0_TENANT_SCHEMA_DESIGN.md). The additive SQL proposal and backfill strategy are documentation only and were not executed.

## Implemented fixes

| Area | Source | Result | Evidence |
|---|---|---|---|
| Multi-company context | `backend/src/authorization.service.ts`, `backend/src/authorization.ts` | Multiple active memberships fail closed without explicit `x-company-id`; selected context must match an active membership. | Authorization unit test passes. |
| Anonymous private references | `backend/src/bookings.controller.ts` | Anonymous booking cannot attach a design/upload; project links require published projects. | Booking unit test passes. |
| Admin workflow isolation | `backend/src/admin-workflows.controller.ts`, `backend/src/bookings.controller.ts` | Reads and mutations are restricted to records assigned to admins who are active members of the authorized company; assignee validation is company-scoped. | Backend build and tests pass. |
| Sensitive responses | `backend/src/bookings.controller.ts`, `backend/src/admin-workflows.controller.ts` | Explicit projections omit internal booking notes and budget/chat fields from admin workflow responses. | Build passes; response projections are source-verified. |
| AI context minimization | `backend/src/ai.service.ts` | Retrieval remains limited to published public content and allowlisted fields; supplier/internal product fields are excluded. | AI tests and build pass. |

## Findings status

- SEC-001: **Partially remediated.** Assigned records are company-scoped; unassigned enquiries remain blocked because no ownership column exists.
- SEC-002: **Partially remediated.** Assigned booking operations are company-scoped and projected; booking ownership for unassigned records requires schema support.
- SEC-003: **Open.** Global overview counts require company ownership columns or explicit platform-level classification.
- SEC-004: **Open / schema-blocked.** Catalogue and knowledge administration lack tenant ownership.
- SEC-005: **Fixed.** Anonymous private design/upload references are rejected; authenticated references remain owner-checked.
- SEC-006: **Fixed at application boundary.** Implicit first-membership selection is removed; explicit context is required for multi-company users.
- SEC-007: **Partially remediated.** Permission evaluation is fail-closed, but legacy `User.role` compatibility remains and needs one approved authority.
- SEC-008: **Partially remediated.** Private room upload ownership is enforced; product media ownership is schema-blocked because products are global in the current schema.
- SEC-009: **Open.** Future vendor/client/site-engineer domains do not yet exist.
- SEC-010: **Open.** Payment provider is `NOT SELECTED`; no fake gateway or payment success was implemented.
- SEC-011: **Partially remediated.** AI uses published allowlisted public context; company/private corpus ownership requires schema support.
- SEC-012–SEC-015: **Open or evidence-dependent** as described in the updated security findings.

## Model and endpoint coverage

The model-by-model ownership classification and endpoint-by-endpoint authorization matrix are maintained in [PHASE_0_TENANT_SCHEMA_DESIGN.md](./PHASE_0_TENANT_SCHEMA_DESIGN.md). Until ownership columns and explicit global scope are approved and applied, protected catalogue, knowledge, enquiry, and booking records cannot all be enforced at the database/application boundary.

## Verification actually run

- Backend Jest: **12 suites, 25 tests passed**.
- Backend Nest build: **passed**.
- Frontend Vite build: **passed**.
- `prisma validate`: **passed** without connecting to PostgreSQL.
- No SQL, migration, seed, backfill, reset, deploy, or production database command was executed.

## Database gate and missing evidence

The supplied DBA SQL is preparation-only and contains no result exports. The following files are required and missing: `01_database_identity.csv`, `02_prisma_migrations_all.csv`, `03_prisma_migration_status.csv`, `04_missing_design_studio_migration.csv`, `06_public_tables_information_schema.csv`, `08_public_columns.csv`, `09_primary_unique_constraints.csv`, `11_foreign_keys_information_schema.csv`, `13_indexes.csv`, `15_enum_types.csv`, `16_design_studio_table_discovery.csv`, `17_design_studio_column_discovery.csv`, `18_ai_design_relationship_discovery.csv`, `19_table_existence.csv`, and `evidence-execution-notes.txt`. The database-only migration `20261125182742_add_design_studio_sessions_and_revisions` must not be reconstructed.

## Payment decision

Provider: **NOT SELECTED**. The provider-neutral design remains preparation-only: server-side initiation/verification, signed idempotent webhooks, reconciliation, refunds, vendor settlement separation, and audit logging require an approved business decision.

## Files

Modified application files: `backend/src/authorization.service.ts`, `backend/src/authorization.ts`, `backend/src/bookings.controller.ts`, `backend/src/admin-workflows.controller.ts`, `backend/src/ai.service.ts`, `backend/src/authorization.service.spec.ts`, `backend/src/bookings.controller.spec.ts`. Updated audit/readiness/plan documents are listed in Git status. No migration, schema, seed, or database data was modified. Phase 1 implementation was not started.
