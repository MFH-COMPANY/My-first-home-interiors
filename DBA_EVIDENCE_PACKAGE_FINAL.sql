/*
  My First Home Interiors
  PostgreSQL DBA Evidence Package — PREPARATION ONLY

  Safety:
  - Every executable statement in this file is read-only.
  - Run against the DBA-approved database in pgAdmin only.
  - Do not run migration, seed, backfill, DDL, DML, or Prisma commands.
  - Do not infer missing migration SQL from catalog output.
  - Run each section individually and export each result set.

  Important:
  - Design Studio table names are unverified candidate names.
  - AI workflow joins are investigated through catalog metadata first.
  - Optional exact row-count queries must be run only after table existence is confirmed.
*/

/* ========================================================================
   1. DATABASE IDENTITY AND POSTGRESQL VERSION
   Proves which database/server was queried and the PostgreSQL version.
   ======================================================================== */
SELECT
    version() AS postgres_version,
    current_database() AS database_name,
    current_schema() AS current_schema,
    current_user AS database_user,
    session_user AS session_user,
    inet_server_addr() AS server_address,
    inet_server_port() AS server_port,
    current_setting('server_version_num') AS server_version_num,
    current_setting('TimeZone') AS timezone;

/* ========================================================================
   2. COMPLETE PRISMA MIGRATION HISTORY
   Returns all columns and all rows available in Prisma's migration table.
   If the table is absent, the query failure is evidence and must be reported.
   ======================================================================== */
SELECT *
FROM public."_prisma_migrations"
ORDER BY started_at, migration_name;

/* Explicit status fields for the evidence worksheet. */
SELECT
    id,
    migration_name,
    checksum,
    started_at,
    finished_at,
    applied_steps_count,
    rolled_back_at,
    logs,
    CASE
        WHEN rolled_back_at IS NOT NULL THEN 'ROLLED_BACK'
        WHEN finished_at IS NULL THEN 'INCOMPLETE_OR_FAILED'
        WHEN applied_steps_count = 0 THEN 'ZERO_STEPS_RECORDED'
        ELSE 'COMPLETED'
    END AS calculated_status
FROM public."_prisma_migrations"
ORDER BY started_at, migration_name;

/* ========================================================================
   3. SPECIFIC SEARCH FOR THE MISSING DESIGN STUDIO MIGRATION
   Proves whether the exact migration name exists in live Prisma history.
   It does not provide or reconstruct migration SQL.
   ======================================================================== */
SELECT *
FROM public."_prisma_migrations"
WHERE migration_name = '20261125182742_add_design_studio_sessions_and_revisions';

SELECT
    migration_name,
    checksum,
    started_at,
    finished_at,
    applied_steps_count,
    rolled_back_at,
    logs,
    CASE
        WHEN rolled_back_at IS NOT NULL THEN 'ROLLED_BACK'
        WHEN finished_at IS NULL THEN 'INCOMPLETE_OR_FAILED'
        WHEN applied_steps_count = 0 THEN 'ZERO_STEPS_RECORDED'
        ELSE 'COMPLETED'
    END AS calculated_status
FROM public."_prisma_migrations"
WHERE migration_name = '20261125182742_add_design_studio_sessions_and_revisions';

/* Related names are evidence only; names do not prove table structure. */
SELECT
    migration_name,
    checksum,
    started_at,
    finished_at,
    applied_steps_count,
    rolled_back_at
FROM public."_prisma_migrations"
WHERE lower(migration_name) LIKE '%design%'
   OR lower(migration_name) LIKE '%studio%'
   OR lower(migration_name) LIKE '%revision%'
ORDER BY started_at, migration_name;

/* ========================================================================
   4. COMPLETE PUBLIC-SCHEMA TABLE INVENTORY
   Returns actual tables/views. It does not reference an application table by
   name, so it still returns rows when candidate Design Studio tables are absent.
   ======================================================================== */
SELECT
    table_schema,
    table_name,
    table_type
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

/* PostgreSQL catalog form, including ordinary and partitioned relations. */
SELECT
    n.nspname AS schema_name,
    c.relname AS relation_name,
    c.relkind AS relation_kind,
    CASE c.relkind
        WHEN 'r' THEN 'ordinary_table'
        WHEN 'p' THEN 'partitioned_table'
        WHEN 'v' THEN 'view'
        WHEN 'm' THEN 'materialized_view'
        WHEN 'f' THEN 'foreign_table'
        ELSE c.relkind::text
    END AS relation_kind_label,
    pg_get_userbyid(c.relowner) AS owner_name
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
ORDER BY c.relname;

/* ========================================================================
   5. COMPLETE COLUMN INVENTORY
   Returns data types, nullability, defaults, and positions for public columns.
   ======================================================================== */
