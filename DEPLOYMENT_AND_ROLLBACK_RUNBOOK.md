# Deployment and Rollback Runbook

## Current release boundary

Do not deploy a schema change to the main database. Do not run `prisma migrate reset`, `db push`, `migrate deploy`, `migrate resolve`, destructive Docker commands or unauthorised backfills.

## Safe release preparation

1. Review the working-tree diff and preserve unrelated changes.
2. Run the frontend build, backend build and complete backend test suite.
3. Validate environment configuration without printing secrets.
4. Rehearse approved migrations only against an isolated disposable database whose connection guard excludes the main database.
5. Capture migration, backup/restore, security and UAT evidence.
6. Obtain owner, DBA, security and operations approval before production rollout.

## Rollback boundary

Use the approved deployment rollback and database restore plan supplied by the DBA. Application rollback must remain compatible with the deployed schema. Do not invent a destructive down migration or rewrite migration checksums.
