# DBA Migration Reconciliation Worksheet

Project: My First Home Interiors  
Purpose: Compare local migration files with read-only live `_prisma_migrations` evidence.  
Current state: **BLOCKED – INSUFFICIENT DATABASE EVIDENCE**

Superseding read-only inspection reached the configured PostgreSQL database and found the missing migration completed with checksum `8a44ac155edec48ddf19106b5a4723821ab1a5afb0601097d57388dc48a229a7`. It also found that local `0004` and `0005` have no database records and their effects are absent. Current state: **MIGRATION CONFLICT — DBA REVIEW REQUIRED**. The database record and checksum fields remain evidence-backed only for the inspected database; no execution or resolution was performed.

Application remediation has since reduced verified API-level exposure, but does not change this worksheet's migration gate or establish database-level tenant isolation.

## Local Git recovery result

- All local branches, remote-tracking refs, tags, reflogs, stashes, reachable commits, and Git objects were inspected read-only.
- No exact migration filename, migration-name string, `DesignStudioSession`, or `DesignStudioRevision` implementation was found.
- `git fsck --full --no-reflogs --unreachable --no-progress` returned no unreachable objects.
- The authoritative source remains unrecovered. Database record/checksum values remain **PENDING EVIDENCE**.
- Detailed evidence: [PHASE_0_MISSING_MIGRATION_INVESTIGATION.md](./PHASE_0_MISSING_MIGRATION_INVESTIGATION.md) and [PHASE_0_MIGRATION_RECONCILIATION_REPORT.md](./PHASE_0_MIGRATION_RECONCILIATION_REPORT.md).

## Rules

- Do not mark a migration applied or unapplied from assumptions.
- A matching migration name is not enough; compare checksums.
- A `NULL finished_at`, non-`NULL rolled_back_at`, checksum mismatch, or missing authoritative SQL is a blocker.
- The database-only Design Studio migration must not be reconstructed.
- Do not recommend or execute `migrate resolve`, `migrate deploy`, `migrate dev`, `db push`, reset, seed, or backfill until evidence and an approved reconciliation strategy exist.

## Local and database comparison

| Migration name | Local migration directory exists? | Database migration record exists? | Local checksum | Database checksum | Migration applied successfully? | Evidence reviewed? | Risk | Recommended next action |
|---|---|---|---|---|---|---|---|---|
| `0001_init` | Yes — `backend/prisma/migrations/0001_init` | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** |
| `0002_add_testimonials` | Yes — `backend/prisma/migrations/0002_add_testimonials` | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** |
| `0003_ai_knowledge_pgvector` | Yes — `backend/prisma/migrations/0003_ai_knowledge_pgvector` | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** |
| `0004_customer_dashboard` | Yes — `backend/prisma/migrations/0004_customer_dashboard` | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** |
| `0005_milestone_1_company_rbac` | Yes in working tree — `backend/prisma/migrations/0005_milestone_1_company_rbac` | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | High — untracked working-tree migration | **PENDING EVIDENCE** |
| `20261125182742_add_design_studio_sessions_and_revisions` | No local directory found | **PENDING EVIDENCE** | Not available locally | **PENDING EVIDENCE** | **PENDING EVIDENCE** | **PENDING EVIDENCE** | Critical — database-only candidate and SQL source unavailable | Obtain authoritative migration SQL/source and review live record |

## Detailed evidence notes

### `0001_init`

```text
Database row ID:
Database migration name:
Database checksum:
Local checksum:
started_at:
finished_at:
applied_steps_count:
rolled_back_at:
logs:
Evidence file:
Reviewer decision:
```

### `0002_add_testimonials`

```text
Database row ID:
Database migration name:
Database checksum:
Local checksum:
started_at:
finished_at:
applied_steps_count:
rolled_back_at:
logs:
Evidence file:
Reviewer decision:
```

### `0003_ai_knowledge_pgvector`

