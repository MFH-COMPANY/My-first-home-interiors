# Phase 0 DBA read-only SQL checklist

Purpose: collect independently reviewable PostgreSQL evidence for Phase 0. This file contains SELECT-only statements. The DBA must execute them only against the explicitly approved target using a read-only role.

Safety: do not run Prisma CLI commands, DDL, DML, `EXPLAIN ANALYZE`, migration commands, backfills, `db push`, reset, resolve, or seed. Do not substitute a connection string from the repository. Record target identity and UTC execution time separately, without returning credentials.

Export every result with column headers. Export zero-row results and errors as evidence. Use a separate file per query, named `Q01_...csv` through `Q20_...csv`.

## Q01 — database identity

```sql
SELECT
  current_database() AS database_name,
  current_user AS database_user,
  current_schema() AS current_schema,
  inet_server_addr()::text AS server_address,
  inet_server_port() AS server_port,
  version() AS server_version;
```

Purpose: prove which database was inspected and support environment classification.

Expected output: exactly one row. `database_name`, server address/port and server version must be recorded; redact or omit anything classified as sensitive by the DBA.

Blocker addressed: missing live database identity and environment evidence.

## Q02 — PostgreSQL extensions

```sql
SELECT extname, extversion
FROM pg_catalog.pg_extension
ORDER BY extname;
```

Purpose: verify required capabilities, especially `vector` for migration `0003`.

Expected output: one row per installed extension, or an explicit zero-row result.

Blocker addressed: inability to verify pgvector and extension prerequisites.

## Q03 — complete Prisma migration history

```sql
SELECT
  id,
  migration_name,
  checksum,
  started_at,
  finished_at,
  applied_steps_count,
  rolled_back_at,
  logs
FROM public."_prisma_migrations"
ORDER BY started_at NULLS LAST, migration_name, id;
```

Purpose: compare every live migration name, checksum, timestamps, applied-step count, failure log and rollback state with all local migration files.

Expected output: one row per Prisma history record. `logs` may contain operational details; redact credentials/tokens if any appear, but preserve failure text and indicate redaction.

Blocker addressed: missing complete live migration history and checksum comparison.

## Q04 — exact historical Design Studio migration

```sql
SELECT
  id,
  migration_name,
  checksum,
  started_at,
  finished_at,
  applied_steps_count,
  rolled_back_at,
  logs
FROM public."_prisma_migrations"
WHERE migration_name = '20261125182742_add_design_studio_sessions_and_revisions';
```

Purpose: test the exact historical migration name.

Expected output: one exact row, multiple conflicting rows, or an explicit zero-row result. Preserve checksum and all status fields.

Blocker addressed: unresolved database-only migration existence, status and checksum.

## Q05 — related migration-name search

```sql
SELECT
  id,
  migration_name,
  checksum,
  started_at,
  finished_at,
  applied_steps_count,
  rolled_back_at
FROM public."_prisma_migrations"
WHERE migration_name ILIKE '%design%'
   OR migration_name ILIKE '%studio%'
   OR migration_name ILIKE '%revision%'
ORDER BY started_at NULLS LAST, migration_name, id;
```

Purpose: find renamed, related, or alternate historical migration names without guessing lineage.

Expected output: all matching rows or explicit zero rows.

Blocker addressed: possible alternate name or divergent Design Studio lineage.

## Q06 — public relations and relation kinds

```sql
SELECT
  n.nspname AS schema_name,
  c.relname AS relation_name,
  CASE c.relkind
    WHEN 'r' THEN 'table'
    WHEN 'p' THEN 'partitioned_table'
    WHEN 'v' THEN 'view'
    WHEN 'm' THEN 'materialized_view'
    WHEN 'f' THEN 'foreign_table'
    ELSE c.relkind::text
  END AS relation_kind
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r','p','v','m','f')
ORDER BY relation_name;
```

Purpose: inventory live public objects for comparison with the Prisma schema and migrations `0004`, `0005`, `0006`, `0010`, `0011`, `0012`, and `0013`.

Expected output: one row per public table/view-like relation.

Blocker addressed: live table/object inventory is missing.

## Q07 — complete public column metadata

```sql
SELECT
  c.table_schema,
  c.table_name,
  c.ordinal_position,
  c.column_name,
  c.data_type,
  c.udt_schema,
  c.udt_name,
  c.is_nullable,
  c.column_default,
  c.character_maximum_length,
  c.numeric_precision,
  c.numeric_scale,
  c.datetime_precision
FROM information_schema.columns c
WHERE c.table_schema = 'public'
ORDER BY c.table_name, c.ordinal_position;
```

Purpose: compare every live column, type, nullability and default with the Prisma schema and local migration SQL.

Expected output: one row per public column. Review `column_default` for embedded secrets and redact only the secret value while preserving the expression shape.

