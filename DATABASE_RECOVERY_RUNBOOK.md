# Database recovery runbook

## Current local architecture

- Main application PostgreSQL: Compose service `postgres-mfh`, PostgreSQL 16, database `my_first_home_interiors`, host port `5433`.
- Main data volume: existing Docker volume `d23916562a17362d767ef02c15113d65447fcde53b66f778269afce9d4019c17`; do not delete or prune it.
- Disposable tenant-test PostgreSQL: Compose project `my-first-home-interiors-tenant-test`, database `my_first_home_interiors_tenant_test`, host port `55432`.
- Clyptus PostgreSQL: unchanged on host port `5434`.
- Windows PostgreSQL 18: unchanged.

## Safe startup

From the repository root:

```powershell
$env:MFH_POSTGRES_PASSWORD='(supply the existing main-container password without printing it)'
docker compose -f docker-compose.main.yml up -d postgres-mfh
docker compose -f docker-compose.tenant-test.yml up -d --wait tenant-postgres-test
```

The backend `.env` target is `localhost:5433`. Never point tenant tests at that URL; tenant tests must use port `55432`.

## Recovery evidence

Verified backup: `database-backups/pre-reconciliation/my_first_home_interiors-pre-reconciliation-20261204-160056.dump`.

The archive is custom-format, non-empty, readable by `pg_restore --list`, and was restored into a separate recovery database. No main-database migration or reconciliation was executed.

## Migration gate

The main database has local 0001–0003 plus a historical timestamped Design Studio row. Local 0004–0013 are pending, while the historical SQL source is missing. Do not run `prisma migrate deploy`, `prisma migrate resolve`, `prisma migrate reset`, `db push`, backfills, or inferred SQL against the main database until an independent DBA authenticates the migration lineage and approves a forward recovery plan.
