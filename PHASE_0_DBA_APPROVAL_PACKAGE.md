# Phase 0 DBA approval package

Status: **STATUS B — HISTORICAL MIGRATION NOT RECOVERED; DBA EVIDENCE PACKAGE READY**

Date: 2026-12-04. This package includes read-only inspection of the local Docker database only. No external or production database was contacted. No historical migration SQL or application data was changed.

## Evidence classification

| Classification | Meaning |
|---|---|
| Confirmed local fact | Directly observed in the current workspace, Git state, local files, or local SHA-256 calculation. |
| Confirmed disposable fact | Directly observed while replaying current local migrations against the isolated tenant-test PostgreSQL container. |
| Confirmed local Docker database fact | Directly observed from `postgres-mfh` and its database on host port 5433; this is not independent production DBA evidence. |
| Historical report claim | Statement present in an older repository report; not independently re-executed live in this review. |
| Missing evidence | Required live export or authoritative artifact is absent. |
| Recommendation | Future DBA/product/security decision; not an approved migration action. |

## Historical migration search result

The exact source for `20261125182742_add_design_studio_sessions_and_revisions` was searched in all available project evidence:

- All local branches and remotes: `main`, `feature/implementing`, `feature/rohit`, `backup-remote-main`, `origin/main`, `origin/feature/implementing`, and `origin/feature/rohit`.
- Git tags: none present.
- Full Git history, reflogs, and unreachable Git objects: no matching migration path or object.
- Workspace SQL, migration directories, reports, archives, and backup files: no exact SQL source.
- Related local source: `0006_design_studio_reconciliation` exists, but its SQL and checksum differ and its header explicitly says it is not the missing historical migration.

The historical checksum observed in the main database is `8a44ac155edec48ddf19106b5a4723821ab1a5afb0601097d57388dc48a229a7`. It cannot be independently recomputed without the original SQL. No replacement or checksum-matched file was created.

## Executive conclusion

The current workspace contains 13 migration directories, `0001_init` through `0013_ai_quotation_engine`. `0013` is untracked, and the Prisma schema plus application files have pre-existing working-tree modifications.

The isolated tenant-test PostgreSQL 16/pgvector database replayed all 13 local migrations successfully. Its `_prisma_migrations` table contained exactly those 13 completed rows, each with one applied step, and no row named `20261125182742_add_design_studio_sessions_and_revisions`.

Older repository reports claim that a separately inspected database recorded `20261125182742_add_design_studio_sessions_and_revisions` as completed with checksum `8a44ac155edec48ddf19106b5a4723821ab1a5afb0601097d57388dc48a229a7`, while local `0004` and `0005` effects were absent. This claim is not independently verified here because the live database is out of scope and the referenced CSV exports are not present.

Local `0006_design_studio_reconciliation` creates `DesignSession` and `DesignRevision`. That proves only the local migration contents and disposable replay behavior. It does not prove that `0006` is the source, checksum, or lineage of the historical timestamped migration. The historical SQL/source remains missing and must not be recreated, edited, renamed, checksum-matched, or marked resolved by inference.

## Local migration/checksum inventory

