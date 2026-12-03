# Migration Root Cause Final Report

## Executive finding

The missing migration is not missing from the configured PostgreSQL database. It is missing from the authoritative local repository source currently available to this workspace. PostgreSQL records `20261125182742_add_design_studio_sessions_and_revisions` as completed with one applied step and checksum `8a44ac155edec48ddf19106b5a4723821ab1a5afb0601097d57388dc48a229a7`.

The repository and database are nevertheless in conflict. The database contains `DesignSession` and `DesignRevision`, but does not contain the effects of local migrations `0004_customer_dashboard` and `0005_milestone_1_company_rbac`. The local Prisma schema contains the latter models and fields, but does not contain the former Design Studio session/revision models. This is a divergent migration line, not a safe missing-file-only repair.

## Evidence classification

### Verified repository evidence

- Local Git branches, remote-tracking refs, tags, reachable history, reflogs, stashes, unreachable objects and inspected local backup/archive locations did not contain the exact migration directory or its SQL.
- The local migration directories are `0001_init`, `0002_add_testimonials`, `0003_ai_knowledge_pgvector`, `0004_customer_dashboard`, and `0005_milestone_1_company_rbac`.
- The local SQL checksums are recorded in [MIGRATION_DATABASE_RECONCILIATION_REPORT.md](./MIGRATION_DATABASE_RECONCILIATION_REPORT.md).
- The current schema contains tenant/RBAC models and existing AI Design Studio models, but no `DesignSession` or `DesignRevision` model.
- No application source or existing migration SQL was changed during this investigation.

### Verified PostgreSQL evidence

Read-only queries through the configured backend `DATABASE_URL` reached PostgreSQL 16.16, database `my_first_home_interiors`, schema `public`, user `postgres`. No credentials were printed.

- The missing migration has a completed `_prisma_migrations` row, `applied_steps_count = 1`, `rolled_back_at = NULL`, and no error log.
- `DesignSession` and `DesignRevision` exist and both contain zero rows.
- `Company`, `StaffMembership`, `Role`, `Permission`, `Invitation`, `DesignModification`, and `AccountDeletionRequest` do not exist in the inspected database.
- The database lacks local `0004` fields on `ConsultationBooking` and local `0005` company fields on `Project`.
- The database `JobStatus` enum includes `PARTIALLY_COMPLETED` and `CANCELLED`, which are absent from the current local schema.

### Assumptions

- The database was created or migrated from a different source line or artifact than the currently checked-out migration directory.
- The migration file was removed, omitted, or never synchronized into this repository. The exact removal event is not established.

### Unresolved questions

- Who or what authoritative release artifact produced checksum `8a44ac...229a7`?
- Why the database history contains the Design Studio migration but not local `0004` and `0005`.
- Whether the database is a development, staging, or production-like instance and whether its data must be preserved as the source of truth.

## Answers to the requested questions

1. Root cause: established migration-line divergence; the precise file-loss event is not established.
2. PostgreSQL was reachable using read-only inspection.
3. The missing migration was applied successfully according to `_prisma_migrations`.
4. Its Design Studio session/revision tables exist and are empty.
5. The database and current Prisma schema are not consistent.
6. No application, schema, or migration SQL changes were made; only investigation reports were created or updated.
7. DBA reconciliation, authoritative source/checksum provenance, tenant-schema alignment, and staging validation remain blocked.
8. Local validation results are recorded in [PHASE_0_FINAL_READINESS_REPORT.md](./PHASE_0_FINAL_READINESS_REPORT.md).

## Final status

**MIGRATION CONFLICT — DBA REVIEW REQUIRED**

