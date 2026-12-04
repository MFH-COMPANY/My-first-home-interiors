# Implementation Decisions

Reviewed: 2026-12-04

1. Keep `Project` (public portfolio) separate from `DeliveryProject` (operational delivery). Existing Prisma models and quotation acceptance flow follow this decision.
2. Treat company membership and permission sets as authoritative backend authorization. The legacy `User.role` must not grant access by itself; existing tests enforce this boundary.
3. Keep client-visible data publication-scoped and keep wages/worker finance outside client, vendor and designer contexts.
4. Keep money in integer cents/paise. The quotation service uses deterministic integer arithmetic and existing tests cover wastage, tax and margin.
5. Treat AI output as advisory and catalogue-grounded. AI cannot authoritatively create SKUs, prices, availability or final quotation totals.
6. Keep payment processing sandbox-only until the owner authorises production credentials and activation.
7. Do not repair migration history or reconcile the main database from the application workspace. Phase 0 requires independent DBA evidence and approval.