| Migration | Local SHA-256 | Source state | Disposable replay |
|---|---|---|---|
| 0001_init | `695abec1390b0dbdca67697b27f3903b37507f496854a3191049c58731da939e` | present | completed |
| 0002_add_testimonials | `4614fd09444f82b48d62d946a7d9534413ef2da07c47ef7930b6666fd4e2d6d1` | present | completed |
| 0003_ai_knowledge_pgvector | `169194d34125052351db6bfed8a693d932671e1bd58fa837f17cf10a7ee38a9f` | present | completed |
| 0004_customer_dashboard | `ede72bffb5f87b27cb610217c3fa40a2c6c1bea39ce28671fc280cbe1c09151f` | present | completed |
| 0005_milestone_1_company_rbac | `972e4f72dc1ac748c04dcee4bd2d0c0c1eabdf7fec712c94e625dec227caf175` | present, working-tree line | completed |
| 0006_design_studio_reconciliation | `080a8c64a7b584950d86ee8220ce18394905cbdb815c88df79afd7bde2b26df1` | present | completed |
| 0007_customer_company_membership | `25186b52b20a616f39559b321ce100a38221aeebdf0dd657f27a3456cf3c4b6e` | present | completed |
| 0008_explicit_project_visibility | `8f781afae0b50ed102da69b3cbb11aecde816d727698bc34b4d6d4fc23dc1c85` | present | completed |
| 0009_six_role_authorization_foundation | `5d14859c687c0179906d4e11501acfbc1efcd2e49646950ff94bb3141c4b528c` | present | completed |
| 0010_delivery_project_management_foundation | `e36a11e99d81be499d9bcfda926778df75bc6553b1ec3aca587a4a29784d6fca` | present | completed |
| 0011_catalogue_vendor_management | `d61c0605dc6917628bd826950f57e6797cb573df32d13160236673fe2a3fe62b` | present | completed |
| 0012_vendor_onboarding_project_catalogue_payments | `1c3de3de2b887162de917e89b78cf004eabbb422f0ca99d0a7199974e934abdb` | present | completed |
| 0013_ai_quotation_engine | `96478eb3394d98b1504ffb169b056d316fb25db39bc3adb8df19cfabe75de384` | untracked | completed |
| 20261125182742_add_design_studio_sessions_and_revisions | unavailable | not recovered | no disposable row |

These are local file hashes, not live database checksums. A live checksum comparison remains outstanding.

## Exact migration dependency map

| Order | Migration | Dependency/effect boundary |
|---|---|---|
| 0001 | init | Root: users/auth, public Project/Service, catalogue and AI design base, knowledge, enquiries, bookings, chat, uploads, audit and join tables. |
| 0002 | testimonials | Adds Testimonial and Project relation; requires `Project`. |
| 0003 | AI knowledge/pgvector | Enables vector support and adds knowledge chunks/index/FK; requires pgvector and `KnowledgeDocument`. Contains a conditional `KnowledgeDocument.embedding` drop requiring DBA review. |
| 0004 | customer dashboard | Adds customer booking/design fields, `DesignModification`, and `AccountDeletionRequest`; requires users, bookings and generated designs. |
| 0005 | company RBAC | Adds Company, staff membership, role, permission, invitation and company-related operational structures; requires User/Project/AI base. |
| 0006 | Design Studio reconciliation | Adds JobStatus values, DesignSession, DesignRevision, and upload/analysis session links; requires User, GeneratedDesign, RoomUpload and RoomAnalysis. |
| 0007 | customer company membership | Adds CustomerCompanyMembership; requires Company and User. |
| 0008 | explicit project visibility | Adds ProjectVisibility and Project visibility state; requires Project. |
| 0009 | six-role authorization | Extends role/permission assignment foundations from `0005`. |
| 0010 | delivery project foundation | Adds DeliveryProject and milestones/tasks/documents/activity/progress/assignments; requires Company, User, StaffMembership and project/quotation boundaries. |
| 0011 | catalogue/vendor management | Adds company catalogue ownership and vendor profile/membership/category/submission structures; requires Company and catalogue/vendor foundations. |
| 0012 | vendor onboarding/project catalogue/payments | Adds vendor invitations/payments, project selections and procurement product links; requires `0011` and Project. |
| 0013 | AI quotation engine | Adds DesignBrief, quotation versions/packages/lines/acceptance/review events and delivery acceptance links; requires catalogue, quotation, user, upload/analysis and delivery objects. |

The local numeric chain is replayable. Its relationship to the historical timestamped migration is unknown; table similarity is not lineage evidence.

## Main local Docker database evidence