SELECT
    table_schema,
    table_name,
    ordinal_position,
    column_name,
    data_type,
    udt_schema,
    udt_name,
    is_nullable,
    column_default,
    character_maximum_length,
    numeric_precision,
    numeric_scale,
    datetime_precision
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

/* ========================================================================
   6. PRIMARY KEYS AND UNIQUE CONSTRAINTS
   Returns actual constrained columns and their order.
   ======================================================================== */
SELECT
    tc.table_schema,
    tc.table_name,
    tc.constraint_name,
    tc.constraint_type,
    string_agg(kcu.column_name, ', ' ORDER BY kcu.ordinal_position)
        AS constrained_columns
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON tc.constraint_schema = kcu.constraint_schema
 AND tc.constraint_name = kcu.constraint_name
 AND tc.table_schema = kcu.table_schema
 AND tc.table_name = kcu.table_name
WHERE tc.table_schema = 'public'
  AND tc.constraint_type IN ('PRIMARY KEY', 'UNIQUE')
GROUP BY tc.table_schema, tc.table_name, tc.constraint_name, tc.constraint_type
ORDER BY tc.table_name, tc.constraint_type, tc.constraint_name;

/* Exact PostgreSQL constraint definitions, including checks if present. */
SELECT
    n.nspname AS schema_name,
    c.relname AS table_name,
    con.conname AS constraint_name,
    CASE con.contype
        WHEN 'p' THEN 'PRIMARY KEY'
        WHEN 'u' THEN 'UNIQUE'
        WHEN 'f' THEN 'FOREIGN KEY'
        WHEN 'c' THEN 'CHECK'
        WHEN 'x' THEN 'EXCLUSION'
        ELSE con.contype::text
    END AS constraint_type,
    pg_get_constraintdef(con.oid) AS constraint_definition
FROM pg_catalog.pg_constraint con
JOIN pg_catalog.pg_class c ON c.oid = con.conrelid
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
ORDER BY c.relname, con.conname;

/* ========================================================================
   7. FOREIGN-KEY INVENTORY
   Returns actual source/target columns and exact PostgreSQL definitions.
   ======================================================================== */
SELECT
    tc.constraint_schema,
    tc.table_name AS source_table,
    tc.constraint_name,
    kcu.ordinal_position,
    kcu.column_name AS source_column,
    ccu.table_schema AS target_schema,
    ccu.table_name AS target_table,
    ccu.column_name AS target_column
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON tc.constraint_schema = kcu.constraint_schema
 AND tc.constraint_name = kcu.constraint_name
 AND tc.table_name = kcu.table_name
JOIN information_schema.constraint_column_usage ccu
  ON tc.constraint_schema = ccu.constraint_schema
 AND tc.constraint_name = ccu.constraint_name
WHERE tc.table_schema = 'public'
  AND tc.constraint_type = 'FOREIGN KEY'
ORDER BY tc.table_name, tc.constraint_name, kcu.ordinal_position;

SELECT
    connamespace::regnamespace AS schema_name,
    conrelid::regclass AS source_table,
    conname AS constraint_name,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_catalog.pg_constraint
WHERE contype = 'f'
  AND connamespace = 'public'::regnamespace
ORDER BY conrelid::regclass::text, conname;

/* ========================================================================
   8. INDEX INVENTORY
   Returns actual index names, definitions, uniqueness, validity, and type.
   ======================================================================== */
SELECT
    schemaname,
    tablename,
    indexname,
    indexdef
FROM pg_catalog.pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

SELECT
    ns.nspname AS schema_name,
    tbl.relname AS table_name,
    idx.relname AS index_name,
    am.amname AS index_type,
    pg_get_indexdef(i.indexrelid) AS index_definition,
    i.indisunique AS is_unique,
    i.indisprimary AS is_primary,
    i.indisvalid AS is_valid
FROM pg_catalog.pg_index i
JOIN pg_catalog.pg_class idx ON idx.oid = i.indexrelid
JOIN pg_catalog.pg_class tbl ON tbl.oid = i.indrelid
JOIN pg_catalog.pg_namespace ns ON ns.oid = tbl.relnamespace
JOIN pg_catalog.pg_am am ON am.oid = idx.relam
WHERE ns.nspname = 'public'
ORDER BY tbl.relname, idx.relname;

/* ========================================================================
   9. POSTGRESQL ENUM TYPES AND VALUES
   Proves actual enum labels and ordering used by the database.
   ======================================================================== */
SELECT
    n.nspname AS schema_name,
    t.typname AS enum_name,
    e.enumsortorder,
    e.enumlabel
FROM pg_catalog.pg_type t
JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
JOIN pg_catalog.pg_enum e ON e.enumtypid = t.oid
WHERE n.nspname = 'public'
ORDER BY n.nspname, t.typname, e.enumsortorder;

