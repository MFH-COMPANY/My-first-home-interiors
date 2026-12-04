# Phase 0 DBA evidence collection guide

## Scope

This kit is for independent, read-only reconciliation of the local Prisma migration chain against one explicitly identified PostgreSQL target. It does not authorize a migration, `migrate resolve`, `db push`, reset, backfill, DDL, DML, or production change.

The companion [PHASE_0_DBA_READ_ONLY_SQL_CHECKLIST.md](./PHASE_0_DBA_READ_ONLY_SQL_CHECKLIST.md) contains SELECT-only queries Q01–Q20. The development team must not execute those queries against the configured live database as part of this task.

## Execution controls

The DBA should:

1. Confirm the target database and environment with the application owner before connecting.
2. Use a dedicated read-only PostgreSQL role with catalog visibility sufficient for the requested metadata.
3. Record UTC start/end time, PostgreSQL version, database name, role name, and tool version in `evidence-execution-notes.txt`.
4. Execute each query independently and export CSV with headers.
5. Preserve zero-row results and errors; a failed catalog query is evidence and must not be silently replaced.
6. Never run a write statement or Prisma migration command during collection.
7. Keep the original exports immutable and calculate a file hash outside the database if the evidence process requires chain of custody.

## Evidence-to-blocker map

| Queries | Evidence returned | Phase 0 blocker addressed |
|---|---|---|
| Q01–Q02 | Target identity, PostgreSQL version, extensions | Proves environment and pgvector prerequisite. |
| Q03–Q05 | Complete Prisma history, exact Design Studio row, related names | Resolves migration names, checksums, timestamps, failures, rollbacks, applied steps and historical migration presence. |
| Q06–Q08, Q16, Q19 | Relations and columns, including 0004/0005/Design Studio targets | Resolves live table/column effect comparison and missing/partial structures. |
| Q09 | Enum labels | Resolves status/enum drift, including Design Studio job status. |
| Q10–Q11 | Full index definitions and physical details | Resolves the six disposable index differences and live performance/cardinality risk. |
| Q12, Q18 | PK/unique/check and validation state | Resolves uniqueness, cardinality and enforcement confidence. |
| Q13–Q15 | FKs/actions, targeted constraints, Prisma metadata definition | Resolves relation lineage, delete behavior and interpretation of migration metadata. |
| Q17, Q20 | Company/actor/relationship ownership inventory | Resolves whether same-company protections and ownership columns are actually present. |

## Migration-specific review instructions

### Migrations 0004 and 0005

Compare Q03 checksums and status fields against the local hashes in the approval package. Use Q08 and Q16 to confirm the presence and columns of `DesignModification`, `AccountDeletionRequest`, `Company`, `StaffMembership`, `Role`, `Permission`, `RolePermission`, `UserRoleAssignment`, and `Invitation`. Use Q12–Q14 to confirm keys and FKs. Do not infer that a table's presence means its migration row is valid.

### Historical Design Studio migration

Q04 must be treated as the authoritative existence test for the exact migration name. Q05 searches possible alternate names. Q06–Q09 and Q16/Q19 document effects and enum labels without reconstructing SQL. The DBA must not create a local migration file from catalog output. The original SQL or deployment artifact is still required to preserve checksum and lineage.

### Disposable index differences

Use Q10 and Q11 to compare the six differences already observed in the disposable replay: two CatalogueCategory unique indexes, the KnowledgeChunk embedding index, the Quotation delivery-project unique index, the PurchaseOrder company/status index, and the ProjectProgressUpdate index rename. Confirm definitions, uniqueness, predicates, validity and operator/access method before recommending any forward migration.

## Ownership and same-company review

Q13, Q14, Q17 and Q20 are catalog evidence only. They show whether database constraints and ownership columns exist; they do not prove that application authorization is correct or that existing rows are clean. No business rows should be exported for Phase 0 evidence.

The DBA should specifically review:

- ProjectAssignment and DeliveryProjectAssignment project/membership company coupling.
- UserRoleAssignment membership/role company coupling.
- VendorCategory vendor/category company coupling.
- ProjectCatalogueSelection project/product company or global-visibility coupling.
- DeliveryProject customer membership coupling.
- Quotation customer, creator and approver company coupling.
- Design Studio user/company/project ownership and visibility.
- Knowledge, enquiry, booking, media and audit ownership/visibility.

If data-quality checks are later approved, they must be separately authorized, minimized to aggregate counts, and documented as read-only SELECTs. They are not part of this catalog-only kit.

## Redaction and privacy rules

Do not include:

- passwords, password hashes, JWTs, API keys, webhook tokens, cloud credentials, connection strings, or secret environment values;
- customer names, email addresses, phone numbers, property addresses, uploaded images/videos, free-text briefs, quotation text, or financial/business row contents;
- unrestricted `SELECT *` output from application tables.

For this kit, return metadata and migration records only. If a PostgreSQL log contains a credential or token, replace only the secret value with `[REDACTED]` and note that redaction occurred. Preserve migration name, checksum, timestamps, applied steps, failure/rollback state and the non-secret error wording. If a default expression or index predicate contains a secret, redact the literal while preserving the expression shape.

## Required returned evidence package

Before Phase 0 can be reconsidered, the development team must receive exactly:

1. `Q01_database_identity.csv`.
2. `Q02_extensions.csv`.
3. `Q03_prisma_migrations_all.csv`.
4. `Q04_missing_design_studio_migration.csv`.
5. `Q05_related_migration_names.csv`.
6. `Q06_public_relations.csv`.
7. `Q07_public_columns.csv`.
8. `Q08_targeted_migration_columns.csv`.
9. `Q09_public_enums.csv`.
10. `Q10_public_indexes.csv`.
11. `Q11_index_details.csv`.
12. `Q12_keys_and_checks.csv`.
13. `Q13_foreign_keys.csv`.
14. `Q14_targeted_ownership_constraints.csv`.
15. `Q15_prisma_migrations_definition.csv`.
16. `Q16_targeted_relation_presence.csv`.
17. `Q17_same_company_fk_inventory.csv`.
18. `Q18_not_valid_constraints.csv`.
19. `Q19_design_studio_columns.csv`.
20. `Q20_ownership_column_inventory.csv`.
21. `evidence-execution-notes.txt`, including target identity, UTC timestamps, read-only role, query outcomes, errors and explicit zero-row results.
22. The authoritative SQL/release artifact for `20261125182742_add_design_studio_sessions_and_revisions`, or a signed DBA decision that it cannot be recovered and an approved baseline/forward-reconciliation strategy is required.
23. A comparison matrix mapping each local migration `0001`–`0013` to the live migration name, checksum, status, timestamps and applied steps.
24. A DBA-reviewed variance report covering the six disposable index differences and all ownership/same-company constraints.

Phase 0 cannot be reconsidered from screenshots, a successful connection, table presence alone, or an unverified narrative. The evidence must identify the target, preserve zero-row/error results, and support an independent comparison.

## Approval gate

After the complete package is returned, the DBA/application/security reviewers may assess reconciliation. Until then:

- historical migrations remain immutable;
- no live migration or resolution action is authorized;
- no production readiness claim may be made;
- the current status remains **PHASE 0 NOT READY — RECONCILIATION GAPS REMAIN**.