- Compose definition: `docker-compose.main.yml`; service/container: `postgres-mfh`; image: `postgres:16`.
- Host mapping is now `5433:5432`; the existing data volume was retained by immutable Docker volume name.
- Database identity: `my_first_home_interiors`; PostgreSQL 16.16; 31 public tables; `plpgsql` and `vector` extensions.
- Main migration history contains successful `0001_init`, `0002_add_testimonials`, successful `0003_ai_knowledge_pgvector`, one rolled-back 0003 attempt, and successful `20261125182742_add_design_studio_sessions_and_revisions`.
- The historical row checksum is confirmed in the database as `8a44ac155edec48ddf19106b5a4723821ab1a5afb0601097d57388dc48a229a7`; the original SQL source is still missing, so the checksum cannot be independently recomputed.
- Prisma status reports local `0004`–`0013` pending and the timestamped migration absent locally.
- No migration, `resolve`, reset, backfill, DDL, or DML was executed against the main database.

## Recovery backup

- Backup: `database-backups/pre-reconciliation/my_first_home_interiors-pre-reconciliation-20261204-160056.dump`.
- Size: 132,425 bytes; SHA-256: `c204b087694598a3f49a43578655278c17646103885dddf8a305d94c20561907`.
- Format: PostgreSQL custom archive; `pg_restore --list` succeeded.
- Restored successfully into disposable database `mfh_recovery_verify_20261204_160056`, confirming 31 tables and 69 indexes.

The main container was replaced only after this backup and restore verification, using the same existing data volume. Existing application data was not intentionally changed; a full before/after row-level checksum was not generated.

## Historical Design Studio discrepancy

Confirmed: the timestamped migration has no local directory or authoritative SQL in the current workspace, and its original checksum cannot be calculated locally.

Historical report claim: checksum `8a44ac155edec48ddf19106b5a4723821ab1a5afb0601097d57388dc48a229a7`, completed status, DesignSession/DesignRevision objects, and absent local `0004`/`0005` effects were reported from a prior database inspection.

Missing: the original `_prisma_migrations` export, database identity, full row fields, authoritative SQL/release artifact, exact object catalog export, and provenance tying that inspection to the intended live environment.

Must not be assumed:

- `0006` is not assumed to be the historical timestamped migration.
- Design Studio table presence is not assumed to prove migration identity or checksum.
- Absence of a row in the disposable database is not evidence about live history.
- Existing AI models are not treated as reconstructed historical SQL.
- Local `0004`/`0005` are not applied, skipped, or reconciled based on reports alone.

## Read-only evidence collected in this execution

The guarded collector [collect-phase0-readonly-evidence.ps1](./scripts/collect-phase0-readonly-evidence.ps1) ran successfully against the verified `postgres-mfh` / `my_first_home_interiors` target. It writes no database state and exports no credentials. The timestamped output is [phase-0-evidence/main-20261204T155312Z/](./phase-0-evidence/main-20261204T155312Z/).

Collected files include database identity, extensions, `_prisma_migrations`, public relations, columns, indexes, constraints, enums, sequences, estimated and exact table counts, Design Studio columns, and ownership-related columns. The exact-count export contains all 31 public tables. The export is local-Docker evidence, not an independent production DBA attestation.

A read-only Prisma schema diff was also saved as `13_prisma_main_to_schema_diff.sql` in the same evidence directory. It reports 9 enum creations, 39 table creations, 8 altered tables, 7 column drops, 2 index drops, and 85 foreign-key additions when comparing the actual main database to the current Prisma schema. This is evidence of substantial divergence, not an executable reconciliation plan; the generated SQL was not applied.

## Reconciliation option assessment

| Option | Feasibility | Data impact | Decision |
|---|---|---|---|
| Recover exact historical SQL | Not feasible from currently available evidence. | None if no change is made. | Keep searching only if a new authoritative artifact appears; never reconstruct from table similarity. |
| Formal schema baseline | Technically possible only after a complete live catalog review and explicit DBA approval. A baseline of the current 31-table main schema would preserve current data but would not by itself provide the company/RBAC, delivery, vendor, or quotation structures expected by the current Prisma schema. | Potentially data-preserving, but the baseline and future clean-install lineage would need a documented ownership decision. | Not ready for execution. It cannot be used to hide the historical row or mark unknown migrations applied. |
| New forward-only reconciliation | The safest eventual direction after catalog comparison: preserve existing main history, create reviewed additive migrations for missing structures, and handle existing Design Studio objects explicitly rather than replaying `0006` blindly. | Additive where proven; company ownership, uniqueness changes, `0003` embedding behavior, and foreign keys may affect existing data and require mapping/constraint review. | Recommended direction, pending live catalog, data mapping, DBA approval, and a disposable rehearsal from representative fixtures. |

