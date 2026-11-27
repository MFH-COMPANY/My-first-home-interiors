# Phase 1 Implementation Plan — Identity, Company Membership, Authorization and RBAC

Status: preparation only. No Phase 1 implementation is authorised or performed. Phase 0 remediation added fail-closed tenant context and limited assigned-workflow scope; schema ownership work remains a Phase 1/additive migration gate.

## Preconditions

Phase 1 cannot begin until [PHASE_1_READINESS_CHECKLIST.md](./PHASE_1_READINESS_CHECKLIST.md) is complete, the DBA evidence is reviewed, the missing migration source is obtained, and the critical findings in [PHASE_0_SECURITY_FINDINGS.md](./PHASE_0_SECURITY_FINDINGS.md) are addressed or explicitly accepted by the security owner.

## Design decisions requiring approval

### Tenant model

- `Company` is the internal tenant.
- `StaffMembership` links internal users to companies.
- `CustomerCompanyMembership` links clients to company projects without treating clients as staff.
- `VendorCompany` and `VendorMembership` represent external suppliers.
- A request carries an explicit company context selected from an active membership.
- Platform owner access is separate from ordinary company staff access.
- Every company-owned aggregate carries a tenant boundary, preferably enforced through service policies and composite relationships where practical.

### Role and permission model

Recommended capability roles:

```text
PLATFORM_OWNER
COMPANY_OWNER
MANAGER
DESIGNER
SITE_ENGINEER
FINANCE
VENDOR_MEMBER
CLIENT_MEMBER
```

Permissions should be action-oriented, for example:

```text
company.read
company.update
staff.read
staff.invite
staff.suspend
staff.role.assign
projects.read
projects.create
projects.update
projects.assign
projects.publish
design_studio.owner_access
design_studio.manager_access
procurement.request
procurement.approve
vendor.order.read
vendor.delivery.update
site.report.read
site.report.write
quotation.read
quotation.update
quotation.approve
finance.read
finance.settle
audit.read
```

The final role names and permissions require owner/security approval. The existing `User.role` field must not silently remain a second authorization authority.

## Backend module plan

```text
IdentityModule
  AuthController compatibility adapter
  SessionService
  PasswordService
  TenantContextResolver

TenantModule
  CompanyService
  MembershipService
  RoleService
  PermissionService
  PolicyEvaluator

AuditModule
  AuditEventService
  Sensitive-change event definitions

FileModule
  ResourceAccessPolicy
  SignedUrlService
```

Existing controllers should call application services/policies instead of directly composing tenant-sensitive Prisma filters. Response DTOs should be explicit allowlists.

## Proposed API contract

### Identity and context

```text
GET  /api/auth/me
GET  /api/companies
POST /api/companies/:companyId/select
GET  /api/companies/:companyId/capabilities
```

The selected company must be validated against an active membership. The API must not silently select the first membership.

### Memberships and roles

```text
GET   /api/company
PATCH /api/company
GET   /api/company/staff
PATCH /api/company/staff/:membershipId/status
PATCH /api/company/staff/:membershipId/roles
GET   /api/company/roles
GET   /api/company/permissions
POST  /api/company/invitations
GET   /api/company/invitations
POST  /api/company/invitations/:id/revoke
POST  /api/invitations/accept
```

Existing endpoint compatibility must be preserved only where the new policy evaluator can prove equivalent or stricter access.

## Migration design, preparation only

### Required additive ownership design (not applied)

Add nullable `companyId` foreign keys plus indexes to `Enquiry`, `ConsultationBooking`, `CatalogueProduct` (and category/media ownership as appropriate), and `KnowledgeDocument`. Add explicit visibility/publication semantics for knowledge and catalogue records. Additive deployment order: columns/indexes, application dual-read/dual-write compatibility, approved ownership backfill for records with authoritative attribution, non-null/foreign-key tightening only after orphan review. Rollback is forward-compatible application rollback plus database restore boundary; no destructive down migration is promised. This design requires DBA evidence and product/security approval before generation.

No migration should be generated until DBA evidence is approved. The eventual migration design should be additive and data-preserving:

1. Reconcile live migration history and checksums.
2. Preserve existing `User`, `Session`, `Admin`, customer and portfolio records.
3. Add or reconcile company/membership/role/permission tables only after checking live objects.
4. Add nullable ownership columns first where existing records require a transition period.
5. Add indexes and foreign keys after orphan/null analysis.
6. Use an approved backfill plan only after explicit authorization; no backfill is part of this plan execution.
7. Add constraints in a way that does not silently delete or reassign records.
8. Generate a rollback/runbook that describes forward remediation and backup restore boundaries; do not promise destructive down migrations for production data.

## Security implementation sequence

1. Build a tenant-context resolver with denial-by-default behavior.
2. Replace legacy route-only role checks with policy checks, retaining a temporary compatibility adapter if required.
3. Add company filters to all admin workflows, bookings, catalogue, knowledge, media and project operations.
4. Add selected-design/upload ownership validation for public booking submissions.
5. Add cross-company negative tests.
6. Add explicit role-specific response DTOs.
7. Add audit events for membership, role, permission, tenant-context and sensitive access changes.
8. Add rate limits and operational logging for identity/invitation endpoints.

## Test plan

### Unit tests

- Tenant context resolves only active memberships.
- Inactive/suspended membership is denied.
- User cannot select another company.
- Company owner can delegate allowed roles.
- Manager cannot assign platform-owner/company-owner privileges.
- User cannot self-promote, self-suspend or remove their final owner access.
- Vendor role cannot satisfy internal staff permissions.
- Designer access requires assignment.
- Site Engineer access requires site assignment.

### Integration tests with disposable PostgreSQL

- Cross-company reads and writes for every protected aggregate.
- Legacy `User.role` and membership permission mismatch behavior.
- Invitation acceptance and role assignment transactionality.
- Migration replay and checksum validation using a disposable database only.
- No password/token/private-key fields in API responses.

### End-to-end tests

- Owner creates company and invites Manager/Designer/Site Engineer.
- Manager sees only assigned company data.
- Designer sees only assigned projects.
- Site Engineer sees only assigned sites.
- Vendor sees only released procurement orders assigned to its vendor company.
- Client sees only published/approved project data.
- Audit events are created for role and access-sensitive changes.

## Observability and operations

- Log authorization denial reason without sensitive payloads.
- Add request correlation IDs.
- Monitor repeated denied cross-tenant access attempts.
- Alert on invitation abuse and authentication failures.
- Record migration version and application build version at deployment.
- Require backup/restore verification before production migration.

## Exit criteria

Phase 1 can be considered complete only when:

```text
[ ] DBA evidence and migration reconciliation are approved.
[ ] Tenant model and platform-owner scope are approved.
[ ] One backend policy authority is in use.
[ ] Company-scoped queries are covered by negative tests.
[ ] Existing customer/admin flows remain functional.
[ ] Integration and E2E tests pass against an approved disposable database.
[ ] Audit events and response DTOs are verified.
[ ] Migration/rollback runbook is approved.
[ ] Security owner signs off.
```

