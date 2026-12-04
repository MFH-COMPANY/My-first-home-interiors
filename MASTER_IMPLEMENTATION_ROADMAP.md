# Master Implementation Roadmap

Status: **IN PROGRESS**  
Last reviewed: 2026-12-04

This roadmap records the implementation boundary for the Production PRD v1.1. It is evidence-based and does not treat local Docker evidence as production approval.

## Current gates

1. Preserve the main PostgreSQL database and historical migration files.
2. Obtain the missing independent DBA evidence and authoritative source/baseline for the historical Design Studio migration.
3. Obtain DBA and business approval for an additive, forward-only schema reconciliation.
4. Continue safe application, test, documentation and frontend work that does not require an unauthorised schema change.

## Dependency order

| Workstream | Current status | Next safe action |
| --- | --- | --- |
| Phase 0 database reconciliation | BLOCKED | Attach the required DBA evidence and signed lineage decision. |
| Identity, memberships and RBAC | IMPLEMENTED — TESTS PENDING | Add integration coverage against disposable PostgreSQL for invitation, suspension and revocation paths. |
| Delivery projects | IMPLEMENTED — TESTS PENDING | Add API integration coverage and complete project-facing UI workflows. |
| Catalogue and vendors | IMPLEMENTED — TESTS PENDING | Add verified price history and vendor-order integration after approved schema work. |
| Site operations | IN PROGRESS | Separate material requests, daily reports and confidential labour workflows. |
| Procurement lifecycle | BLOCKED | Approve schema for immutable request versions, deliveries and discrepancies. |
| Finance and wages | IN PROGRESS | Keep sandbox-only payment adapter and add reconciliation/export evidence. |
| Designer workspace | IN PROGRESS | Complete versioned design submission/review UI and API integration. |
| AI and quotations | IMPLEMENTED — TESTS PENDING | Add end-to-end evidence for catalogue grounding and accepted quotation snapshots. |
| Client dashboard | IN PROGRESS | Complete explicit publication APIs and client-visible project UI. |
| Analytics and automation | NOT STARTED | Define source-record queries and notification/job infrastructure after core workflows. |
| Production readiness | NOT STARTED | Run after the feature and database gates are closed. |

## Safety boundary

No production migration, reset, deploy, resolve, push, backfill, DDL, DML or Docker volume deletion was performed in this review.