The local numeric chain cannot be replayed directly on main because the historical database already contains Design Studio objects while local `0006` creates them. A future approved plan must account for this conflict without rewriting history or changing checksums.

## Disposable database verification

Target: isolated compose service `tenant-postgres-test`, database `my_first_home_interiors_tenant_test`, host port `55432`. Credentials are intentionally omitted.

- All 13 local migrations applied successfully.
- `_prisma_migrations`: 13 rows, all completed, one applied step each; no failed/rolled-back rows observed.
- No timestamped Design Studio migration row.
- Catalog contains Company, StaffMembership, CustomerCompanyMembership, VendorProfile, DeliveryProject, public Project, catalogue, quotation, AI design, DesignSession and DesignRevision tables.
- Prisma validation and client generation passed.
- Database-backed integrity tests passed individually. Backend Jest executed 20 suites and 66 tests: all 20 suites and all 66 tests passed, with no failures or skipped tests reported.
- The tenant-test rehearsal script exited 0 after clean replay, integrity checks, negative mapping tests, dry-run backfill, Jest, backend build, and cleanup.
- Frontend and backend builds passed.

This is disposable verification only. It is not live verification.

## Disposable schema/index difference register

`prisma migrate diff --from-url <tenant-test> --to-schema-datamodel prisma/schema.prisma --script` returned these six index differences; no difference was applied:

| Object | Diff | Risk/interpretation | Required decision |
|---|---|---|---|
| `CatalogueCategory_name_key` | drop | Legacy global unique index conflicts with nullable company-scoped uniqueness. | Confirm global/company uniqueness and data impact. |
| `CatalogueCategory_slug_key` | drop | Same issue for slugs. | Confirm slug collision policy. |
| `KnowledgeChunk_embedding_idx` | drop | Existing index differs from current Prisma/vector representation. | Compare operator class, dimensions and query plan. |
| `Quotation_deliveryProjectId_key` | drop | Legacy global uniqueness conflicts with current non-unique quotation relation. | Confirm business cardinality and duplicate data. |
| `PurchaseOrder_companyId_status_idx` | create | Current schema expects an index absent from replayed migration result. | Add only through an approved migration after live comparison. |
| `ProjectProgressUpdate_projectId_isPublishedToClient_createdAt_idx` | rename | Physical index name differs; diff reported equivalent columns. | Confirm no operational dependency on old name before forward migration. |

No table/column/constraint difference was reported by this disposable replay beyond these indexes. This does not establish live equality.

## Ownership and same-company protection register

| Affected model/relationship | Evidence | Risk | Safe remediation recommendation |
|---|---|---|---|
| `ProjectAssignment.projectId` + `membershipId` | Both FKs exist, but no composite company key ties Project and StaffMembership. | Cross-company assignment can be representable if application checks regress. | Add same-company composite protection or equivalent invariant after orphan analysis. |
| `DeliveryProjectAssignment.projectId` + `membershipId` | Same pattern for DeliveryProject and StaffMembership. | Cross-tenant staff assignment at DB level. | Add company-aware FK or equivalent invariant after validating rows. |
| `UserRoleAssignment.membershipId` + `roleId` | Membership and Role are separate FKs; Role may be company-scoped or global. | Role from another company can be assigned. | Define global-role policy and enforce compatibility. |
| `VendorCategory.vendorId` + `categoryId` | Vendor and category FKs exist; no company key on join. | Vendor/category company mismatch. | Add company-aware invariant after ownership policy approval. |
| `ProjectCatalogueSelection.projectId` + `productId` | Project and product FKs exist; selection has no companyId. | Product from another company can be selected. | Add company/global visibility checks and a database invariant after policy approval. |
| `DeliveryProject.customerId` | User FK exists; service checks active customer membership, but DB does not. | Customer may be linked to another company through another write path. | Add company-aware customer relation or validated invariant. |
| Quotation customer/creator/approver fields | User FKs/application authorization exist; same-company membership is not encoded in FK. | Cross-company actors or customers. | Enforce membership at write boundary and consider composite keys. |
| DesignSession, DesignRevision, RoomUpload, RoomAnalysis, GeneratedDesign, SavedDesign, DesignModification, ChatSession | Ownership is user/transitive; no complete direct company/project boundary or visibility policy. | Tenant isolation depends on application traversal. | Decide company/project ownership, then add fields additively, validate/backfill only with approval, and tighten later. |
| KnowledgeDocument/KnowledgeChunk | No company ownership; publication status is not tenant scope. | Company-specific knowledge may be globally exposed. | Decide global vs company knowledge and add ownership/visibility policy. |
| Enquiry, ConsultationBooking, AuditLog and media children | User/project/admin or actor links exist, but not always company scope. | Cross-company reads or incomplete attribution. | Define ownership source and enforce API predicates plus DB invariants where feasible. |

