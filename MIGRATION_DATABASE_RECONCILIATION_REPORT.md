# Migration Database Reconciliation Report

## Scope and safety

This report is based on local repository inspection and read-only PostgreSQL catalog/application queries. No migration, DDL, DML, backfill, Prisma resolve operation, or client regeneration was performed for this investigation.

## Database identity

| Field | Verified value |
|---|---|
| PostgreSQL | 16.16 (`server_version_num` 160016) |
| Database | `my_first_home_interiors` |
| Schema | `public` |
| User | `postgres` |
| Reachability | Confirmed through backend environment configuration; secret values withheld |

## `_prisma_migrations` evidence

| Migration | Database record | Checksum | Result |
|---|---|---|---|
| `0001_init` | completed; 1 step | `695abec1390b0dbdca67697b27f3903b37507f496854a3191049c58731da939e` | matches local source checksum |
| `0002_add_testimonials` | completed; 1 step | `4614fd09444f82b48d62d946a7d9534413ef2da07c47ef7930b6666fd4e2d6d1` | matches local source checksum |
| `0003_ai_knowledge_pgvector` | failed then rolled back; 0 steps | `169194d34125052351db6bfed8a693d932671e1bd58fa837f17cf10a7ee38a9f` | same checksum as local; failure was missing `vector` extension |
| `0003_ai_knowledge_pgvector` | later completed; 1 step | same as above | successful retry recorded |
| `20261125182742_add_design_studio_sessions_and_revisions` | completed; 1 step | `8a44ac155edec48ddf19106b5a4723821ab1a5afb0601097d57388dc48a229a7` | database-only source; local SQL not recovered |
| `0004_customer_dashboard` | no row | local checksum `ede72bffb5f87b27cb610217c3fa40a2c6c1bea39ce28671fc280cbe1c09151f` | not verified in database |

| `0005_milestone_1_company_rbac` | no row | `972e4f72dc1ac748b04dcee4bd2d0c0c1eabdf7fec712c94e625dec227caf175` | not verified in database |

Note: the `0004` checksum is the SHA-256 of the local file and should be rechecked by the DBA package before any formal reconciliation because this report preserves the locally observed value but does not treat a text transcription as database evidence.

## Structural comparison

Verified database-only objects include `DesignSession` and `DesignRevision`, with primary keys and these relationships:

- `DesignSession.userId -> User.id` with `ON DELETE CASCADE`.
- `DesignRevision.sessionId -> DesignSession.id` with `ON DELETE CASCADE`.
- `DesignRevision.designId -> GeneratedDesign.id` with `ON DELETE SET NULL`.
- `RoomAnalysis.sessionId -> DesignSession.id` with `ON DELETE CASCADE`.
- `RoomUpload.sessionId -> DesignSession.id` with `ON DELETE SET NULL`.
- Indexes: `DesignSession_userId_createdAt_idx` and `DesignRevision_sessionId_createdAt_idx`.
- Counts observed: `DesignSession = 0`, `DesignRevision = 0`.

The database also has Design Studio-era columns not represented in the current schema (`RoomUpload.sessionId`, `RoomAnalysis.sessionId`, several `GeneratedDesign` fields, and `DesignGeneration` progress/concept/product fields) and two extra `JobStatus` labels: `PARTIALLY_COMPLETED`, `CANCELLED`.

Conversely, the database lacks local tenant/RBAC objects and local `0004`/`0005` columns. Therefore a local migration directory cannot safely be copied into this database or marked reconciled based only on the missing migration row.

## Decision

The exact migration is recorded as applied, but its source is not recovered and the surrounding migration chain conflicts. Do not recreate the original file, run `migrate resolve`, apply `0004`/`0005`, or create an additive migration until a DBA identifies the intended lineage and validates a backup/staging clone.

**Verification status: MIGRATION CONFLICT — DBA REVIEW REQUIRED.**

