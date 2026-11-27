# DBA Evidence Package — pgAdmin Execution Guide

This guide is for manual, read-only evidence collection only.

SQL package: [DBA_EVIDENCE_PACKAGE_FINAL.sql](<C:/my first home interiors/DBA_EVIDENCE_PACKAGE_FINAL.sql>)

Do not run Prisma migration commands, seed scripts, backfills, DDL, or DML during this evidence collection.

## 1. Connect to the correct database

1. Open pgAdmin.
2. Connect to the PostgreSQL server approved by the DBA.
3. Confirm the intended database name before opening the query tool.
4. Open **Tools → Query Tool**.
5. Open `DBA_EVIDENCE_PACKAGE_FINAL.sql`.
6. Confirm the query tool is attached to the intended database.

The first query returns database identity and PostgreSQL version. Do not proceed if the database name or server is unexpected.

## 2. Execute the package in stages

Execute the first five evidence sections individually, not as an unreviewed batch:

1. Database identity and PostgreSQL version.
2. Complete Prisma migration history.
3. Specific search for `20261125182742_add_design_studio_sessions_and_revisions`.
4. Public-schema table inventory.
5. Public-schema column inventory.

Then execute sections 6 through 13 individually:

6. Primary keys and unique constraints.
7. Foreign keys.
8. Indexes.
9. Enum types and values.
10. Design Studio table discovery.
11. Design Studio column discovery.
12. AI design workflow relationship discovery.
13. Safe table-existence verification.

Only after section 13 has been reviewed should the DBA run optional exact row-count queries from section 14. Run a count only when the corresponding table is confirmed to exist in the public schema.

The final checklist in section 15 is comment-only and does not execute SQL.

## 3. How to interpret pgAdmin results

### Query executed successfully and returned rows

The query completed and the result grid contains one or more rows. This is usable evidence for the query’s stated purpose.

Example: the migration query returns migration records.

### Query executed successfully and returned zero rows

The query completed without an error, but no matching rows were found.

Examples:

- No migration matched the exact Design Studio migration name.
- No public table matched the Design Studio discovery terms.
- No matching foreign-key relationship was found.

Zero rows do not prove that a migration was never applied, that no historical object existed, or that the application never used the feature.

### Query failed

pgAdmin displays an error instead of a result grid, or the result tab reports an execution error.

Record the full error text. Do not suppress it or change the query to hide the failure. A missing `_prisma_migrations` table, permission issue, invalid connection, or catalog problem is important evidence.

### Successful execution is not migration confirmation

A successful query only proves that the query ran. Migration status requires reviewing:

- migration name;
- checksum;
- `started_at`;
- `finished_at`;
- `applied_steps_count`;
- `rolled_back_at`;
- migration logs where available;
- local migration files and exact checksum comparison;
- authoritative SQL for any database-only migration.

## 4. Export each result

For each result grid:

1. Select the result tab.
2. Use the grid download/save control.
3. Export as CSV.
4. Preserve column headers.
5. Do not edit the CSV values after export.
6. Record whether the result contained rows, zero rows, or an error.

If a script produces multiple result tabs, export each result separately.

## 5. Recommended filenames

```text
01_database_identity.csv
02_prisma_migrations_all.csv
03_prisma_migration_status.csv
04_missing_design_studio_migration.csv
05_related_migration_names.csv
06_public_tables_information_schema.csv
07_public_tables_catalog.csv
08_public_columns.csv
09_primary_unique_constraints.csv
10_constraint_definitions.csv
11_foreign_keys_information_schema.csv
12_foreign_key_definitions.csv
13_indexes.csv
14_index_metadata.csv
15_enum_types.csv
16_design_studio_table_discovery.csv
17_design_studio_column_discovery.csv
18_ai_design_relationship_discovery.csv
19_table_existence.csv
20_exact_counts_confirmed_tables.csv
```

Do not create `20_exact_counts_confirmed_tables.csv` unless the corresponding tables were confirmed by section 13. Each exact count may be exported separately if pgAdmin does not combine them conveniently.

## 6. What to upload for review

Upload the CSV files listed above that were actually executed, plus:

```text
evidence-execution-notes.txt
```

The notes file should contain:

```text
Database name:
Server name/address:
PostgreSQL version:
Execution date/time:
Timezone:
DBA/operator:
pgAdmin version:
Environment: production / staging / development
Queries returning zero rows:
Queries that failed:
Permission or redaction limitations:
```

Do not upload passwords, tokens, secrets, private storage URLs, or payment credentials.

## 7. Required review order after export

Review the evidence in this order:

1. Confirm database identity.
2. Review every Prisma migration row.
3. Review the exact missing Design Studio migration result.
4. Compare local migration names and checksums.
5. Review public tables and columns.
6. Review keys, foreign keys, and indexes.
7. Review Design Studio discovery results.
8. Review AI workflow relationships.
9. Review optional exact counts only for confirmed tables.

Do not begin migration reconciliation or Phase 1 implementation until the evidence is reviewed and an approved strategy exists.
