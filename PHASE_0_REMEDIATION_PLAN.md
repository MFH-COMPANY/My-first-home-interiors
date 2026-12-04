# Phase 0 safe remediation plan

Status: **PHASE 0 BLOCKED — LIVE DBA EVIDENCE NOT SUPPLIED**

This is a proposal only. It authorizes no database or code change.

## Ordered plan

### 1. Recover and authenticate evidence — BLOCKED

Obtain the complete DBA export set from the explicitly identified target, including `_prisma_migrations`, catalog metadata, Design Studio results, execution notes and redaction confirmation. Verify provenance and target identity.

### 2. Reconcile the migration ledger — NEEDS DBA DECISION

Compare all live names, checksums, timestamps, applied steps, logs and rollback fields to local `0001`–`0013`. Resolve the historical Design Studio migration only from authoritative SQL/release evidence. Never recreate or edit its SQL.

### 3. Decide migration lineage — NEEDS DBA DECISION

Determine whether `0004`, `0005`, `0006`, and the timestamped Design Studio migration are one intended chain or divergent branches. Do not use table presence to infer migration identity. Do not run `migrate resolve` as a substitute for lineage.

### 4. Freeze release ambiguity — NEEDS DEVELOPMENT FIX

Review the untracked `0013_ai_quotation_engine` directory, schema changes and related application changes. Establish commit/release ownership, generate a reviewable artifact, and confirm whether it is intended for the same migration line. Do not deploy it as-is based on the current evidence.

### 5. Complete live schema and data-risk comparison — BLOCKED

Compare tables, columns, enums, indexes and constraints. Review the six disposable index differences against live definitions. Perform approved aggregate duplicate/orphan checks before any index drop, uniqueness change, column tightening or ownership migration.

### 6. Approve tenant security model — NEEDS DBA DECISION / DEVELOPMENT FIX

Define global versus company-owned records and same-company invariants. Prioritize assignment, role, vendor/category, project/product, delivery/customer and quotation actor relationships. Choose database constraints and application authorization together.

### 7. Design additive remediation — NEEDS DBA DECISION

Only after evidence and policy approval, create separately named forward migrations. Use nullable additions, compatibility reads/writes, validated ownership attribution and explicit duplicate/orphan handling. No destructive down migration should be promised.

### 8. Validate on a staging clone — BLOCKED

Restore a backup to an isolated clone, replay the approved migration plan, verify Prisma checksums and application behavior, test rollback/restore, and inspect query plans for index changes.

### 9. Production approval gate — BLOCKED

Require signed DBA, application-owner, security and product approval, backup/restore proof, maintenance plan, monitoring, and a forward-remediation/restore runbook before any production command.

## Risk ordering

1. Historical migration lineage and checksum uncertainty — critical.
2. Potential data loss from `0003` conditional column drop — high.
3. Untracked `0013` release status and partially idempotent SQL — high.
4. Cross-company relationship invariants — high security risk.
5. Index uniqueness/cardinality changes — high data-integrity risk.
6. Missing direct ownership/visibility for Design Studio and knowledge data — high tenant-isolation risk.

## Classification summary

| Finding | Classification |
|---|---|
| Local hashes and migration SQL inventory | RESOLVED locally; live comparison BLOCKED |
| Live migration record/checksum comparison | BLOCKED |
| Historical Design Studio source | BLOCKED / NEEDS DBA DECISION |
| Disposable replay | RESOLVED as disposable-only evidence |
| Actual live schema variance | BLOCKED |
| `0013` repository/release status | NEEDS DEVELOPMENT FIX |
| Same-company constraints | NEEDS DBA DECISION / DEVELOPMENT FIX |
| Data duplicate/orphan state | BLOCKED until approved aggregate evidence |
| Production readiness | NOT APPROVED |

## Final status

**PHASE 0 BLOCKED — LIVE DBA EVIDENCE NOT SUPPLIED**