Blocker addressed: missing live column-level comparison, including `0004`, `0005`, and Design Studio fields.

## Q08 — targeted migration-affected columns

```sql
SELECT
  c.table_name,
  c.ordinal_position,
  c.column_name,
  c.data_type,
  c.udt_name,
  c.is_nullable,
  c.column_default
FROM information_schema.columns c
WHERE c.table_schema = 'public'
  AND (
    c.table_name IN (
      'ConsultationBooking','DesignModification','AccountDeletionRequest',
      'Company','StaffMembership','Role','Permission','RolePermission',
      'UserRoleAssignment','Invitation','Project','DesignSession','DesignRevision',
      'RoomUpload','RoomAnalysis','DesignGeneration','GeneratedDesign',
      'CustomerCompanyMembership','DeliveryProject','CatalogueCategory',
      'CatalogueProduct','VendorProfile','VendorCompanyMembership',
      'VendorProductSubmission','Quotation','DesignBrief','QuotationVersion',
      'QuotationPackage','QuotationLine','QuotationAcceptance','QuotationReviewEvent'
    )
    OR c.column_name IN ('companyId','visibility','sessionId','briefId','customerId','roleId','membershipId')
  )
ORDER BY c.table_name, c.ordinal_position;
```

Purpose: provide a compact review of the columns most relevant to `0004`, `0005`, the historical Design Studio migration, and tenant ownership.

Expected output: targeted rows or explicit zero rows for absent relations.

Blocker addressed: inability to determine whether `0004`/`0005` and Design Studio effects exist in the inspected database.

## Q09 — public enum labels

```sql
SELECT
  ns.nspname AS enum_schema,
  t.typname AS enum_name,
  e.enumsortorder,
  e.enumlabel
FROM pg_catalog.pg_type t
JOIN pg_catalog.pg_namespace ns ON ns.oid = t.typnamespace
JOIN pg_catalog.pg_enum e ON e.enumtypid = t.oid
WHERE ns.nspname = 'public'
ORDER BY t.typname, e.enumsortorder;
```

Purpose: compare live enum values, including `JobStatus`, `ProjectVisibility`, vendor/payment values and publication states.

Expected output: one row per public enum label, or explicit zero rows.

Blocker addressed: missing live enum comparison and possible Design Studio status drift.

## Q10 — all public indexes

```sql
SELECT
  schemaname,
  tablename,
  indexname,
  indexdef
FROM pg_catalog.pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;
```

Purpose: capture index definitions, uniqueness, expressions, predicates and access methods as rendered by PostgreSQL.

Expected output: one row per public index.

Blocker addressed: missing live index comparison, including the six disposable diff findings.

## Q11 — index columns and access details

```sql
SELECT
  ns.nspname AS schema_name,
  tbl.relname AS table_name,
  idx.relname AS index_name,
  am.amname AS access_method,
  i.indisunique,
  i.indisprimary,
  i.indisvalid,
  pg_get_indexdef(idx.oid) AS index_definition,
  pg_get_expr(i.indpred, i.indrelid) AS predicate,
  string_agg(COALESCE(att.attname, pg_get_indexdef(idx.oid, k, true)), ',' ORDER BY k) AS key_parts
FROM pg_catalog.pg_index i
JOIN pg_catalog.pg_class tbl ON tbl.oid = i.indrelid
JOIN pg_catalog.pg_namespace ns ON ns.oid = tbl.relnamespace
JOIN pg_catalog.pg_class idx ON idx.oid = i.indexrelid
JOIN pg_catalog.pg_am am ON am.oid = idx.relam
JOIN LATERAL generate_subscripts(i.indkey, 1) s(k) ON true
LEFT JOIN pg_catalog.pg_attribute att
  ON att.attrelid = tbl.oid AND att.attnum = i.indkey[s.k]
WHERE ns.nspname = 'public'
GROUP BY ns.nspname, tbl.relname, idx.relname, am.amname, i.indisunique,
         i.indisprimary, i.indisvalid, idx.oid, i.indpred, i.indrelid
ORDER BY tbl.relname, idx.relname;
```

Purpose: distinguish a name-only index difference from a definition, validity, predicate, operator-class or uniqueness difference.

Expected output: one row per public index with key parts and definition.

Blocker addressed: unresolved safety of index drops, creation and rename proposed by disposable diff.

## Q12 — primary, unique and check constraints

