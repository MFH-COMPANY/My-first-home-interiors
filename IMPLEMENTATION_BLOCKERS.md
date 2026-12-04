# Implementation Blockers

Reviewed: 2026-12-04

## B-001 — Migration lineage and production schema approval

The local repository contains numeric migrations through `0013`, while the supplied reports identify unresolved divergence and a missing historical Design Studio migration source. The latest local-Docker evidence is not independent production DBA evidence. No production reconciliation is authorised.

Required: the complete read-only DBA export package, authoritative historical SQL or a signed baseline decision, schema variance review, ownership/backfill approval and rollback plan.

## B-002 — Procurement lifecycle schema

The current `ProcurementRequest` model stores one request/status row. The PRD requires immutable versions, approved-version vendor visibility, substitutions, dispatches, partial deliveries, verification and discrepancy resolution. Implementing this safely requires additive models and migration approval.

## B-003 — External integrations and operational approvals

Invitation delivery, R2 storage, OpenAI, payment gateway production activation, monitoring and notification delivery require environment configuration and owner/provider approval. The application fails closed where required; credentials were not invented.

## B-004 — Evidence depth

Unit/controller tests pass, but disposable PostgreSQL integration, browser journeys, backup/restore rehearsal, performance budgets and UAT sign-off are not yet recorded.

## B-005 — DeliveryProject and catalogue project linkage

The current catalogue material-selection/request endpoints authorize against the public portfolio `Project` model, while the Site Engineer workspace uses operational `DeliveryProject`. The UI does not bridge these models or show a fake request action. A safe material-request integration needs an approved relationship/API design and, if required, additive schema work.
