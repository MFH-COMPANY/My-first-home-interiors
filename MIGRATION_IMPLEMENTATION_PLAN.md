# Migration Implementation Plan

## Governing rule

This is a planning document only. No migration candidate is approved for execution, and no original SQL is reconstructed.

## Staged plan

| Stage | Preconditions and work | Validation / expected result | Stop condition and approval |
|---|---|---|---|
| 1. Repository and migration audit | Preserve worktree; inventory schema, migrations, Git refs, source, backups and reports. | Local checksums and absence/presence findings reproducible. | Stop on untracked/overlapping authoritative source; owner/DBA review. Completed for this investigation. |
| 2. PostgreSQL evidence verification | Obtain approved read-only connection and export identity, migrations, tables, columns, constraints, indexes and enums. | Exports match the database queried here; secrets excluded. Completed here via SELECT-only queries. | Stop if identity is wrong, exports conflict, or access is not read-only. DBA owns evidence. |
| 3. Missing migration reconciliation | Identify authoritative source for checksum `8a44ac...229a7`, or formally document source unavailable. Compare full effects and migration lineage. | Exact SQL/checksum and complete effects match, or DBA records an approved baseline decision. | Stop: never recreate, resolve, or delete history without DBA approval. Current status is stopped. |
| 4. Additive schema design | Only after lineage decision, define a new identity for genuinely required changes and tenant ownership. | Prisma schema, SQL review, dependency graph and data-preservation plan agree. | Stop if duplicate objects, ambiguous ownership, or cross-company references remain. |
| 5. Staging backup and test | Take a restorable backup/clone; rehearse only on staging. | Migration history, schema, constraints and application startup validate on clone. | Stop on failed restore, drift, data loss, or unexpected row/object changes. DBA approval. |
| 6. Integrity and tenant tests | Test empty and populated sessions, revisions, uploads, projects, customers and company boundaries. | Cross-company references are rejected; authorized reads/writes pass; rollback/forward recovery documented. | Stop on any authorization or orphan failure. Security and DBA approval. |
| 7. Production readiness | Review backup, monitoring, maintenance window, operator and rollback/forward plan. | Signed checklist and known checksums. | Stop without owner, DBA and security sign-off. |
| 8. Phase 0 approval | Resolve conflict and close evidence gaps. | Reconciliation worksheet complete and approved. | No Phase 0 approval is granted by this report. |

## Current recommended path

1. Preserve the current database and local migrations.
2. Provide the complete pgAdmin exports and identify the database environment owner.
3. Locate the release artifact that produced checksum `8a44ac...229a7`, if it exists.
4. Decide whether the database or repository is the intended baseline. Do not merge the two histories automatically.
5. Only after that decision, design a separately named additive migration or a controlled baseline reconciliation.

No additive migration candidate is created because the requirements and migration lineage are not sufficiently established.

