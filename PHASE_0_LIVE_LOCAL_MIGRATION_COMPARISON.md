# Phase 0 live/local migration comparison

Status: **PHASE 0 BLOCKED — LIVE DBA EVIDENCE NOT SUPPLIED**

## Scope and evidence availability

The requested `phase-0-dba-evidence/` directory is absent from the workspace. No supplied CSV, TXT, or independent DBA export was found under the repository. The local Docker database was inspected separately, but no external or production target was contacted. External live-side reconciliation remains **BLOCKED**, not inferred from prior narrative reports.

Local file hashes are confirmed repository facts. The historical live claims in older reports are retained only as unverified historical claims.

## Migration-by-migration comparison

| Migration | Local name/source | Local SHA-256 | Supplied live record | Classification |
|---|---|---|---|---|
| 0001_init | Present | `695abec1390b0dbdca67697b27f3903b37507f496854a3191049c58731da939e` | No evidence supplied | BLOCKED |
| 0002_add_testimonials | Present | `4614fd09444f82b48d62d946a7d9534413ef2da07c47ef7930b6666fd4e2d6d1` | No evidence supplied | BLOCKED |
| 0003_ai_knowledge_pgvector | Present | `169194d34125052351db6bfed8a693d932671e1bd58fa837f17cf10a7ee38a9f` | No evidence supplied | BLOCKED; local SQL has a conditional `KnowledgeDocument.embedding` drop |
| 0004_customer_dashboard | Present | `ede72bffb5f87b27cb610217c3fa40a2c6c1bea39ce28671fc280cbe1c09151f` | No evidence supplied | BLOCKED |
| 0005_milestone_1_company_rbac | Present in working tree | `972e4f72dc1ac748c04dcee4bd2d0c0c1eabdf7fec712c94e625dec227caf175` | No evidence supplied | BLOCKED; live lineage and backfill state unknown |
| 0006_design_studio_reconciliation | Present | `080a8c64a7b584950d86ee8220ce18394905cbdb815c88df79afd7bde2b26df1` | No evidence supplied | BLOCKED for live comparison |
| 0007_customer_company_membership | Present | `25186b52b20a616f39559b321ce100a38221aeebdf0dd657f27a3456cf3c4b6e` | No evidence supplied | BLOCKED |
| 0008_explicit_project_visibility | Present | `8f781afae0b50ed102da69b3cbb11aecde816d727698bc34b4d6d4fc23dc1c85` | No evidence supplied | BLOCKED |
| 0009_six_role_authorization_foundation | Present | `5d14859c687c0179906d4e11501acfbc1efcd2e49646950ff94bb3141c4b528c` | No evidence supplied | BLOCKED |
| 0010_delivery_project_management_foundation | Present | `e36a11e99d81be499d9bcfda926778df75bc6553b1ec3aca587a4a29784d6fca` | No evidence supplied | BLOCKED |
| 0011_catalogue_vendor_management | Present | `d61c0605dc6917628bd826950f57e6797cb573df32d13160236673fe2a3fe62b` | No evidence supplied | BLOCKED |
| 0012_vendor_onboarding_project_catalogue_payments | Present | `1c3de3de2b887162de917e89b78cf004eabbb422f0ca99d0a7199974e934abdb` | No evidence supplied | BLOCKED |
| 0013_ai_quotation_engine | Present but untracked | `96478eb3394d98b1504ffb169b056d316fb25db39bc3adb8df19cfabe75de384` | No evidence supplied | NEEDS DEVELOPMENT FIX / BLOCKED |
| 20261125182742_add_design_studio_sessions_and_revisions | No local source | unavailable | No evidence supplied | BLOCKED — critical |

The disposable replay and local Docker inspection are not independent production DBA evidence and cannot fill the absent evidence directory.

## Historical Design Studio migration

## Confirmed main local-Docker migration history

Read-only inspection of `postgres-mfh` on host port `5433` found successful rows for `0001_init`, `0002_add_testimonials`, `0003_ai_knowledge_pgvector`, and `20261125182742_add_design_studio_sessions_and_revisions`, plus one rolled-back 0003 attempt. The historical row checksum matches the previously supplied value, but its original SQL is not recovered, so source integrity and lineage remain **BLOCKED**. Local 0004–0013 are pending in this database; no reconciliation command was executed.

Known local facts:

- No local directory or SQL source exists for `20261125182742_add_design_studio_sessions_and_revisions`.
- Local `0006_design_studio_reconciliation` creates `DesignSession` and `DesignRevision`, but its identity and checksum are different from the historical candidate and it cannot be assumed to be the same migration.
- The local historical source cannot be recreated from catalog shape or model similarity.

Unverified historical claim:

- Older repository reports state that a database row existed with checksum `8a44ac155edec48ddf19106b5a4723821ab1a5afb0601097d57388dc48a229a7` and that local `0004`/`0005` effects were absent.

Required before reconciliation: exact live `_prisma_migrations` row, target identity, full status fields, authoritative SQL/release artifact, and live object catalog. Classification: **BLOCKED / NEEDS DBA DECISION**.

## Migration order and release risks

- The local numeric sequence is internally ordered from base schema through RBAC, Design Studio, delivery, catalogue/vendor and quotation features.
- The historical timestamped migration has unknown position relative to `0004`–`0006`; ordering cannot be proved.
- `0013` is untracked in Git. Its release status, deployment artifact, and live migration identity are unknown. Classification: **NEEDS DEVELOPMENT FIX**.
- `0013` uses `IF NOT EXISTS` for several columns/tables/indexes but adds foreign keys without equivalent idempotence. A partially applied or previously existing structure could fail on replay. Classification: **NEEDS DBA DECISION** before any future execution.
- `0003` contains a conditional column drop. A live schema containing that column would face potential data loss. Classification: **NEEDS DBA DECISION**.

## Required evidence to close this report

The complete evidence package described in [PHASE_0_DBA_READ_ONLY_SQL_CHECKLIST.md](./PHASE_0_DBA_READ_ONLY_SQL_CHECKLIST.md), plus authoritative historical SQL or a signed DBA baseline decision, is required. Until then no migration is RESOLVED against live state.

## Final classification

**PHASE 0 BLOCKED — LIVE DBA EVIDENCE NOT SUPPLIED**

## Local verification update (2026-12-04)

The exact historical migration path was searched across all branches, tags, reflogs, unreachable Git objects, workspace SQL/archive files, and available backup artifacts with no recovery. The local tenant chain `0001`–`0013` replayed successfully; this does not establish its relationship to the main database lineage.

