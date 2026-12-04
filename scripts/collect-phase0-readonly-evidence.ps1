[CmdletBinding()]
param(
    [string]$Container = 'postgres-mfh',
    [string]$Database = 'my_first_home_interiors',
    [string]$OutputRoot = (Join-Path (Get-Location) 'phase-0-evidence')
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if ($Container -ne 'postgres-mfh' -or $Database -ne 'my_first_home_interiors') {
    throw 'Refusing unexpected target. This collector is intentionally fixed to postgres-mfh / my_first_home_interiors.'
}

$containerState = (& docker inspect $Container --format '{{.State.Status}}' 2>&1 | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $containerState -ne 'running') {
    throw "Refusing collection because $Container is not running. State: $containerState"
}

$stamp = [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssZ')
$outputBase = New-Item -ItemType Directory -Path $OutputRoot -Force
$outputDir = Join-Path $outputBase.FullName "main-$stamp"
New-Item -ItemType Directory -Path $outputDir -Force | Out-Null

function Invoke-ReadOnlyPsql {
    param(
        [Parameter(Mandatory = $true)][string]$Name,
        [Parameter(Mandatory = $true)][string]$Query
    )

    $path = Join-Path $outputDir $Name
    $result = & docker exec $Container psql -U postgres -d $Database -X -P pager=off -v ON_ERROR_STOP=1 --csv -c $Query 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "Read-only query failed for ${Name}: $($result -join [Environment]::NewLine)"
    }
    $result | Out-File -LiteralPath $path -Encoding utf8
}

Invoke-ReadOnlyPsql '01_database_identity.csv' @'
SELECT current_database() AS database, current_user, inet_server_addr() AS server_addr,
       inet_server_port() AS server_port, version()
'@

Invoke-ReadOnlyPsql '02_extensions.csv' @'
SELECT extname, extversion FROM pg_extension ORDER BY extname
'@

Invoke-ReadOnlyPsql '03_prisma_migrations.csv' @'
SELECT migration_name, checksum, started_at, finished_at, applied_steps_count,
       rolled_back_at, logs
FROM _prisma_migrations ORDER BY started_at
'@

Invoke-ReadOnlyPsql '04_public_relations.csv' @'
SELECT n.nspname AS schema_name, c.relname AS relation_name,
       CASE c.relkind WHEN 'r' THEN 'table' WHEN 'v' THEN 'view' WHEN 'm' THEN 'materialized_view'
            WHEN 'S' THEN 'sequence' ELSE c.relkind::text END AS relation_kind
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','v','m','S')
ORDER BY c.relname
'@

Invoke-ReadOnlyPsql '05_public_columns.csv' @'
SELECT table_name, ordinal_position, column_name, data_type, udt_schema, udt_name,
       is_nullable, column_default
FROM information_schema.columns WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position
'@

Invoke-ReadOnlyPsql '06_public_indexes.csv' @'
SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes WHERE schemaname = 'public' ORDER BY tablename, indexname
'@

Invoke-ReadOnlyPsql '07_public_constraints.csv' @'
SELECT n.nspname AS schema_name, cls.relname AS table_name, con.conname,
       CASE con.contype WHEN 'p' THEN 'PRIMARY KEY' WHEN 'u' THEN 'UNIQUE'
            WHEN 'f' THEN 'FOREIGN KEY' WHEN 'c' THEN 'CHECK' ELSE con.contype::text END AS constraint_type,
       pg_get_constraintdef(con.oid) AS definition, con.convalidated
FROM pg_constraint con
JOIN pg_class cls ON cls.oid = con.conrelid
JOIN pg_namespace n ON n.oid = cls.relnamespace
WHERE n.nspname = 'public' ORDER BY cls.relname, con.conname
'@

Invoke-ReadOnlyPsql '08_public_enums.csv' @'
SELECT n.nspname AS schema_name, t.typname AS enum_name,
       e.enumsortorder, e.enumlabel
FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
JOIN pg_enum e ON e.enumtypid = t.oid
WHERE n.nspname = 'public' ORDER BY t.typname, e.enumsortorder
'@

Invoke-ReadOnlyPsql '09_public_sequences.csv' @'
SELECT sequence_schema, sequence_name, data_type, start_value, minimum_value,
       maximum_value, increment, cycle_option
FROM information_schema.sequences WHERE sequence_schema = 'public'
ORDER BY sequence_name
'@

Invoke-ReadOnlyPsql '10_public_table_counts.csv' @'
SELECT schemaname, relname AS table_name, n_live_tup::bigint AS estimated_live_rows
FROM pg_stat_user_tables WHERE schemaname = 'public' ORDER BY relname
'@

$countSql = "SELECT format('SELECT %L AS table_name, count(*) AS row_count FROM %I.%I;', tablename, schemaname, tablename) FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
$exactCounts = (& docker exec $Container psql -U postgres -d $Database -X -Atc $countSql) |
    & docker exec -i $Container psql -U postgres -d $Database -X -P pager=off --csv -At 2>&1
if ($LASTEXITCODE -ne 0) {
    throw "Read-only exact row-count query failed: $($exactCounts -join [Environment]::NewLine)"
}
@('table_name,row_count') + $exactCounts |
    Out-File -LiteralPath (Join-Path $outputDir '10b_public_exact_table_counts.csv') -Encoding utf8

Invoke-ReadOnlyPsql '11_design_studio_objects.csv' @'
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('DesignSession','DesignRevision','RoomUpload','RoomAnalysis','GeneratedDesign')
ORDER BY table_name, ordinal_position
'@

Invoke-ReadOnlyPsql '12_ownership_columns.csv' @'
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND column_name ILIKE ANY (ARRAY['%company%', '%tenant%', '%membership%'])
ORDER BY table_name, column_name
'@

@(
    "Target container: $Container"
    "Target database: $Database"
    "Collected UTC: $stamp"
    "Mode: read-only catalog and aggregate queries; no DDL or DML"
    "Secrets: none exported"
    "Files: $((Get-ChildItem -LiteralPath $outputDir -File).Count) CSV exports"
) | Out-File -LiteralPath (Join-Path $outputDir 'README.txt') -Encoding utf8

Write-Output $outputDir
