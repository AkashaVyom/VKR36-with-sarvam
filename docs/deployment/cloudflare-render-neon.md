# Launch VKR36: Cloudflare + Render + Neon

| Part | Runs on |
|---|---|
| Website (`frontend/`) | Cloudflare Workers, published by GitHub Actions |
| Backend (`backend/`) | Render, Singapore, set up from `render.yaml` |
| Databases | Neon PostgreSQL, Singapore |

People only visit the website address. It passes `/api/v1/...` to the backend.
Enter keys and passwords only in the dashboards named below. Never put them in code, chat or email.

## Free now, paid later

`render.yaml` uses Render's **free** plan. Cloudflare and Neon also start on their free plans.
Choose the free option whenever a site asks, and do not add a paid plan or trial.

- After 15 quiet minutes the backend sleeps, and the next visit takes about a minute. Before a demo, open
  `https://YOUR-SERVICE.onrender.com/api/v1/health/live` and wait for `alive`.
- Cloudflare may show an error on some pages, because its free plan gives each page little processing time.
- Use test data only.

When the first real shop is ready: copy `render.paid.yaml` over `render.yaml`, push, and turn on Workers Paid
in Cloudflare. The databases and `TENANT_SECRETS_KEY` stay the same, so nothing has to be entered again.

## 1. GitHub

Create a **private** repository and push this project to the `main` branch. The tests run by themselves.
The website is not published until step 4 is finished.

## 2. Neon

1. Create a project in the Singapore region and a database named `vkr36_master`.
2. Copy the **direct** connection details, with "connection pooling" switched off.
3. Write the two addresses in this form:

```text
MASTER_DATABASE_URL        postgresql+asyncpg://USER:PASSWORD@HOST/vkr36_master?ssl=require
PROVISIONING_DATABASE_URL  postgresql+asyncpg://USER:PASSWORD@HOST/neondb?ssl=require
```

`neondb` is Neon's usual first database. Use whichever database exists besides `vkr36_master`.
Do not copy `sslmode=require` or `channel_binding=require` from Neon; use `ssl=require` as shown.

## 3. Render

1. New > Blueprint, and choose the GitHub repository. Render reads `render.yaml`.
2. Enter these values:

| Name | Value |
|---|---|
| `MASTER_DATABASE_URL` | from step 2 |
| `PROVISIONING_DATABASE_URL` | from step 2 |
| `TENANT_DATABASE_HOST` | only the HOST part from step 2 |
| `FRONTEND_URL` | your website address, for example `https://vkr36.YOUR-NAME.workers.dev` |
| `CORS_ALLOWED_ORIGINS` | the same address as a list: `["https://vkr36.YOUR-NAME.workers.dev"]` |
| `SARVAM_API_KEY` | from the Sarvam dashboard, or leave empty to keep voice off |
| `GEMINI_API_KEY` | from Google AI Studio, or leave empty to keep it off |

3. After the first deploy, open Environment and copy `TENANT_SECRETS_KEY` into your team's password manager.
   **If this key is lost, no business can be opened.**
4. Check that `https://YOUR-SERVICE.onrender.com/api/v1/health/ready` says `ready`.
5. Make the first account from your laptop, because the free plan has no Render Shell. In PowerShell, inside
   `backend`, after installing it as described in `docs/development/phase-05-mini-erp.md`:

```powershell
$env:MASTER_DATABASE_URL = Read-Host "Paste MASTER_DATABASE_URL"
.\.venv\Scripts\python.exe -m scripts.bootstrap_admin --email you@example.com --name "Your Name"
Remove-Item Env:MASTER_DATABASE_URL
```

## 4. Cloudflare

1. In Cloudflare, note your Account ID and `workers.dev` name, and create an API token from the
   "Edit Cloudflare Workers" template.
2. In GitHub: Settings > Secrets and variables > Actions.
   - Secrets: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
   - Variable: `BACKEND_URL` = `https://YOUR-SERVICE.onrender.com`
3. In the Actions tab, run the last `main` workflow again. It tests, builds and publishes the website.

If the final website address differs from what you entered in Render, correct both values there. A wrong
address causes "Untrusted request origin" when people sign in.

To use your own domain, add it to the `vkr36` Worker under Settings > Domains & Routes, then update
`FRONTEND_URL` and `CORS_ALLOWED_ORIGINS` in Render.

## 5. Check before inviting anyone

- Sign in, create a test business, and record one purchase and one sale.
- Restart the service in Render, then open the same business again.
- Connect a real Android phone and a real iPhone, and scan a real product.
- Take a Neon backup or restore point, and practise restoring it.

## Limits to know

- **Cloudflare Free allows 10 ms of processor time and 100,000 requests a day.** Next.js pages can exceed the
  processor limit and show an error, so use Workers Paid for real businesses.
- A laptop with a phone connected asks for new scans every second while scanning, and every 5 seconds after
  a quiet minute.
- `EMAIL_ENABLED` is off. Until Resend and a sender domain are set up, new users cannot verify an email
  address or receive an invitation.
- `MAX_PROVISIONED_TENANTS` is 10. Raise it in Render when you need more businesses.
- When a later version changes business tables, upgrade each business with
  `POST /api/v1/platform/migrations/{tenant_id}/upgrade`.

## Changing TENANT_SECRETS_KEY

Set it to `NEW-KEY,OLD-KEY` (32+ characters each). Existing passwords still open with the old key, so keep both.

## Try the Cloudflare version locally

On Linux, macOS or WSL, with the backend running on port 8000:

```bash
cd frontend
npm run cf:build
npm run cf:preview -- --port 3000
```
