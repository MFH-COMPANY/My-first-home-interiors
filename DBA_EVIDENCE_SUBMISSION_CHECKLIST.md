# DBA Evidence Submission Checklist

Project: My First Home Interiors  
Purpose: Read-only PostgreSQL and Prisma migration evidence collection  
Status before DBA execution: PENDING EVIDENCE

## Submission metadata

```text
DBA/operator:
Execution date/time:
Timezone:
pgAdmin version:
PostgreSQL version:
Database name:
Server name/address:
Environment: production / staging / development
```

## Required evidence

| Evidence | Required information | Result | File uploaded | Review status |
|---|---|---|---|---|
| Database identity | Database name, server version, server address/port, schema, execution user |  |  | PENDING EVIDENCE |
| Prisma migration history | All migration names, checksums, timestamps, applied steps, completion and rollback status |  |  | PENDING EVIDENCE |
| Missing migration investigation | Exact result for `20261125182742_add_design_studio_sessions_and_revisions` |  |  | PENDING EVIDENCE |
| Table inventory | Actual existing public tables/views |  |  | PENDING EVIDENCE |
| Column inventory | Actual columns, types, defaults, nullability and order |  |  | PENDING EVIDENCE |
| Foreign keys | Actual source columns, target tables/columns and definitions |  |  | PENDING EVIDENCE |

## Optional evidence

| Evidence | Purpose | Result | File uploaded | Review status |
|---|---|---|---|---|
| Primary keys and unique constraints | Verify relational identity and uniqueness |  |  | PENDING EVIDENCE |
| Indexes | Verify query-supporting and uniqueness indexes |  |  | PENDING EVIDENCE |
| Enum values | Compare database enum labels with local Prisma schema/migrations |  |  | PENDING EVIDENCE |
| Design Studio table discovery | Identify actual table names without assuming candidate names |  |  | PENDING EVIDENCE |
| Design Studio column discovery | Identify actual session/revision/design/generation columns |  |  | PENDING EVIDENCE |
| Existing AI design workflow relationships | Verify actual foreign-key relationships |  |  | PENDING EVIDENCE |
| Exact row counts | Exact counts for confirmed relevant tables only |  |  | PENDING EVIDENCE |

## Query execution status

| Package section | Executed? | Returned rows? | Returned zero rows? | Failed? | Error/details |
|---|---:|---:|---:|---:|---|
| 1. Database identity |  |  |  |  |  |
| 2. Complete migration history |  |  |  |  |  |
| 3. Missing migration search |  |  |  |  |  |
| 4. Public tables |  |  |  |  |  |
| 5. Public columns |  |  |  |  |  |
| 6. Primary/unique constraints |  |  |  |  |  |
| 7. Foreign keys |  |  |  |  |  |
| 8. Indexes |  |  |  |  |  |
| 9. Enums |  |  |  |  |  |
| 10. Design Studio tables |  |  |  |  |  |
| 11. Design Studio columns |  |  |  |  |  |
| 12. AI workflow relationships |  |  |  |  |  |
| 13. Table existence |  |  |  |  |  |
| 14. Optional exact counts |  |  |  |  |  |

## Privacy and safety confirmation

```text
[ ] No password hashes exported.
[ ] No access tokens exported.
[ ] No refresh tokens exported.
[ ] No JWT or database secrets exported.
[ ] No private R2/storage URLs exported.
[ ] No payment credentials exported.
[ ] Only approved identifiers and status fields were exported.
[ ] All queries were read-only.
[ ] No migration command was executed.
[ ] No seed or backfill script was executed.
[ ] No DDL or DML was executed.
```

## Migration evidence conclusion

```text
Migration history conclusion:
[ ] RECONCILED
[ ] CHECKSUM MISMATCH
[ ] MISSING LOCAL MIGRATION
[ ] MISSING DATABASE MIGRATION
[ ] INCOMPLETE MIGRATION
[ ] ROLLED-BACK MIGRATION
[ ] INSUFFICIENT EVIDENCE

Design Studio migration conclusion:
[ ] Exact live record found and complete
[ ] Exact live record not found
[ ] Live record found but incomplete
[ ] Live record found but authoritative SQL unavailable
[ ] Insufficient evidence

Can migration reconciliation review begin?
[ ] YES
[ ] NO

DBA comments:
```

## Required upload set

Upload the executed CSV results and the execution notes. At minimum, provide:

```text
01_database_identity.csv
02_prisma_migrations_all.csv
03_prisma_migration_status.csv
04_missing_design_studio_migration.csv
06_public_tables_information_schema.csv
08_public_columns.csv
11_foreign_keys_information_schema.csv
```

Include optional files whenever the corresponding query was executed.