```sql
SELECT
  n.nspname AS schema_name,
  cls.relname AS table_name,
  con.conname AS constraint_name,
  CASE con.contype
    WHEN 'p' THEN 'PRIMARY KEY'
    WHEN 'u' THEN 'UNIQUE'
    WHEN 'c' THEN 'CHECK'
    WHEN 'x' THEN 'EXCLUSION'
    ELSE con.contype::text
  END AS constraint_type,
  pg_get_constraintdef(con.oid, true) AS constraint_definition,
  con.convalidated AS is_validated
FROM pg_catalog.pg_constraint con
JOIN pg_catalog.pg_class cls ON cls.oid = con.conrelid
JOIN pg_catalog.pg_namespace n ON n.oid = cls.relnamespace
WHERE n.nspname = 'public'
  AND con.contype IN ('p','u','c','x')
ORDER BY cls.relname, con.conname;
```

Purpose: compare primary keys, unique rules and check constraints, including whether constraints are validated.

Expected output: one row per public constraint.

Blocker addressed: missing uniqueness/cardinality and ownership-invariant evidence.

## Q13 — foreign keys and actions

```sql
SELECT
  src_ns.nspname AS source_schema,
  src_tbl.relname AS source_table,
  con.conname AS constraint_name,
  src_cols.cols AS source_columns,
  ref_ns.nspname AS referenced_schema,
  ref_tbl.relname AS referenced_table,
  ref_cols.cols AS referenced_columns,
  CASE con.confdeltype WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL' WHEN 'd' THEN 'SET DEFAULT' ELSE con.confdeltype::text END AS on_delete,
  CASE con.confupdtype WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL' WHEN 'd' THEN 'SET DEFAULT' ELSE con.confupdtype::text END AS on_update,
  con.convalidated AS is_validated,
  pg_get_constraintdef(con.oid, true) AS constraint_definition
FROM pg_catalog.pg_constraint con
JOIN pg_catalog.pg_class src_tbl ON src_tbl.oid = con.conrelid
JOIN pg_catalog.pg_namespace src_ns ON src_ns.oid = src_tbl.relnamespace
JOIN pg_catalog.pg_class ref_tbl ON ref_tbl.oid = con.confrelid
JOIN pg_catalog.pg_namespace ref_ns ON ref_ns.oid = ref_tbl.relnamespace
LEFT JOIN LATERAL (
  SELECT string_agg(a.attname, ',' ORDER BY u.ord) AS cols
  FROM unnest(con.conkey) WITH ORDINALITY u(attnum, ord)
  JOIN pg_catalog.pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = u.attnum
) src_cols ON true
LEFT JOIN LATERAL (
  SELECT string_agg(a.attname, ',' ORDER BY u.ord) AS cols
  FROM unnest(con.confkey) WITH ORDINALITY u(attnum, ord)
  JOIN pg_catalog.pg_attribute a ON a.attrelid = con.confrelid AND a.attnum = u.attnum
) ref_cols ON true
WHERE con.contype = 'f'
  AND src_ns.nspname = 'public'
ORDER BY source_table, constraint_name;
```

Purpose: capture every public FK, its columns, referenced columns, actions and validation state.

Expected output: one row per public FK.

Blocker addressed: missing relationship and delete-action evidence, including same-company protection review.

## Q14 — targeted ownership and authorization constraints

```sql
SELECT
  src_tbl.relname AS source_table,
  con.conname AS constraint_name,
  pg_get_constraintdef(con.oid, true) AS constraint_definition,
  con.convalidated AS is_validated
FROM pg_catalog.pg_constraint con
JOIN pg_catalog.pg_class src_tbl ON src_tbl.oid = con.conrelid
JOIN pg_catalog.pg_namespace ns ON ns.oid = src_tbl.relnamespace
WHERE ns.nspname = 'public'
  AND (
    src_tbl.relname IN (
      'ProjectAssignment','DeliveryProjectAssignment','UserRoleAssignment',
      'VendorCategory','ProjectCatalogueSelection','DeliveryProject',
      'Quotation','DesignSession','DesignRevision','RoomUpload','RoomAnalysis',
      'DesignBrief','CatalogueProduct','CatalogueCategory','VendorCompanyMembership'
    )
    OR pg_get_constraintdef(con.oid, true) ILIKE '%company%'
  )
ORDER BY source_table, constraint_name;
```

Purpose: focus DBA review on the relationships called out in the ownership register.

Expected output: all PK/unique/check/FK constraints on targeted relations. Absence of a composite same-company constraint is itself review evidence, not proof of a data violation.

Blocker addressed: missing same-company FK/invariant inventory.

## Q15 — Prisma migration table definition

```sql
SELECT
  c.column_name,
  c.data_type,
  c.udt_name,
  c.is_nullable,
  c.column_default,
  c.ordinal_position
FROM information_schema.columns c
WHERE c.table_schema = 'public'
  AND c.table_name = '_prisma_migrations'
ORDER BY c.ordinal_position;
```

Purpose: prove that the migration-history export was taken from the expected Prisma metadata table and identify available status fields.

Expected output: the metadata table's columns, or explicit zero rows if absent.

