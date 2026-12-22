# MEN'S CHOICE — Free Production Deployment Guide (Render + Neon PostgreSQL)

This guide covers deploying **MEN'S CHOICE** on 100% free hosting tiers using:
- **Database:** Neon Free PostgreSQL
- **Backend:** Render Free Web Service (Django + DRF + Gunicorn + WhiteNoise)
- **Frontend:** Render Free Static Site (React + Vite)

> **Security & Payment Guardrail:** Keep `RAZORPAY_TEST_MODE_ONLY=True` and use `rzp_test_...` credentials until you explicitly complete live KYC/business onboarding and approve switching to live mode.

---

## Architecture Overview

1. **Frontend (`https://<frontend-name>.onrender.com`)** is served as static assets from Render Static Site CDN. All browser API requests target `VITE_API_BASE_URL` (`https://<backend-name>.onrender.com/api`).
2. **Backend (`https://<backend-name>.onrender.com`)** runs Django REST Framework under Gunicorn (`config.wsgi:application`) with WhiteNoise serving Django admin/DRF static assets.
3. **Database (`Neon PostgreSQL`)** connects via `DATABASE_URL` with TLS (`sslmode=require`) parsed by `dj-database-url`.
4. **Cookies & Auth:** Because frontend and backend live on separate `.onrender.com` origins, Django automatically enables `SESSION_COOKIE_SECURE=True`, `CSRF_COOKIE_SECURE=True`, `SameSite=None`, `CORS_ALLOW_CREDENTIALS=True`, and CSRF token delivery via `/api/auth/csrf/` when `RENDER=True`.

---

## Step 1: Create Neon Free PostgreSQL Database

