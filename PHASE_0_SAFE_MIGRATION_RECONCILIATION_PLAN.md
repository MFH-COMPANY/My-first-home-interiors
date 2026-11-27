# Phase 0 Safe Migration Reconciliation Plan

Status: planning only. Phase 1 and migration execution are not authorized.

## Stage 1 — Repository and migration audit

- Preconditions: read-only workspace and preserved uncommitted work.
- Work: inspect Git refs/objects, migration files, schema, application references, and checksums.
- Validation: `git status --short`, `git log --all`, `git fsck`, `Get-FileHash`, `npx prisma validate --schema prisma/schema.prisma`.
- Expected: five local migrations; missing migration source explicitly unresolved.
- Stop: any proposed reconstruction or modified migration file.
- Approval: engineering/security review of findings.

## Stage 2 — PostgreSQL evidence verification

- Preconditions: DBA-approved pgAdmin connection and read-only package.
- Work: export database identity, complete migration history/status, exact missing migration result, tables, columns, keys, FKs, indexes, enums, Design Studio discovery, and execution notes.
- Validation: compare every local checksum and migration name to CSV; inspect zero-row/error results.
- Expected: authoritative live status or a documented absence/error.
- Stop: wrong database identity, missing exports, checksum mismatch, incomplete/rolled-back row, or ambiguous catalog state.
- Approval: DBA and application owner.

## Stage 3 — Missing migration reconciliation

- Preconditions: Stage 2 exports and authoritative SQL/source if the migration exists.
- Work: classify outcome A recovered, B live effects with missing SQL, C no effects, or D partial/conflicting structures.
- Validation: compare checksum/source and catalog objects; do not infer SQL from tables.
- Expected: one documented outcome with evidence.
- Stop: source unavailable with live row, checksum drift, partial objects, or unknown ordering.
- Approval: DBA/security sign-off; no `migrate resolve` or deployment by default.

## Stage 4 — Additive schema migration design

- Preconditions: reconciled migration chain and approved ownership model.
- Work: design a new identity only if needed; add ownership/scope fields and same-company integrity without altering historical migration files.
- Validation: Prisma schema validation, migration SQL review, shadow/staging dry-run by DBA, conflict queries.
- Expected: additive, data-preserving design with explicit `UNCLASSIFIED` handling.
- Stop: orphan/ambiguous records, cross-company parent links, incompatible unique constraints, or missing rollback boundary.
- Approval: DBA, security, product, and application owner.

## Stage 5 — Staging backup and migration test

- Preconditions: authoritative source, verified staging backup, approved migration identity.
- Work: restore staging, replay history, apply only approved additive migration, capture schema and migration table evidence.
- Validation: Prisma status/schema checks, row counts, FK/index checks, application smoke tests.
- Expected: clean replay and no unintended data loss.
- Stop: any drift, failed constraint, row-count anomaly, or application regression.
- Approval: DBA release gate.

## Stage 6 — Data integrity and tenant-isolation tests

- Preconditions: staged schema and explicitly mapped records.
- Work: test cross-company/cross-customer reads and writes, Design Studio ownership, AI retrieval, public portfolio, uploads, and sensitive response projections.
- Validation: backend tests plus PostgreSQL integration tests against approved disposable/staging database.
- Expected: denied unauthorized access and preserved allowed workflows.
- Stop: any unauthorized record or private field exposure.
- Approval: security/QA sign-off.

## Stage 7 — Production deployment readiness

- Preconditions: successful staging, backup/restore proof, migration reconciliation approval.
- Work: prepare runbook, monitoring, rollback/forward-recovery plan, maintenance window, and exact command authorization.
- Validation: peer review and rehearsal; no production command in this task.
- Expected: approved change window and rollback boundary.
- Stop: missing backup, unresolved migration row, or unresolved ownership conflicts.
- Approval: DBA/release owner.

## Stage 8 — Phase 0 approval

- Preconditions: all preceding gates complete and evidence attached.
- Work: update audit/readiness documents with actual results.
- Validation: final Git/status review and test evidence.
- Expected: only then choose an approval status.
- Stop: any pending database or critical tenant-isolation gate.
- Approval: security owner, DBA, and product owner.
