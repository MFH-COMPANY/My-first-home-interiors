# Security Test Report

## Automated evidence

The backend test run completed with 22 passing suites and 88 passing tests. New coverage includes internal-only AI Design Studio access for Owner/Admin, explicit Manager permission, denial for Customer/Vendor/Site Engineer/Designer, cross-company escalation denial, and fail-closed behavior without staff membership. Existing coverage includes Designer mutation isolation, explicit client-publication permission, same-company active task-assignee validation, public enquiry submission, cross-company project access, unassigned staff denial, customer ownership, vendor isolation, invitation replay/expiry, role permission checks, private upload access, payment signature verification and webhook idempotency.

## Open security work

- Add disposable PostgreSQL IDOR and tenant-integrity tests.
- Test suspended membership and session revocation through the HTTP stack.
- Add file size, malware/content policy and signed URL expiry coverage.
- Review audit log pagination, redaction, retention and tamper evidence.
- Add rate-limit, secret rotation, MFA decision and production configuration evidence.
- Add HTTP integration coverage for the full internal chat route surface and public assistant submission with a disposable PostgreSQL fixture.

No production security approval is claimed.