```text
Database row ID:
Database migration name:
Database checksum:
Local checksum:
started_at:
finished_at:
applied_steps_count:
rolled_back_at:
logs:
Evidence file:
Reviewer decision:
```

### `0004_customer_dashboard`

```text
Database row ID:
Database migration name:
Database checksum:
Local checksum:
started_at:
finished_at:
applied_steps_count:
rolled_back_at:
logs:
Evidence file:
Reviewer decision:
```

### `0005_milestone_1_company_rbac`

```text
Database row ID:
Database migration name:
Database checksum:
Local checksum:
started_at:
finished_at:
applied_steps_count:
rolled_back_at:
logs:
Evidence file:
Reviewer decision:
```

### `20261125182742_add_design_studio_sessions_and_revisions`

```text
Database row ID:
Database migration name:
Database checksum:
Local checksum: NOT AVAILABLE LOCALLY
started_at:
finished_at:
applied_steps_count:
rolled_back_at:
logs:
Authoritative SQL/source location:
Tables identified from catalog:
Columns identified from catalog:
Relationships identified from catalog:
Evidence file:
Reviewer decision:
```

## Decision rules

| Evidence state | Worksheet decision | Next action |
|---|---|---|
| Local directory and database row exist; checksums match; completed; not rolled back | Candidate reconciled | DBA/application owner review required before any command |
| Local directory exists; database row absent | Unverified local migration | Investigate database history; do not apply automatically |
| Database row exists; local directory absent | Missing local migration | Obtain authoritative SQL/source; do not reconstruct |
| Checksums differ | Migration drift | Stop reconciliation and investigate exact file bytes/source |
| `finished_at` is `NULL` | Incomplete/failed | Review logs and database state with DBA |
| `rolled_back_at` is non-`NULL` | Rolled back | Review rollback history and dependent schema objects |
| Live Design Studio migration found without SQL source | Critical evidence gap | Obtain authoritative source before any migration decision |

## Git source and local checksum appendix

| Migration | Git source availability | Local SHA-256 | Database record/checksum |
|---|---|---|---|
| `0001_init` | Available; earliest observed commit `95b32544` | `695ABEC1390B0DBDCA67697B27F3903B37507F496854A3191049C58731DA939E` | PENDING EVIDENCE |
| `0002_add_testimonials` | Available; earliest observed commit `830e9065` | `4614FD09444F82B48D62D946A7D9534413EF2DA07C47EF7930B6666FD4E2D6D1` | PENDING EVIDENCE |
| `0003_ai_knowledge_pgvector` | Available; earliest observed commit `ec7a4355` | `169194D34125052351DB6BFED8A693D932671E1BD58FA837F17CF10A7EE38A9F` | PENDING EVIDENCE |
| `0004_customer_dashboard` | Available; earliest observed commit `d9bee5a9` | `EDE72BFFB5F87B27CB610217C3FA40A2C6C1BEA39CE28671FC280CBE1C09151F` | PENDING EVIDENCE |
| `0005_milestone_1_company_rbac` | Available; earliest observed commit `41de0b08` | `972E4F72DC1AC748B04DCEE4BD2D0C0C1EABDF7FEC712C94E625DEC227CAF175` | PENDING EVIDENCE |
| `20261125182742_add_design_studio_sessions_and_revisions` | **Not recovered from inspected refs/objects/history** | Not available | PENDING EVIDENCE |

## Final worksheet status

```text
Overall status:
[X] ORIGINAL MIGRATION NOT RECOVERED — DBA EVIDENCE REQUIRED
[ ] EVIDENCE COMPLETE — REVIEW REQUIRED
[ ] MIGRATION DRIFT DETECTED
[ ] DATABASE-ONLY MIGRATION REQUIRES SOURCE
[ ] INCOMPLETE OR ROLLED-BACK MIGRATION
[ ] RECONCILIATION STRATEGY APPROVED

DBA reviewer:
Application owner:
Security reviewer:
Date:
Comments:
```
