# Phase 0 Database Evidence Gap Report

Status: **PHASE 0 BLOCKED — LIVE DBA EVIDENCE NOT SUPPLIED**

This report is synchronized with [PHASE_0_DBA_APPROVAL_PACKAGE.md](./PHASE_0_DBA_APPROVAL_PACKAGE.md) and [PHASE_0_FINAL_RECONCILIATION_STATUS.md](./PHASE_0_FINAL_RECONCILIATION_STATUS.md).

## Confirmed repository and disposable evidence

The local Docker database was also inspected read-only. It is distinct from external production evidence: its identity is `my_first_home_interiors` on the `postgres-mfh` container, now exposed on host port `5433`, with 31 public tables and the historical Design Studio migration row.

- Current local migration directories: `0001_init` through `0013_ai_quotation_engine`.
- The disposable tenant-test database successfully replayed all 13 local migrations.
- Its migration table contained 13 completed rows and no `20261125182742_add_design_studio_sessions_and_revisions` row.
- The disposable database contained the local Company/RBAC, catalogue/vendor, DeliveryProject, quotation, AI design, DesignSession and DesignRevision structures after replay.
- `prisma migrate diff` reported six index differences: two legacy CatalogueCategory unique indexes to drop, `KnowledgeChunk_embedding_idx` to drop, `Quotation_deliveryProjectId_key` to drop, `PurchaseOrder_companyId_status_idx` to create, and one ProjectProgressUpdate index rename. No change was applied.

Disposable results do not verify external production state. The local Docker database is confirmed separately in the approval package.

## Missing live evidence

The following live exports are absent from the workspace and must be obtained from an independent DBA:

1. `01_database_identity.csv` — database, server, role, version, environment classification.
2. `02_prisma_migrations_all.csv` — all `_prisma_migrations` fields, including checksum, timestamps, logs, applied steps and rollback fields.
3. `03_prisma_migration_status.csv` — migration status output or equivalent comparison.
4. `04_missing_design_studio_migration.csv` — exact-name query result, including explicit zero-row result if absent.
5. `05_related_migration_names.csv` — design/studio/revision related-name search.
6. `06_public_tables_information_schema.csv` — all relevant public tables/views.
7. `07_public_enums.csv` — enum types and labels.
8. `08_public_columns.csv` — columns, types, nullability and defaults.
9. `09_public_indexes.csv` — index definitions, methods, predicates and columns.
10. `10_public_constraints.csv` — primary, unique and check constraints.
11. `11_foreign_keys_information_schema.csv` — FK columns, referenced columns and delete/update actions.
12. `12_design_studio_counts.csv` — counts only for DesignSession/DesignRevision and related objects when present.
13. `evidence-execution-notes.txt` — target identity, UTC time, read-only role, commands, errors and zero-row results.

No passwords, tokens, connection strings or business row dumps should be included.

## Historical report conflict

`MIGRATION_DATABASE_RECONCILIATION_REPORT.md`, `DESIGN_STUDIO_SCHEMA_RECONCILIATION.md`, and `DBA_MIGRATION_RECONCILIATION_WORKSHEET.md` contain claims from an earlier alleged read-only inspection, including the timestamped migration checksum and missing `0004`/`0005` effects. Those claims cannot be independently verified from exports currently present. They must be labeled historical/unverified until provenance and exports are supplied.

The same older documents also say local migrations stop at `0005` and local DesignSession/DesignRevision models are absent. Those statements are stale against the current workspace and disposable replay. The narrower claim that the timestamped migration source is unrecovered remains valid.

## Consequences of the gap

Without live exports and authoritative source, it is impossible to prove:

- intended live database identity or environment;
- whether the timestamped migration exists in live Prisma history;
- whether its checksum/status/timestamps are genuine;
- whether local `0004`/`0005` are present, absent, or represented by another lineage;
- whether live Design Studio objects, columns, indexes and FKs match local `0006` or the historical report;
- whether the six disposable index differences also exist live;
- whether ownership or cross-company orphan/duplicate rows exist;
- whether a future migration can safely be generated or approved.

## Required DBA procedure

Use only a read-only role against an explicitly identified approved live target. Execute the exact checklist in the approval package. Export headers, retain zero-row/error results, record UTC timestamps, and redact secrets. Do not run `migrate deploy`, `migrate dev`, `migrate resolve`, `db push`, reset, seed, backfill, DDL or DML.

## Gate

The evidence gap remains a hard Phase 0 gate. Phase 0 is not approved and production migration readiness is not claimed.

## Local verification update (2026-12-04)

The local Docker target was rechecked on port 5433. The backup checksum matched, recovery contained the same 31 public tables and all 31 row counts matched, and the tenant-test rehearsal completed successfully. These results reduce local verification gaps but do not replace the missing independent DBA exports or historical SQL.
