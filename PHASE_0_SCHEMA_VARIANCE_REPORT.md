# Phase 0 schema variance report

Status: **PHASE 0 BLOCKED — LIVE DBA EVIDENCE NOT SUPPLIED**

## Evidence boundary

No `phase-0-dba-evidence/` directory or independent DBA catalog exports are present. The local Docker database was queried read-only, but no external or production database was contacted. External live-vs-Prisma variance is **BLOCKED**. The findings below separate confirmed local-Docker structure from unresolved production comparison and disposable observations.

## Confirmed local schema structure

- `Company`, `StaffMembership`, `CustomerCompanyMembership`, `VendorProfile`, `DeliveryProject`, catalogue, quotation, Design Studio and AI models exist in the current Prisma schema.
- Public Portfolio `Project` is a separate model from `DeliveryProject`.
- `Project` uses nullable `companyId` plus `ProjectVisibility`; catalogue category/product ownership is also nullable and visibility-driven.
- `DesignSession` and `DesignRevision` are present in the current schema and local `0006`.
- `0013` adds DesignBrief, quotation version/package/line/acceptance/review structures and quotation-to-delivery acceptance fields.

## Live schema comparison status

| Area | Required live evidence | Result | Classification |
|---|---|---|---|
| Tables/relations | Public relation inventory | Not supplied | BLOCKED |
| Columns/types/nullability/defaults | Public column export | Not supplied | BLOCKED |
| Enums | Enum labels and order | Not supplied | BLOCKED |
| Indexes | Definitions, uniqueness, predicates, access methods, validity | Not supplied | BLOCKED |
| Primary/unique/check constraints | Constraint definitions and validation | Not supplied | BLOCKED |
| Foreign keys | Columns, targets, actions, validation | Not supplied | BLOCKED |
| Design Studio objects | Tables/columns/indexes/FKs/counts | Not supplied | BLOCKED |
| `0004` effects | Booking fields, DesignModification, AccountDeletionRequest | Not supplied | BLOCKED |
| `0005` effects | Company/RBAC/project ownership structures | Not supplied | BLOCKED |

## Previously recorded disposable-only variance

## Confirmed main local-Docker variance

The main local Docker database has 31 public tables and the historical Design Studio objects, but lacks the Company/RBAC, DeliveryProject, vendor, quotation and other structures introduced by local 0004–0013. `prisma migrate status` reports those local migrations pending and the historical timestamped migration absent from the repository. `prisma migrate diff` also proposes destructive column drops, so no inferred diff was executed.

The prior repository package recorded a disposable `prisma migrate diff` with six index differences. These are not live findings:

1. Drop `CatalogueCategory_name_key`.
2. Drop `CatalogueCategory_slug_key`.
3. Drop `KnowledgeChunk_embedding_idx`.
4. Drop `Quotation_deliveryProjectId_key`.
5. Create `PurchaseOrder_companyId_status_idx`.
6. Rename the ProjectProgressUpdate publication index.

They require live confirmation, data/cardinality review, and an approved forward migration. No change was applied.

## Variance and data-risk assessment

- A missing live unique index can permit duplicates; dropping one can also remove a business invariant. **NEEDS DBA DECISION**.
- A missing live index can cause production query degradation without changing correctness. **NEEDS DBA DECISION**.
- A live column present in the historical Design Studio branch but absent locally may be data-bearing and cannot be removed or ignored without source/backup review. **BLOCKED**.
- A live table present without a local migration source cannot be declared owned by `0006` or `0013`. **BLOCKED**.
- Any `0003` conditional column drop must be treated as potential data loss until the live column and backup state are confirmed. **NEEDS DBA DECISION**.

## Resolution gate

The Q06–Q19 exports in the DBA checklist must be supplied and compared field-by-field. Schema variance is not RESOLVED merely because the disposable database replayed successfully.

**PHASE 0 BLOCKED — LIVE DBA EVIDENCE NOT SUPPLIED**

## Local verification update (2026-12-04)

The local main database remains on the divergent pre-`0004` lineage plus the database-only timestamped migration. A clean tenant replay of `0001`–`0013` validated the local chain, but no main schema variance was applied. The six disposable index differences remain review items only.

