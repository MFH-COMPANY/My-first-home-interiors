# PRD Traceability Matrix

Reviewed: 2026-12-04. Evidence is repository code, automated tests, build output and the read-only package under `phase-0-evidence/main-20261204T155312Z/`.

| Phase | Requirement area | Repository evidence | Status | Test/evidence |
| --- | --- | --- | --- | --- |
| 0 | Database identity and migration reconciliation | `PHASE_0_FINAL_RECONCILIATION_STATUS.md`, read-only evidence package | BLOCKED | Evidence confirms substantial divergence; independent DBA package and historical SQL are absent. |
| 1 | Roles, memberships, permissions, invitations, session controls | `backend/src/authorization.service.ts`, `backend/src/company.controller.ts`, `backend/src/invitations.controller.ts`, Prisma RBAC models | IMPLEMENTED — TESTS PENDING | Authorization, invitation, role matrix and boundary suites pass; disposable DB integration remains. |
| 2 | DeliveryProject, assignments, milestones, tasks, documents, activity | `backend/src/delivery-projects.service.ts`, `backend/src/delivery-projects.controller.ts`, Prisma delivery models | IMPLEMENTED — TESTS PENDING | 12 service authorization tests pass; default naming, designer mutation isolation, publish permission and same-company task assignee checks are covered. Complete API/UI journey is not evidenced. |
| 3 | Catalogue, vendors, product submissions and verified prices | `backend/src/catalogue-vendors.controller.ts`, `backend/prisma/schema.prisma` | IMPLEMENTED — TESTS PENDING | Catalogue/vendor isolation suites pass; price history and full vendor-order flow remain incomplete. |
| 4 | Site reports, material request drafts, attachments and confidential wages | `src/RoleDashboards.jsx`, `backend/src/delivery-projects.service.ts`, Prisma `SiteReport`, `WageRecord`, upload service | IN PROGRESS | Site Engineer assigned-project UI, validated private daily progress submission, and manager-only publication are implemented against existing APIs; attachments, retry, delivery verification and isolated wage API remain incomplete. |
| 5 | Versioned material request-to-delivery lifecycle | `ProcurementRequest` currently has a single status and no version/delivery/discrepancy models | BLOCKED | Requires approved additive schema and migrations; no claim of completion. |
| 6 | Invoices, expenses, sandbox payments, webhooks, wages | `VendorPayment`, webhook endpoint and signature/idempotency tests | IN PROGRESS | Payment security tests pass; invoices, expenses, reconciliation and wage reporting are incomplete. |
| 7 | Designer profile, design versions, review and assignment workflow | `backend/src/designer-workspace.controller.ts`, `backend/src/designer-workspace.service.ts`, `backend/src/uploads.service.ts`, `src/RoleDashboards.jsx`, `src/AdminApp.jsx`, `ProjectDocument`, `ProjectActivity` | IN PROGRESS | Assigned-project UI, private design upload, immutable document submissions, internal comments, manager review workspace, changes-requested/approval, finalization and explicit publication are implemented. Focused workflow tests and frontend build pass. First-class revision/comment schema, direct brief-to-DeliveryProject foreign key, and browser/UAT evidence remain incomplete. |
| 8 | AI grounding and deterministic quotations | `backend/src/ai.service.ts`, `backend/src/quotation.service.ts`, quotation tests | IMPLEMENTED — TESTS PENDING | Grounding and integer-cent calculation tests pass; end-to-end acceptance evidence remains. |
| 9 | Client privacy, publication and handover | `backend/src/delivery-projects.service.ts`, `CustomerController`, client frontend | IN PROGRESS | Client ownership/publication tests pass; full handover and published-field review incomplete. |
| 10 | Analytics, notifications, jobs and exports | No complete role-specific analytics/job module found | NOT STARTED | No production evidence. |
| 11 | Security, performance, recovery, deployment and UAT | Existing runbooks and Phase 0 evidence only | NOT STARTED | Release checklist and UAT evidence remain outstanding. |

## Baseline verification

- Frontend `npm run build`: passed.
- Backend `npm run build`: passed.
- Backend Jest: 21 suites and 78 tests passed.
- Prisma main database: read-only evidence only; no schema action performed.
