# Phase 0 Tenant Schema Design

Status: design only. No Prisma schema, database, migration history, or data was changed.

## Canonical rules

`Company` is the tenant boundary. A protected company record is accessible only after: active membership in the requested company, permission evaluation, record ownership/assignment, and workflow-state validation. A missing or ambiguous company context is denied. `NULL companyId` is never public by convention.

Global content uses an explicit scope value (`GLOBAL_PUBLIC`), not a nullable company field. Transitional records use `UNCLASSIFIED` and are denied to tenant workflows until reviewed.

## Ownership matrix

| Model | Classification | Proposed ownership rule | Required integrity/indexes |
|---|---|---|---|
| `Company` | Tenant root | One company owns the record. | Existing primary key. |
| `StaffMembership`, roles, invitations | Company-owned identity | `companyId` is required and membership must be active for access. | Existing company/user and company/status indexes; validate role/company compatibility. |
| `Project` | Company-owned; published portfolio projection | `companyId` required for internal records. Public projection requires explicit `GLOBAL_PUBLIC`/published policy. | Make ownership non-null only after orphan review; index `(companyId,status)` and `(companyId,assignedDesignerUserId)`. |
| `ProjectMedia`, project services | Inherited company-owned | Access through an owned project; never authorize by media ID alone. | Project foreign key and project lookup. |
| `Enquiry` | Company-owned | Add `companyId`; public creation resolves a server-selected intake company, never a client-supplied company. | `(companyId,status,createdAt)`, `(companyId,assignedAdminId)`. |
| `ConsultationBooking` | Company-owned, optionally customer-owned | Add `companyId`; `userId` identifies customer, but does not replace company ownership. Validate project/design/upload company compatibility. | `(companyId,preferredAt,status)`, `(companyId,assignedAdminId)`. |
| `CatalogueCategory`, `CatalogueProduct`, media | Company-owned or explicit global catalogue | Add `ownershipScope`; company products require `companyId`; global products require `GLOBAL_PUBLIC`. Category/product scopes must match. | Unique `(companyId,sku)` for company products; retain a separate global SKU rule if required. |
| `KnowledgeDocument` | Internal company-owned or explicit global public | Add `ownershipScope` and `companyId` for private/internal documents. Only `GLOBAL_PUBLIC + PUBLISHED` enters public AI retrieval. | `(companyId,status)`, `(ownershipScope,status)`. |
| `KnowledgeChunk` | Inherited document-owned | No separate company key required; every query joins an authorized document before ranking. | Existing document index; restrict raw retrieval joins by document scope. |
| `RoomUpload` | Customer-owned, optionally company-linked | Preserve global `User`; add explicit `companyId` only when created in a company workflow. Customer access requires `userId`; staff access requires company plus permission. | `(userId,createdAt)`, `(companyId,userId)`. |
| `RoomAnalysis`, `DesignGeneration`, `GeneratedDesign` | Inherited customer/design owned | Authorize through `RoomUpload.userId` and company linkage; no standalone public access. | Existing parent foreign keys; add composite ownership checks in services. |
| `SavedDesign`, `DesignModification` | Customer-owned | `userId` must equal authenticated customer and design must resolve through that customer’s upload. | Existing user/design uniqueness; index `(userId,createdAt)`. |
| `ChatSession`, `ChatMessage` | Customer-owned or company conversation | Customer sessions require `userId`; staff/company sessions require explicit `companyId`. Messages inherit session scope. | `(userId,createdAt)` and `(companyId,createdAt)` as applicable. |
| `AuditLog` | Internal system data | Scope by actor/company metadata without exposing secrets. | Add `companyId` for tenant audit events and redact metadata. |
| `Service`, published portfolio projections | Global public content unless assigned to a company | Explicitly classify as `GLOBAL_PUBLIC` or add company ownership before tenant administration. | Do not infer public access from null ownership. |

## Endpoint authorization matrix

| Endpoint family | Auth/context | Ownership and response rule |
|---|---|---|
| Public portfolio/catalogue | None for global-public records | Query only explicit `GLOBAL_PUBLIC + PUBLISHED`; never return private supplier/internal fields. |
| Public enquiries/bookings | Public creation allowed | Server chooses intake company; referenced project must be public; private design/upload IDs require authenticated customer ownership. |
| Admin overview/workflows/bookings | Auth + explicit company context for multi-company users + permission | Every query includes company scope; unassigned/unclassified records are denied until attributed. Explicit response projections omit internal financial fields. |
| Admin catalogue/knowledge/media | Auth + company context + permission | Product/document/media ownership must match company; global records are separate and not mutable through tenant routes. |
| Customer dashboard/chat/designs/uploads | Authenticated user | Every ID resolves through `userId`; no customer can use another customer’s design, upload, session, or messages. |
| Designer/project routes | Auth + company permission | Company match plus assigned designer unless elevated permission. |
| Vendor/site engineer/client future routes | Auth + explicit external membership/assignment | Only assigned procurement/site/client-visible projections; wages and internal notes excluded. |
| AI retrieval | Backend only | Apply scope, publication, company, customer, and assignment predicates before vector ranking/context construction. |

## Migration gate

The missing `20261125182742_add_design_studio_sessions_and_revisions` source and live status are unresolved. No tenant migration may be placed after the unresolved migration. The accompanying SQL is therefore a proposal only and must be reconciled, reviewed, and converted into an approved migration after DBA evidence arrives.
