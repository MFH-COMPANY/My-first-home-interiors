# Design Studio Schema Reconciliation

## Current local model set

The local Prisma schema represents `RoomUpload`, `RoomAnalysis`, `DesignGeneration`, `GeneratedDesign`, `DesignProduct`, `SavedDesign`, `DesignModification`, `ChatSession`, and `ChatMessage`. It does not define `DesignSession` or `DesignRevision`.

The inspected application source uses the existing AI Design Studio model set; no authoritative local implementation of `DesignSession`/`DesignRevision` was found. This does not prove that no historical implementation existed.

## Verified database model set

The live read-only inspection found:

### `DesignSession`

`id`, `userId`, `roomType`, `dimensions` JSON, `style`, `budgetCents`, `colours` JSON, `requirements`, `status` (`JobStatus`), `consentAt`, `confirmedAt`, `createdAt`, and `updatedAt`. Primary key is `id`; `userId` references `User.id` with cascade delete. The table is empty.

### `DesignRevision`

`id`, `sessionId`, `designId`, `prompt`, `status` (`JobStatus`), `imageUrl`, and `createdAt`. Primary key is `id`; `sessionId` references `DesignSession.id` with cascade delete; nullable `designId` references `GeneratedDesign.id` with set-null delete. The table is empty.

### Existing-model drift

The database contains additional session links on `RoomUpload` and `RoomAnalysis`, additional generation/design metadata, and two enum values absent from the local schema. The local schema contains `DesignModification`, but the database does not contain that table.

## Security and ownership assessment

The recovered database design provides user ownership for `DesignSession`, but no company or project ownership and no same-company composite relationship constraints. The current database also lacks the Company/RBAC tables present in the local schema. Consequently, tenant isolation for Design Studio records cannot be approved.

Required design decisions before any new schema work:

- define whether a session belongs to a customer, user, company, project, or an explicitly validated combination;
- enforce same-company ownership for session, revision, upload, analysis, generated design, product and project references;
- define authorization for revision reads, writes, and deletion;
- preserve existing AI design records and make all new relations additive and nullable before backfill, if a backfill is ever approved;
- define lifecycle/status transitions and revision-number uniqueness, since the recovered table has no revision-number column or visible uniqueness constraint.

## Decision

Do not add duplicate Prisma models or generate a replacement migration from this observation. The database objects are evidence of an applied historical migration, not permission to declare the current schema correct. A DBA-approved lineage decision is required first.

