# Phase 05: Mini ERP and phone scanner

## What works

- Products with SKU, local names, price, unit, barcode, batch and expiry settings
- Import of a first stock list from Excel or CSV, checked before anything is saved
- Suppliers and purchases (stock goes up), customers and sales (stock goes down)
- Sales use the earliest expiry first. Expired stock and overselling are refused
- Stock corrections, full stock history, low-stock and expiry alerts, dashboard totals
- Reversing a whole purchase or sale. The original record is kept
- QR labels for a product or a batch
- A phone linked by QR code as a scan-only device

## Not built yet

GST calculation and tax invoices, payments and ledgers, part returns, separate warehouses
and real phone calls. The Credit Ledger and Analytics screens are still previews.

## Run it on Windows

Needs Python 3.12+, Node.js 20+ and PostgreSQL 16. Set up `backend/.env` first, as described in
`local-backend-setup.md`. `AUTH_JWT_SECRET` must be a private random value.

Terminal 1:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
.\.venv\Scripts\python.exe -m alembic -c alembic-master.ini upgrade head
.\.venv\Scripts\python.exe -m scripts.seed_master
.\.venv\Scripts\python.exe -m scripts.bootstrap_admin --email you@example.com --name "Your Name"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Terminal 2. Create `frontend/.env.local` containing these two lines:

```text
NEXT_PUBLIC_API_BASE_URL=/api/v1
NEXT_PUBLIC_ENABLE_DEMO_DATA=false
```

```powershell
cd frontend
npm ci
npm run build
npm run start
```

Open http://localhost:3000, sign in with the account made above and create a business.
With `NEXT_PUBLIC_ENABLE_DEMO_DATA=true` the old sample screens appear instead of real data.
Build again after changing either line.

## Connect a phone

Phone browsers allow the camera only on an `https://` address, and a phone cannot open `localhost`.

1. For testing, open a temporary secure tunnel to port 3000. With Cloudflare's free `cloudflared` tool:
   `cloudflared tunnel --url http://localhost:3000`. Anyone with that address can reach your sign-in page,
   so stop the tunnel when you finish.
2. On the laptop open Purchases > New purchase > Connect phone.
3. Enter the `https://` address, scan the QR code with the phone and tap Start scanning.

Once VKR36 is online with HTTPS, the address fills in by itself.

## Businesses created before this version

Their databases need the new tables. As Super Admin, call
`POST /api/v1/platform/migrations/{tenant_id}/upgrade`, or run:

```powershell
.\.venv\Scripts\python.exe -m alembic -c alembic-tenant.ini -x dsn=<tenant database address> upgrade head
```

## Tenant database passwords

Earlier versions kept each new business's database password in memory only, so the business could not be
opened after a restart. Passwords are now also kept in `backend/.tenant_secrets.json`.

- It is git-ignored. Never share it, and back it up privately: without it, businesses cannot be opened.
- With Docker, set `TENANT_SECRETS_KEY` too, because files inside a container are lost when it is rebuilt.
- In production, set `TENANT_SECRETS_KEY`. Passwords are then stored encrypted in the master database
  instead of this file. See `docs/deployment/cloudflare-render-neon.md`.
- For a business created earlier whose password was lost, set a new one with PostgreSQL `ALTER ROLE` and
  add it to this file under that business's `credential_ref`.

## Phone link security

- The QR link is signed, works for one phone, and must be used within 5 minutes. A link lasts 8 hours at most.
- The phone has no VKR36 sign-in. It can send codes and see the scanned product's name and batch only.
- Disconnecting, or signing out on the laptop, stops the phone.

## Rules used for figures

- Line total = quantity x price, rounded half up to 2 decimals. Document total = sum of line totals.
- Batch cost = weighted average of what was in stock and what was received.
- Dashboard sales = saved sales for the period, before GST, without reversed sales.
- "Can sell" leaves out expired batches.

## Tests

Set `TEST_MASTER_DATABASE_URL` and `PROVISIONING_DATABASE_URL`, then run `pytest`. The new tests are in
`tests/security/test_phase05_commerce_postgres.py`.
