# Phase 0 Data Backfill Plan

Status: preparation only. No backfill was run.

## Safety gates

1. Obtain the complete DBA export for `_prisma_migrations`, live schema, constraints, and the missing Design Studio migration.
2. Recover and review authoritative source for `20261125182742_add_design_studio_sessions_and_revisions`; do not reconstruct it.
3. Approve the tenant ownership matrix and migration ordering.
4. Take and verify a restorable backup in the approved environment.
5. Run conflict-report queries in a disposable/staging database first.
6. Obtain explicit ownership mappings for every historical record; never choose the first company or assign all legacy data to one company.

## Mapping sources

- Existing `Project.companyId` is authoritative for project descendants.
- An assigned admin’s active membership can identify a workflow company only when the assignment is authoritative; it must not silently classify unassigned enquiries/bookings.
- `RoomUpload.userId` is authoritative for customer ownership. Company linkage requires an explicit customer-company/project relationship; do not infer it from email.
- Catalogue and knowledge records require an approved business mapping or explicit `GLOBAL_PUBLIC` classification. Existing publication status alone is insufficient.
- Design and chat descendants inherit ownership only after their parent mapping is verified.

## Conflict classes

- Missing company mapping.
- Multiple possible company mappings.
- Parent/child company mismatch.
- Orphaned foreign key.
- Global/public status without explicit global scope.
- Private record marked published.
- Cross-company project/design/upload reference.

All conflict rows remain `UNCLASSIFIED` and inaccessible to tenant workflows until resolved. The application must fail closed during the transition.

## Execution strategy after approval

Use an additive transaction in staging, validate row counts and parent/child consistency, and compare before/after checksums for unaffected columns. Apply indexes and foreign keys after orphan analysis. Deploy application reads that understand `UNCLASSIFIED` before any ownership assignment. Tighten required ownership constraints only after the conflict report is empty and the security owner signs off.

## Rollback

Rollback is a forward application rollback plus restore from the verified backup if data correction is wrong. Do not promise a destructive down migration. Never delete or overwrite historical customer records as part of ownership classification.
