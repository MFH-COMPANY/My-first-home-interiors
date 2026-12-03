# Phase 1 Readiness Checklist

Phase 1 scope: identity, company membership, authorization and RBAC.  
Current decision: **NOT AUTHORISED — INSUFFICIENT DATABASE EVIDENCE**

Superseding finding: read-only PostgreSQL inspection is now available, but it demonstrates a migration-line conflict rather than readiness. The current decision is **MIGRATION CONFLICT — DBA REVIEW REQUIRED**; Phase 1 remains unauthorised.

## Mandatory gates

| Gate | Required evidence | Current status | Owner/action |
|---|---|---|---|
| Database identity | pgAdmin database/version export | PENDING EVIDENCE | DBA supplies `01_database_identity.csv` |
| Prisma migration history | Complete `_prisma_migrations` rows, checksums, timestamps, logs/status | PENDING EVIDENCE | DBA supplies migration exports |
| Missing Design Studio migration | Exact row plus authoritative SQL/source | PENDING EVIDENCE | DBA/repository owner supplies source; do not reconstruct |
| Live schema inventory | Tables, columns, constraints, foreign keys, indexes, enums | PENDING EVIDENCE | DBA supplies catalog exports |
| Migration reconciliation | Local checksum compared with live checksum | BLOCKED | Review worksheet after evidence arrives |
| Tenant ownership model | Approved rules for company-owned records, platform owner and multi-company users | BLOCKED | Product/security/DBA decision required |
| Authentication compatibility | Explicit relationship between `User.role`, staff memberships and selected tenant | BLOCKED | Architecture decision required |
| Authorization remediation | Critical cross-company findings fixed and tested | PARTIAL | Fail-closed context, booking references, assigned admin workflows and AI projections fixed; schema ownership migration remains required |
| Migration/rollback strategy | Additive migration plan, backup/restore proof, rollback boundaries | BLOCKED | DBA approval required |
| Test strategy | PostgreSQL integration, API authorization matrix, E2E and migration checks | INCOMPLETE | Engineering/QA plan required |

## Required evidence files

From the DBA package:

```text
01_database_identity.csv
02_prisma_migrations_all.csv
03_prisma_migration_status.csv
04_missing_design_studio_migration.csv
06_public_tables_information_schema.csv
08_public_columns.csv
09_primary_unique_constraints.csv
11_foreign_keys_information_schema.csv
13_indexes.csv
15_enum_types.csv
16_design_studio_table_discovery.csv
17_design_studio_column_discovery.csv
18_ai_design_relationship_discovery.csv
19_table_existence.csv
evidence-execution-notes.txt
```

Optional exact counts are not required for migration authorization and must only be supplied for confirmed tables.

## Authorization readiness gates

Before Phase 1 implementation begins, all of the following must be true:

```text
[ ] Every request has an explicit, validated tenant context where applicable.
[ ] Platform-owner scope is explicitly defined and separate from company staff scope.
[ ] Owner, Manager, Designer, Site Engineer, Vendor and Client capabilities are defined.
[ ] Vendors are external accounts, not internal staff memberships.
[ ] No policy relies only on frontend route visibility.
[ ] Legacy User.role and membership permissions have one documented authority.
[ ] All company-owned queries have tenant scope.
[ ] Assignment checks exist for project, site, vendor and client records.
[ ] Client response DTOs exclude internal notes, wages and confidential finance.
[ ] Payment and financial data boundaries are defined before finance endpoints.
[ ] Critical findings SEC-001 through SEC-011 have fixes and negative tests.
[ ] PostgreSQL integration tests run against a disposable approved test database.
[ ] Migration checksums and live schema have been reconciled.
[ ] Backup and restore evidence exists.
[ ] Migration and rollback runbook is approved.
```

## Phase 1 start decision

```text
[ ] AUTHORISED — all mandatory gates complete
[X] NOT AUTHORISED — one or more mandatory gates remain blocked

## Phase 0 remediation evidence

- Backend tests: 12 suites, 25 tests passed.
- Backend build: passed.
- Frontend build: passed.
- Prisma schema validation: passed without a database connection.
- Remaining application blocker: company ownership columns are absent from enquiries, consultation bookings, catalogue products/categories and knowledge documents; unassigned records cannot be securely attributed.
- Required DBA CSV evidence remains unavailable; no live database claim is made.
- Tenant schema design, additive migration proposal, and data backfill plan are documentation-only deliverables. No migration may be added after the unresolved Design Studio migration.
- The missing migration investigation found no authoritative local source. See [PHASE_0_MISSING_MIGRATION_INVESTIGATION.md](./PHASE_0_MISSING_MIGRATION_INVESTIGATION.md) and [PHASE_0_FINAL_RECONCILIATION_STATUS.md](./PHASE_0_FINAL_RECONCILIATION_STATUS.md).
- No required PostgreSQL CSV export is present; local checksums cannot be compared with live checksums.
```

## Evidence review procedure

1. Confirm database identity matches the intended environment.
2. Compare every local migration directory against the live migration row and checksum.
3. Obtain authoritative source for the database-only Design Studio migration.
4. Compare live tables/columns/constraints against the candidate Prisma schema without altering either.
5. Approve tenant ownership and platform-owner rules.
6. Remediate and test critical cross-company findings.
7. Approve additive migration and rollback plan.
8. Re-run the readiness checklist.

