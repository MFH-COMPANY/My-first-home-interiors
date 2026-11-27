# Phase 0 Security Findings

Audit mode: remediation verification after source changes. Database and migration state remain unverified.

## Remediation update — 2026-11-27

Implemented controls:

- Multi-company authorization now fails closed when no explicit `x-company-id` context is supplied; a single active membership remains compatible.
- Anonymous booking requests cannot attach private designs or room uploads; referenced projects must be published.
- Admin enquiry and booking reads/updates are restricted to records assigned to an active administrator in the authorized company, and assignee changes validate company membership.
- Admin booking and enquiry responses use explicit projections and do not serialize internal booking notes or financial brief fields.
- AI retrieval is restricted to published catalogue/project records and allowlisted public fields; supplier, tags, and other non-public fields are excluded from prompt context.

These changes reduce exposure but do not close the schema-level tenant gap. `Enquiry`, `ConsultationBooking`, `CatalogueProduct`, and `KnowledgeDocument` have no `companyId`/visibility owner in the current Prisma schema. Unassigned workflow records therefore cannot be safely attributed to a company and are fail-closed from company admin workflow queries. An additive ownership migration and approved backfill are required; no migration was generated or applied.

## Current remediation decision

**REMEDIATION BLOCKED – MIGRATION HISTORY MUST BE RECONCILED FIRST.** The controller fixes are retained, but they are not a substitute for enforceable ownership. The ownership matrix and endpoint authorization matrix are in [PHASE_0_TENANT_SCHEMA_DESIGN.md](./PHASE_0_TENANT_SCHEMA_DESIGN.md). The proposed SQL and backfill plan are not executable project changes.

## Severity definitions

- Critical: likely cross-tenant, financial, or privilege boundary failure; blocks Phase 1.
- High: material security weakness or missing control before production expansion.
- Medium: meaningful hardening gap with bounded current exposure.
- Informational: design or operational improvement.

## Findings

