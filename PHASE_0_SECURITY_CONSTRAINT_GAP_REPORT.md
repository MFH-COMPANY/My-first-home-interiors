# Phase 0 security and constraint gap report

Status: **PHASE 0 BLOCKED — LIVE DBA EVIDENCE NOT SUPPLIED**

## Evidence boundary

The requested DBA export directory is absent. The gaps below are confirmed from the local Prisma schema/migrations or the disposable database, or are explicitly marked as requiring independent production evidence. The local Docker database was inspected read-only; no external production data was queried.

## Ownership and same-company gaps

| Relationship | Local evidence | Security risk | Classification | Safe direction |
|---|---|---|---|---|
| `ProjectAssignment.projectId` + `membershipId` | Separate FKs; no composite company coupling | Staff membership can be paired with a project from another company if an application path regresses | NEEDS DEVELOPMENT FIX / DBA DECISION | Add a company-aware invariant after orphan analysis and policy approval |
| `DeliveryProjectAssignment.projectId` + `membershipId` | Separate FKs; no composite company coupling | Cross-company delivery assignment | NEEDS DEVELOPMENT FIX / DBA DECISION | Enforce same-company relationship at database or transaction boundary |
| `UserRoleAssignment.membershipId` + `roleId` | Separate membership and role FKs; Role may be global or company-scoped | Role from another company may be assigned | NEEDS DBA DECISION | Define global-role policy and enforce company compatibility |
| `VendorCategory.vendorId` + `categoryId` | Vendor/category FKs; no company key on join | Vendor/category company mismatch | NEEDS DEVELOPMENT FIX | Add or validate company invariant after category policy is decided |
| `ProjectCatalogueSelection.projectId` + `productId` | Project/product FKs; no companyId on selection | Product from another company can be selected | NEEDS DEVELOPMENT FIX | Enforce project/product company or approved global visibility compatibility |
| `DeliveryProject.customerId` | User FK; company membership is application-checked, not FK-enforced | Customer from another company can be attached through another write path | NEEDS DEVELOPMENT FIX | Add company-aware invariant after data audit |
| Quotation customer/creator/approver fields | User references; same-company relationship not encoded | Cross-company quotation access or approval | NEEDS DEVELOPMENT FIX | Enforce membership and actor company at every write path; consider composite keys |
| Design Studio user/session/design/upload/analysis graph | Mostly user/transitive ownership; no complete company/project scope | Tenant isolation depends on traversal predicates | NEEDS DBA DECISION / DEVELOPMENT FIX | Choose ownership model, add fields additively, validate before tightening |
| Knowledge documents/chunks | Publication status but no company ownership | Company-specific knowledge could be globally visible | NEEDS DBA DECISION | Decide global/company visibility and enforce it |
| Enquiries/bookings/audit/media | Not uniformly company-owned | Cross-company reads or incomplete attribution | NEEDS DEVELOPMENT FIX | Define ownership source and consistently scope API/database access |

## Constraint and deletion risks

- Cascading deletes on memberships, companies, sessions, design data and project children require impact review before any ownership tightening.
- `Project.companyId`, catalogue ownership fields and Role company scope are nullable; global-row semantics must be explicit rather than inferred.
- Existing unique constraints may not encode company scope. Conversely, proposed removal of global uniqueness can create duplicates.
- Foreign-key presence does not prove same-company correctness; the current schema generally lacks composite FKs carrying both entity ID and company ID.
- `0013` adds customer/brief/quotation relationships and delivery acceptance links but does not by itself prove same-company customer, product or actor consistency.

## Data-loss and duplicate-data checks required

These checks require approved read-only aggregate queries against live application tables; none can be performed from absent evidence:

- orphaned ownership and actor references;
- cross-company assignment pairs;
- roles assigned across companies;
- vendor/category and project/product cross-company pairs;
- duplicate category names/slugs under any proposed uniqueness policy;
- duplicate quotation/delivery-project relationships;
- Design Studio rows without authoritative ownership;
- non-null columns that would be affected by a future tightening.

No data-cleanup or backfill is approved by this report.

## Required security decisions

1. Define whether global catalogue/projects/knowledge are permitted.
2. Define the company owner of Design Studio sessions and derived designs.
3. Define whether customer membership is mandatory for every company delivery/quotation relation.
4. Define whether roles may be global and how global roles interact with company membership.
5. Select database-enforced composite constraints, transaction invariants, or both.

**PHASE 0 BLOCKED — LIVE DBA EVIDENCE NOT SUPPLIED**

## Local verification update (2026-12-04)

Tenant isolation, cross-company IDOR denial, negative mapping checks, foreign-key-backed disposable replay, and backfill dry-run checks passed. The documented missing same-company database invariants remain approval-gated; no security constraint or ownership backfill was applied to main.

