# Phase 0 Migration Reconciliation Report

Decision: **ORIGINAL MIGRATION NOT RECOVERED – DBA EVIDENCE REQUIRED**

This report uses only local Git/filesystem evidence. Database record and checksum values remain **PENDING**.

## Migration comparison

| Migration | Local source | Git source | Local SHA-256 | Database record/checksum | Verification | Risk / next action |
|---|---|---|---|---|---|---|
| `0001_init` | Available | Earliest observed `95b32544` | `695ABEC1390B0DBDCA67697B27F3903B37507F496854A3191049C58731DA939E` | PENDING | Local source verified; live state unverified | Compare live row/checksum. |
| `0002_add_testimonials` | Available | Earliest observed `830e9065` | `4614FD09444F82B48D62D946A7D9534413EF2DA07C47EF7930B6666FD4E2D6D1` | PENDING | Local source verified; live state unverified | Compare live row/checksum. |
| `0003_ai_knowledge_pgvector` | Available | Earliest observed `ec7a4355` | `169194D34125052351DB6BFED8A693D932671E1BD58FA837F17CF10A7EE38A9F` | PENDING | Local source verified; live state unverified | Compare live row/checksum and pgvector objects. |
| `0004_customer_dashboard` | Available | Earliest observed `d9bee5a9` | `EDE72BFFB5F87B27CB610217C3FA40A2C6C1BEA39CE28671FC280CBE1C09151F` | PENDING | Local source verified; live state unverified | Compare live row/checksum. |
| `0005_milestone_1_company_rbac` | Available | Earliest observed `41de0b08` | `972E4F72DC1AC748B04DCEE4BD2D0C0C1EABDF7FEC712C94E625DEC227CAF175` | PENDING | Local source verified; live state unverified | Treat as unverified until DBA comparison. |
| `20261125182742_add_design_studio_sessions_and_revisions` | **Unavailable** | **Not recovered** | Not available | **PENDING** | **Original source not recovered** | Critical blocker; obtain authoritative source and live row. |

## Review of the proposed tenant migration

The current [PHASE_0_ADDITIVE_MIGRATION_PROPOSAL.sql](./PHASE_0_ADDITIVE_MIGRATION_PROPOSAL.sql) is correctly documentation-only and avoids automatic historical assignment. Before approval it requires:

1. Foreign keys and indexes for every proposed company-owned model, not only enquiries and bookings.
2. Explicit scope/check constraints for `GLOBAL_PUBLIC`, `COMPANY`, and `UNCLASSIFIED`; nullable company fields cannot imply public access.
3. A defined global catalogue/category policy before changing SKU uniqueness.
4. Same-company integrity for booking → project/design/upload, product → category, and AI descendants; ordinary foreign keys alone do not enforce this.
5. An approved customer-company membership mapping before assigning company ownership to customer uploads, designs, or chats.
6. Staged constraint tightening: deny `UNCLASSIFIED` in application reads, resolve conflicts, then require ownership.
7. Reconciliation of the missing Design Studio migration before selecting tenant migration order.

The [PHASE_0_DATA_BACKFILL_PLAN.md](./PHASE_0_DATA_BACKFILL_PLAN.md) correctly requires explicit mappings and conflict reports. It must also include verified mappings for any Design Studio tables discovered by DBA catalog evidence.

## Restrictions observed

No PostgreSQL connection, SQL execution, Prisma migration, `db push`, backfill, migration resolution, branch switch, commit, push, application-source edit, or migration-file edit was performed.