/* ========================================================================
   10. DESIGN STUDIO-RELATED TABLE DISCOVERY
   Does not assume DesignStudioSession or DesignStudioRevision exist.
   Returns zero rows if no matching public tables exist.
   ======================================================================== */
SELECT
    n.nspname AS schema_name,
    c.relname AS table_name,
    c.relkind AS relation_kind,
    CASE c.relkind
        WHEN 'r' THEN 'ordinary_table'
        WHEN 'p' THEN 'partitioned_table'
        WHEN 'v' THEN 'view'
        WHEN 'm' THEN 'materialized_view'
        ELSE c.relkind::text
    END AS relation_kind_label
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p', 'v', 'm')
  AND (
       lower(c.relname) LIKE '%design%'
    OR lower(c.relname) LIKE '%studio%'
    OR lower(c.relname) LIKE '%session%'
    OR lower(c.relname) LIKE '%revision%'
    OR lower(c.relname) LIKE '%generation%'
  )
ORDER BY c.relname;

/* ========================================================================
   11. DESIGN STUDIO-RELATED COLUMN DISCOVERY
   Searches actual public table and column names; no candidate column is assumed.
   ======================================================================== */
SELECT
    c.table_schema,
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
       lower(c.table_name) LIKE '%design%'
    OR lower(c.table_name) LIKE '%studio%'
    OR lower(c.table_name) LIKE '%session%'
    OR lower(c.table_name) LIKE '%revision%'
    OR lower(c.table_name) LIKE '%generation%'
    OR lower(c.column_name) LIKE '%design%'
    OR lower(c.column_name) LIKE '%studio%'
    OR lower(c.column_name) LIKE '%session%'
    OR lower(c.column_name) LIKE '%revision%'
    OR lower(c.column_name) LIKE '%generation%'
  )
ORDER BY c.table_name, c.ordinal_position;

/* ========================================================================
   12. ACTUAL AI DESIGN WORKFLOW RELATIONSHIPS
   Uses catalog metadata only. It safely returns zero rows if candidate tables,
   columns, or foreign keys do not exist. It does not join application records.
   ======================================================================== */
SELECT
    tc.table_schema,
    tc.table_name AS source_table,
    tc.constraint_name,
    kcu.ordinal_position,
    kcu.column_name AS source_column,
    ccu.table_schema AS target_schema,
    ccu.table_name AS target_table,
    ccu.column_name AS target_column,
    pg_get_constraintdef(pc.oid) AS constraint_definition
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON tc.constraint_schema = kcu.constraint_schema
 AND tc.constraint_name = kcu.constraint_name
 AND tc.table_name = kcu.table_name
JOIN information_schema.constraint_column_usage ccu
  ON tc.constraint_schema = ccu.constraint_schema
 AND tc.constraint_name = ccu.constraint_name
JOIN pg_catalog.pg_constraint pc
  ON pc.conname = tc.constraint_name
 AND pc.connamespace = tc.constraint_schema::regnamespace
JOIN pg_catalog.pg_class source_class
  ON source_class.oid = pc.conrelid
 AND source_class.relname = tc.table_name
JOIN pg_catalog.pg_namespace source_namespace
  ON source_namespace.oid = source_class.relnamespace
 AND source_namespace.nspname = tc.table_schema
WHERE tc.table_schema = 'public'
  AND tc.constraint_type = 'FOREIGN KEY'
  AND source_namespace.nspname = 'public'
  AND (
       lower(tc.table_name) LIKE '%design%'
    OR lower(tc.table_name) LIKE '%studio%'
    OR lower(tc.table_name) LIKE '%session%'
    OR lower(tc.table_name) LIKE '%revision%'
    OR lower(tc.table_name) LIKE '%generation%'
    OR lower(tc.table_name) LIKE '%analysis%'
    OR lower(tc.table_name) LIKE '%upload%'
    OR lower(ccu.table_name) LIKE '%design%'
    OR lower(ccu.table_name) LIKE '%studio%'
    OR lower(ccu.table_name) LIKE '%session%'
    OR lower(ccu.table_name) LIKE '%revision%'
    OR lower(ccu.table_name) LIKE '%generation%'
    OR lower(ccu.table_name) LIKE '%analysis%'
    OR lower(ccu.table_name) LIKE '%upload%'
  )
ORDER BY tc.table_name, tc.constraint_name, kcu.ordinal_position;

/* ========================================================================
   13. SAFE TABLE-EXISTENCE VERIFICATION
   This query never references a possibly missing application table.
   Use its results to decide which optional exact-count query is safe to run.
   ======================================================================== */