| ID | Severity | Affected endpoint/code | Evidence | Recommended fix | Existing test coverage |
|---|---|---|---|---|---|
| SEC-001 | Critical | `GET/PATCH /api/admin/workflows/enquiries*` | [admin-workflows.controller.ts](./backend/src/admin-workflows.controller.ts) checks permission but queries enquiries without `companyId`; assigned admin is not verified against the active company. | Introduce a single tenant-scoped repository/policy; filter every enquiry by tenant and validate assignee membership in the same transaction. | No cross-company enquiry test found. |
| SEC-002 | Critical | `GET /api/bookings`, `PATCH /api/bookings/:id/status`, `PATCH /api/bookings/:id/reschedule`, `PATCH /api/bookings/:id` | [bookings.controller.ts](./backend/src/bookings.controller.ts) uses legacy `ADMIN` guard and global booking queries; no company ownership filter. Responses include project/assigned admin relations. | Add company ownership to booking/project/customer model and use permission + tenant scope; return role-specific DTOs. | Booking conflict/creation tests exist; no cross-company admin booking test. |
| SEC-003 | High | `GET /api/admin/overview` | [admin.controller.ts](./backend/src/admin.controller.ts) scopes project counts but counts catalogue products, enquiries, bookings and chat sessions globally. | Scope every count by authorized tenant or explicitly classify data as platform-level and restrict access to platform owner. | No tenant-count isolation test. |
| SEC-004 | Critical | Admin catalogue and knowledge routes | [admin.controller.ts](./backend/src/admin.controller.ts) and [knowledge.controller.ts](./backend/src/knowledge.controller.ts) query/write catalogue and knowledge without a company boundary. | Add ownership/company IDs and tenant-scoped policies before supporting multiple companies. | No cross-company catalogue/knowledge tests. |
| SEC-005 | High | `POST /api/bookings` | The route is public; selected design/upload ownership checks run only when `user?.id` exists in [bookings.controller.ts](./backend/src/bookings.controller.ts). Anonymous requests may submit references to another user’s IDs. | Either require authentication for referenced records or reject `selectedDesignId`/`originalRoomUploadId` for anonymous requests; validate consent and ownership in one transaction. | Existing tests cover authenticated ownership paths only. |
| SEC-006 | High | `GET /api/auth/me`, all multi-company routes | [authorization.service.ts](./backend/src/authorization.service.ts) returns the first active membership by `createdAt`; no selected tenant/company context exists. | Require an explicit company context, validate membership on every request, and define platform-owner behavior separately. | Tests cover no membership and project access, not multiple memberships. |
| SEC-007 | High | Routes using `RolesGuard` and permission service | [auth.ts](./backend/src/auth.ts) uses legacy `User.role`; new company RBAC uses `StaffMembership` assignments. The two policy systems can disagree. | Converge on one policy evaluator; retain compatibility only through a documented migration adapter with denial-by-default behavior. | Role-assignment escalation tests exist; no matrix testing of role/permission disagreement. |
| SEC-008 | High | `POST /api/uploads/admin`, project/product media | Project upload checks company, but product upload checks only global product existence in [uploads.controller.ts](./backend/src/uploads.controller.ts). [uploads.service.ts](./backend/src/uploads.service.ts) may use a public base URL. | Tenant-scope products and centralize private asset authorization; use signed URLs for confidential assets; add content scanning. | Upload MIME/ownership tests exist; no cross-company product/file test. |
| SEC-009 | High | Client/vendor visibility and future APIs | No client/vendor API exists, so there is no enforceable allowlist for approved costs, wages, internal notes, or vendor-only data. | Define separate response DTOs/projections for owner, manager, designer, engineer, vendor and client; never serialize Prisma entities directly. | No client/vendor visibility tests. |
| SEC-010 | High | Financial workflows | No payment, quotation, vendor settlement, wage or ledger model/controller exists. | Block financial implementation until provider, ledger, webhook, refund, settlement and audit decisions are approved. | No payment tests. |
| SEC-011 | High | `POST /api/chat/messages`, AI retrieval | [ai.service.ts](./backend/src/ai.service.ts) retrieves published products/projects/knowledge globally, not by company or explicit public visibility policy. | Define public-vs-company AI corpora, apply tenant/project filters, minimize prompt data, add quotas and audit events. | AI retrieval grounding test verifies published filtering, not tenant isolation. |
| SEC-012 | Medium | `GET /api/admin/audit-logs` | Audit log access is limited by permission but output is not paginated and metadata may contain sensitive values. | Redact sensitive metadata, scope by tenant/platform owner, paginate, define retention and tamper-evidence. | No audit data leakage/retention tests. |
| SEC-013 | Medium | File uploads | [uploads.service.ts](./backend/src/uploads.service.ts) checks declared MIME and size but does not inspect file signatures or malware. | Add magic-byte validation, malware scanning, image/video normalization, decompression limits and quarantine status. | Unsupported MIME and private ownership tests exist. |
| SEC-014 | Medium | Authentication/session lifecycle | Token hashing and rotation are present, but production secret management, cookie/storage policy, MFA, login-specific throttling and session monitoring are not evidenced. | Obtain deployment evidence; decide secure token storage, MFA scope, login throttling, secret rotation and incident response. | Authentication hash/role tests exist; no security integration tests. |
| SEC-015 | High | Invitation acceptance | Atomic invitation claim is good, but new user creation does not create a customer profile and invitation role authority is not reconciled with legacy user role. | Define staff onboarding state, role synchronization policy, audit actor semantics and tenant context. | Replay/concurrency tests exist. |

## Positive controls

- Customer chat history is constrained by `userId` in [chat.controller.ts](./backend/src/chat.controller.ts).
- Customer design save/modification ownership is checked in [customer.controller.ts](./backend/src/customer.controller.ts).
- Private room upload download uses authenticated `userId` ownership in [uploads.service.ts](./backend/src/uploads.service.ts).
- Project access checks both company and designer assignment in [authorization.service.ts](./backend/src/authorization.service.ts).
- Existing tests cover authorization context, cross-company project denial, designer assignment denial, invitation replay, self-promotion, and customer ownership.

## Required security remediation tests before Phase 1

1. Cross-company enquiry read/update/assignment denial.
2. Cross-company booking read/update/status/reschedule denial.
3. Cross-company catalogue, knowledge, product-upload and project-media denial.
4. Multiple-membership tenant selection and denial of implicit first-membership access.
5. Legacy `User.role` versus membership-permission disagreement matrix.
6. Anonymous booking rejection when design/upload references are supplied.
7. Client response cannot contain `internalNotes`, `budgetInfo`, worker wages, vendor settlement data, or private file keys.
8. Vendor cannot read unassigned material requests or other companies’ orders.
9. Designer cannot read unassigned projects or client financial records.
10. Site Engineer cannot read unassigned sites or financial records.
11. AI retrieval cannot include non-public or another-company records.
12. Signed/private file access denial across users, companies and roles.