Nullable `Project.companyId`, `CatalogueCategory.companyId`, and `CatalogueProduct.companyId` support global rows but require explicit visibility rules. Public Portfolio `Project` remains separate from `DeliveryProject`; no merge is proposed.

## Existing report consistency register

Older reports are historical snapshots. Their stale claims are:

- `PHASE_0_FINAL_RECONCILIATION_STATUS.md`: previously said five local migrations and no database work; updated status now records 13 local migrations and disposable replay.
- `PHASE_0_DATABASE_EVIDENCE_GAP_REPORT.md`: live exports remain missing, but disposable evidence is now recorded separately.
- `MIGRATION_DATABASE_RECONCILIATION_REPORT.md`, `DESIGN_STUDIO_SCHEMA_RECONCILIATION.md`, and `DBA_MIGRATION_RECONCILIATION_WORKSHEET.md`: prior live-inspection claims remain historical/unverified until provenance/exports are supplied; their five-migration/local-schema statements are stale.
- `PHASE_0_MIGRATION_INTEGRITY_MATRIX.md`, `PHASE_0_MISSING_MIGRATION_INVESTIGATION.md`, and `PHASE_0_MIGRATION_ROOT_CAUSE_ANALYSIS.md`: their statement that local migrations stop at `0005` and that local DesignSession/DesignRevision models are absent is stale. Their narrower conclusion that the historical source is unrecovered remains valid.

## Exact read-only live DBA checklist

Execute only against an explicitly identified approved live target using a read-only role. Record command text, UTC timestamp, database/server identity, errors, and zero-row results. Export with headers; redact secrets and unnecessary row data.

1. Query `current_database()`, `current_user`, server address/port, and `version()`.
2. Export installed extensions and versions.
3. Export all public `_prisma_migrations` fields, including checksum, timestamps, logs, applied steps and rollback fields.
4. Query the exact timestamped migration name and checksum separately; export an explicit zero-row result if absent.
5. Search migration names with `ILIKE '%design%'`, `ILIKE '%studio%'`, and `ILIKE '%revision%'`.
6. Export all public tables/views and all public columns, types, nullability and defaults.
7. Export all public enums and labels.
8. Export all public indexes, columns, predicates and access methods.
9. Export primary, unique, check and foreign-key constraints with delete/update actions.
10. Export row counts only for DesignSession, DesignRevision and related objects if present.
11. Compare exports to this package, the local checksum inventory and the disposable diff register.
12. Preserve evidence and do not run migration, resolve, reset, push, seed, backfill, DDL or DML commands.

## Required evidence before future migration approval

- Authenticated database identity and environment classification.
- Complete `_prisma_migrations` export and exact timestamped row.
- Authoritative SQL/release artifact, or formally approved baseline decision if unavailable.
- Full live table/column/enum/index/constraint/FK comparison.
- Data/orphan/duplicate checks for every ownership and index change.
- Backup/restore verification, staging replay, and rollback/forward-remediation plan.
- DBA, application owner, product owner and security approval for tenant ownership semantics.

## Final decision

**PHASE 0 BLOCKED — LIVE DBA EVIDENCE NOT SUPPLIED**