1. Sign in to [Neon Console](https://console.neon.tech/) and create a **Free** project (e.g., `mens-choice-db`, PostgreSQL 16/17, region close to Render region such as Singapore or US East).
2. Open the **Connection Details** panel and select **Pooled connection** (or direct connection string for migrations).
3. Copy the PostgreSQL connection string (`DATABASE_URL`). It looks like:
   ```text
   postgresql://<user>:<password>@<ep-host>.aws.neon.tech/neondb?sslmode=require
   ```
4. Keep this string private — paste it only into your Render Dashboard environment variables (never commit it to Git).

---

## Step 2: Deploy Backend on Render (Web Service — Free Tier)

1. Sign in to [Render Dashboard](https://dashboard.render.com/) -> **New +** -> **Web Service**.
2. Connect your GitHub repository: `prabhakarsingh2007/Men-s-Choice` (`main` branch).
3. Configure the service settings:
   - **Name:** `menschoice-api` (or your preferred name)
   - **Region:** Closest to your Neon database region
   - **Root Directory:** `backend`
   - **Runtime:** `Python 3`
   - **Build Command:** `./build.sh`
   - **Start Command:** `gunicorn config.wsgi:application -c gunicorn.conf.py`
   - **Instance Type:** `Free`
   - **Health Check Path:** `/health/`
4. Add **Environment Variables** in Render -> **Environment**:

   | Key | Value / Example | Notes |
   | --- | --- | --- |
   | `DEBUG` | `False` | Mandatory in production |
   | `RENDER` | `True` | Enables proxy SSL, HSTS & `SameSite=None; Secure` cookies |
   | `SECRET_KEY` | `<generate-50-char-random-secret>` | Must NOT start with `django-insecure-` |
   | `DATABASE_URL` | `postgresql://...?sslmode=require` | From Neon Console |
   | `ALLOWED_HOSTS` | `.onrender.com` | Also auto-includes `RENDER_EXTERNAL_HOSTNAME` |
   | `CORS_ALLOWED_ORIGINS` | `https://menschoice.onrender.com` | Exact frontend Render Static Site URL (no trailing slash) |
   | `CSRF_TRUSTED_ORIGINS` | `https://menschoice.onrender.com,https://menschoice-api.onrender.com` | Both frontend and backend HTTPS origins |
   | `RAZORPAY_MOCK_MODE` | `False` | Enables Razorpay Test Mode checkout |
   | `RAZORPAY_TEST_MODE_ONLY` | `True` | Safety lock rejecting live `rzp_live_` keys |
   | `RAZORPAY_KEY_ID` | `rzp_test_...` | Your Razorpay Test Key ID |
   | `RAZORPAY_KEY_SECRET` | `<razorpay-test-secret>` | Your Razorpay Test Key Secret |
   | `RAZORPAY_WEBHOOK_SECRET` | `<razorpay-webhook-secret>` | Razorpay webhook secret |
   | `SHIPROCKET_ENABLED` | `False` | Keep `False` unless connecting live Shiprocket |
   | `SHIPROCKET_WEBHOOK_TOKEN` | `<random-token>` | Optional webhook shared secret |

5. Click **Create Web Service**. Render will run `./build.sh` (installs dependencies, collects static files, runs Django migrations on Neon) and start Gunicorn.
6. Confirm health check passes by opening `https://<your-backend>.onrender.com/health/`.

> Note: On Render's Free Web Service plan, `./build.sh` runs `python manage.py collectstatic --no-input` and `python manage.py migrate --noinput` cleanly during every deploy (no paid Render Shell required).

---

## Step 3: Deploy Frontend on Render (Static Site — Free Tier)

1. In Render Dashboard -> **New +** -> **Static Site**.
2. Connect the same repository (`prabhakarsingh2007/Men-s-Choice`, `main` branch).
3. Configure the settings:
   - **Name:** `menschoice` (or your preferred name)
   - **Root Directory:** `frontend`
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `dist`
4. Add **Environment Variable**:
   - `VITE_API_BASE_URL` = `https://<your-backend>.onrender.com/api` (no trailing slash)
5. Configure **Redirects/Rewrites** (SPA Routing):
   - Add a rule in Render Static Site -> **Redirects/Rewrites** (also bundled in `frontend/public/_redirects`):
     - **Source:** `/*`
     - **Destination:** `/index.html`
     - **Action:** `Rewrite`
6. Click **Create Static Site**.

---

## Step 4: Finalize Cross-Origin Settings

Once Render assigns your exact Static Site URL (e.g. `https://menschoice-web.onrender.com`):
1. Open your Backend Web Service -> **Environment**.
2. Ensure `CORS_ALLOWED_ORIGINS` matches your exact frontend HTTPS URL (comma-separated if multiple, no trailing slash).
3. Ensure `CSRF_TRUSTED_ORIGINS` includes both your frontend HTTPS URL and backend HTTPS URL.
4. Trigger a manual redeploy (or save env changes) on the Backend Web Service so Django loads the updated origin list.

---

## Step 5: Optional — Migrate Existing Local SQLite Data to Neon PostgreSQL

> Perform this ONLY when you are ready to copy your local SQLite records (`Category`, `Product`, `ProductVariant`, `ProductImage`, `DeliveryRule`, `User`, `CustomerProfile`, `Order`, `Review`, etc.) into your fresh Neon PostgreSQL database.

1. First let Render (or local migration command) run `python manage.py migrate` on the empty Neon database so tables exist.
2. From `backend/`, export local SQLite records safely in UTF-8:
   ```powershell
   .\venv\Scripts\python.exe export_sqlite_data.py
   ```
   This writes `backend/sqlite_data_export.json` (already gitignored).
3. In a temporary PowerShell session (without editing `.env`), point `DATABASE_URL` to your Neon connection string and load the exported fixture:
   ```powershell
   $env:PYTHONUTF8 = "1"
   $env:DATABASE_URL = "postgresql://<user>:<password>@<ep-host>.aws.neon.tech/neondb?sslmode=require"
   $env:SECRET_KEY = "<your-secret-key>"
   .\venv\Scripts\python.exe manage.py migrate --noinput
   .\venv\Scripts\python.exe -X utf8 manage.py loaddata sqlite_data_export.json
   ```
4. Reset PostgreSQL sequences if needed (Django's `loaddata` automatically sets sequences on standard `BigAutoField` PKs, or run `sqlsequencereset` via `psql` if ever inserting manual rows).
5. Delete `backend/sqlite_data_export.json` when finished if you no longer need the local export copy.

---

## Step 6: Media & Static Asset Strategy on Free Hosting

- **Catalog Images (`/products/*.jpg`):** Stored in `frontend/public/products/` and automatically deployed on the Render Static Site CDN (`https://<frontend>.onrender.com/products/...`). These persist across every backend restart and deploy at zero cost.
- **Render Ephemeral Filesystem Notice:** Render's Free Web Service does not provide persistent local disk storage across container restarts/redeploys. Files uploaded dynamically to Django `MEDIA_ROOT` (`/media/...`) work during the active container lifecycle and are resolved against `VITE_API_BASE_URL`'s origin when `SERVE_MEDIA` / static proxy is active, but will reset when the free container restarts. For persistent admin uploads in future, connect an external S3-compatible bucket or Cloudinary storage.

---

## Step 7: Post-Deployment Verification Checklist

- [ ] Backend `/health/` returns HTTP `200 OK`
- [ ] Frontend opens cleanly at `https://<frontend>.onrender.com` and sub-routes like `/shop`, `/product/...`, `/cart`, `/checkout` refresh without `404`
- [ ] Categories and products load from `https://<backend>.onrender.com/api/products/` without CORS errors
- [ ] User login / registration succeeds (CSRF token & session cookie accepted)
- [ ] Adding items to cart, placing a COD or Razorpay **Test Mode** order, and downloading the invoice PDF work end-to-end
- [ ] First visit after 15 minutes of inactivity may take ~30–50 seconds due to Render Free tier cold start (normal behavior)
