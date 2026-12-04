# Isolated six-role demo login

This is for local development and authorised demonstrations only. Never use these credentials in production or publish them on the public website.

## Safe setup and seed

The demo seed is explicitly gated. It refuses `NODE_ENV=production`, unrecognised database URLs, and the protected local main database on port `5433`. The supported target is the disposable tenant-test database on port `55432`.

From the repository root:

```powershell
docker compose -f docker-compose.tenant-test.yml up -d --wait
Set-Location backend
$env:NODE_ENV = 'development'
$env:MFH_DEMO_ENV = 'isolated'
$env:MFH_DEMO_PASSWORD = 'Mfh0099#'
$env:DATABASE_URL = 'postgresql://tenant_test:tenant_test_password@localhost:55432/my_first_home_interiors_tenant_test?schema=public'
npx prisma migrate deploy
npm run prisma:seed:demo
```

The seed is idempotent, uses bcrypt, never logs or stores the plaintext password, and never overwrites an existing password. Existing users with an unexpected role or demo-company assignment cause the seed to fail.

## Accounts and dashboards

All accounts use `Mfh0099#`:

| Email | Role | Login route |
|---|---|---|
| `admin@gmail.com` | Owner/Admin | `/admin` |
| `manager@gmail.com` | Manager | `/admin` |
| `vendor@gmail.com` | External Vendor | `/admin` |
| `siteengineer@gmail.com` | Site Engineer | `/admin` |
| `designer@gmail.com` | Designer | `/admin` |
| `client@gmail.com` | Customer/Client | `/login`, then `/dashboard` |

The backend resolves the role and company membership from the authenticated database session. Frontend fields cannot select or impersonate a role. Start the API with `npm run start:dev` in `backend` and the Vite frontend with `npm run dev` at the repository root.

The isolated dataset includes a demo company/customer/vendor, assigned delivery project, milestones, tasks, catalogue product, material request, draft purchase order, design brief/revision, deterministic quotation, published customer update, and consultation. The current schema has no notification entity, so notifications are not fabricated.

To reset only this disposable environment, stop/remove the tenant-test container, start it again with the compose command above, run `npx prisma migrate deploy`, and rerun `npm run prisma:seed:demo`. Do not run `prisma migrate reset` against the protected main database. The optional port-5433 acknowledgement is intentionally not documented here.