SELECT
    requested_table_name,
    CASE
        WHEN t.table_name IS NULL THEN false
        ELSE true
    END AS exists_in_public_schema,
    t.table_type
FROM (
    VALUES
        ('User'),
        ('Company'),
        ('StaffMembership'),
        ('Role'),
        ('Permission'),
        ('RolePermission'),
        ('UserRoleAssignment'),
        ('Invitation'),
        ('Project'),
        ('ConsultationBooking'),
        ('ChatSession'),
        ('RoomUpload'),
        ('RoomAnalysis'),
        ('DesignGeneration'),
        ('GeneratedDesign'),
        ('DesignProduct'),
        ('SavedDesign'),
        ('DesignModification'),
        ('DesignStudioSession'),
        ('DesignStudioRevision')
) AS requested(requested_table_name)
LEFT JOIN information_schema.tables t
  ON t.table_schema = 'public'
 AND t.table_name = requested.requested_table_name
ORDER BY requested_table_name;

/* ========================================================================
   14. OPTIONAL INDIVIDUAL EXACT ROW COUNTS
   Prerequisite: run section 13 first. Execute only a statement whose table
   exists_in_public_schema is true. A missing table must not be hidden.
   Each count is exact for the instant the statement runs; it is not an estimate.
   ======================================================================== */

-- OPTIONAL; execute only if public."User" exists.
SELECT 'User' AS table_name, count(*) AS exact_row_count
FROM public."User";

-- OPTIONAL; execute only if public."Company" exists.
SELECT 'Company' AS table_name, count(*) AS exact_row_count
FROM public."Company";

-- OPTIONAL; execute only if public."StaffMembership" exists.
SELECT 'StaffMembership' AS table_name, count(*) AS exact_row_count
FROM public."StaffMembership";

-- OPTIONAL; execute only if public."Project" exists.
SELECT 'Project' AS table_name, count(*) AS exact_row_count
FROM public."Project";

-- OPTIONAL; execute only if public."ConsultationBooking" exists.
SELECT 'ConsultationBooking' AS table_name, count(*) AS exact_row_count
FROM public."ConsultationBooking";

-- OPTIONAL; execute only if public."ChatSession" exists.
SELECT 'ChatSession' AS table_name, count(*) AS exact_row_count
FROM public."ChatSession";

-- OPTIONAL; execute only if public."RoomUpload" exists.
SELECT 'RoomUpload' AS table_name, count(*) AS exact_row_count
FROM public."RoomUpload";

-- OPTIONAL; execute only if public."RoomAnalysis" exists.
SELECT 'RoomAnalysis' AS table_name, count(*) AS exact_row_count
FROM public."RoomAnalysis";

-- OPTIONAL; execute only if public."DesignGeneration" exists.
SELECT 'DesignGeneration' AS table_name, count(*) AS exact_row_count
FROM public."DesignGeneration";

-- OPTIONAL; execute only if public."GeneratedDesign" exists.
SELECT 'GeneratedDesign' AS table_name, count(*) AS exact_row_count
FROM public."GeneratedDesign";

-- OPTIONAL; execute only if public."DesignStudioSession" exists.
SELECT 'DesignStudioSession' AS table_name, count(*) AS exact_row_count
FROM public."DesignStudioSession";

-- OPTIONAL; execute only if public."DesignStudioRevision" exists.
SELECT 'DesignStudioRevision' AS table_name, count(*) AS exact_row_count
FROM public."DesignStudioRevision";

/* ========================================================================
   15. EVIDENCE INTERPRETATION CHECKLIST
   This section is comments only; no statement is executed.
   ======================================================================== */
/*
   Record these facts after execution:

   [ ] Database identity confirmed.
   [ ] Full _prisma_migrations result exported.
   [ ] Missing migration exact-name result exported.
   [ ] Public table inventory exported.
   [ ] Public column inventory exported.
   [ ] Primary/unique constraint result exported.
   [ ] Foreign-key result exported.
   [ ] Index result exported.
   [ ] Enum result exported.
   [ ] Design Studio table discovery exported, including zero rows if applicable.
   [ ] Design Studio column discovery exported.
   [ ] AI workflow relationship discovery exported.
   [ ] Table-existence verification exported.
   [ ] Optional exact counts run only for confirmed tables.

   Interpretation rules:
   - A successful query with rows means the queried evidence exists and was returned.
   - A successful query with zero rows means no matching rows were found; it does not
     prove that a migration was never applied.
   - A failed query is a separate evidence result and must be reported unchanged.
   - A migration name without a matching local SQL file remains a reconciliation block.
   - A matching migration name with a different checksum is migration drift.
   - A NULL finished_at or non-NULL rolled_back_at requires investigation.
   - Do not mark a migration applied or unapplied from table presence alone.
*/