Blocker addressed: inability to interpret missing/partial migration-history exports.

## Q16 — targeted relation presence for 0004/0005/Design Studio

```sql
SELECT
  relname AS relation_name,
  relkind::text AS relation_kind,
  relpersistence::text AS persistence
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN (
    'ConsultationBooking','DesignModification','AccountDeletionRequest',
    'Company','StaffMembership','Role','Permission','RolePermission',
    'UserRoleAssignment','Invitation','CustomerCompanyMembership',
    'DesignSession','DesignRevision','RoomUpload','RoomAnalysis','GeneratedDesign'
  )
ORDER BY relname;
```

Purpose: provide a direct presence/absence result for the structures most relevant to local `0004`, `0005`, `0006`, and the historical migration.

Expected output: one row per present relation and explicit absent names in the DBA notes.

Blocker addressed: unresolved ordering/effect differences for `0004`, `0005`, and Design Studio.

## Q17 — same-company composite-key capability inventory

```sql
SELECT
  child.relname AS child_table,
  con.conname AS constraint_name,
  pg_get_constraintdef(con.oid, true) AS foreign_key_definition
FROM pg_catalog.pg_constraint con
JOIN pg_catalog.pg_class child ON child.oid = con.conrelid
JOIN pg_catalog.pg_namespace ns ON ns.oid = child.relnamespace
WHERE ns.nspname = 'public'
  AND con.contype = 'f'
  AND (
    child.relname IN ('ProjectAssignment','DeliveryProjectAssignment','UserRoleAssignment','VendorCategory','ProjectCatalogueSelection')
    OR pg_get_constraintdef(con.oid, true) ILIKE '%company%'
  )
ORDER BY child.relname, con.conname;
```

Purpose: make the absence or presence of company-bearing composite FKs explicit for the known risk relationships.

Expected output: targeted FK definitions. It cannot prove application authorization or row-level correctness.

Blocker addressed: same-company relationship protection is not currently demonstrated.

## Q18 — validated versus not-valid constraints

```sql
SELECT
  n.nspname AS schema_name,
  c.relname AS table_name,
  con.conname AS constraint_name,
  con.contype,
  con.convalidated,
  pg_get_constraintdef(con.oid, true) AS constraint_definition
FROM pg_catalog.pg_constraint con
JOIN pg_catalog.pg_class c ON c.oid = con.conrelid
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND NOT con.convalidated
ORDER BY c.relname, con.conname;
```

Purpose: detect constraints that exist but are not validated.

Expected output: rows for every not-valid constraint, or an explicit zero-row result.

Blocker addressed: confidence in live referential and ownership enforcement.

## Q19 — historical Design Studio object metadata only

```sql
SELECT
  c.table_name,
  c.column_name,
  c.data_type,
  c.udt_name,
  c.is_nullable,
  c.column_default,
  c.ordinal_position
FROM information_schema.columns c
WHERE c.table_schema = 'public'
  AND c.table_name IN (
    'DesignSession','DesignRevision','RoomUpload','RoomAnalysis',
    'DesignGeneration','GeneratedDesign','DesignProduct','SavedDesign','DesignModification'
  )
ORDER BY c.table_name, c.ordinal_position;
```

Purpose: collect Design Studio structure without exporting customer rows.

Expected output: columns for present objects, with absent objects noted separately.

Blocker addressed: missing authoritative structural comparison for the database-only migration.

## Q20 — ownership metadata cross-reference

```sql
SELECT
  c.table_name,
  c.column_name,
  c.data_type,
  c.is_nullable,
  CASE
    WHEN c.column_name IN ('companyId','userId','customerId','createdBy','createdByUserId','assignedByUserId','verifiedByUserId','reviewedByUserId','membershipId','roleId','vendorId','projectId','deliveryProjectId','sessionId','briefId')
    THEN 'ownership_or_actor_candidate'
    ELSE 'other'
  END AS review_class
FROM information_schema.columns c
WHERE c.table_schema = 'public'
  AND c.column_name IN ('companyId','userId','customerId','createdBy','createdByUserId','assignedByUserId','verifiedByUserId','reviewedByUserId','membershipId','roleId','vendorId','projectId','deliveryProjectId','sessionId','briefId')
ORDER BY c.table_name, c.ordinal_position;
```

Purpose: create a compact column-level ownership inventory for comparison with the ownership register; it does not infer that a column is safe merely because it exists.

Expected output: every matching ownership/actor column and nullability.

Blocker addressed: missing complete ownership and actor-field inventory.

## DBA return rule

Return Q01–Q20 exports, execution notes, and the authoritative migration artifact or a signed statement that it is unavailable. Do not return passwords, tokens, connection strings, customer names, email addresses, addresses, uploaded content, or unrestricted business rows.

