# Return Rescue — The Second Life Line

An intelligent, circular return-management web application for e-commerce Buyers and Sellers. Built as a learning-focused full-stack MVP with a deterministic rule engine first, optional Gemini AI advisory suggestions, and honest seller analytics.

> **Transparency & Honesty Notice**
> - **Built with AI assistance:** This project was designed and implemented step-by-step with AI coding assistance as an educational full-stack build.
> - **Demo data:** Sample orders, delivery dates, and recovery value/cost numbers entered in demo mode are **clearly labeled `DEMO` or `ESTIMATE`**.
> - **No real-world impact claims:** Return Rescue makes **no claims of measured real-world waste, CO₂, or financial savings**. Environmental CO₂/landfill figures are intentionally omitted until backed by documented, category-specific emission factors.
> - **No real payments or refunds:** Refunds in the MVP are simulated/not applicable; no payment processor is connected.

---

## Features by Role

### Buyer
- Register / login with permanent `BUYER` role (`httpOnly` JWT cookie + CSRF protection)
- View **My Orders** with server-calculated `Asia/Kolkata` 7-day return windows
- Submit returns with conditional follow-up questions for all 7 reasons, **safety hazard checkboxes**, and up to **3 optional photos** (`images[]`, uploaded to Cloudinary through the backend)
- View **Suggested Fix** (accept or decline alternatives freely without losing return rights; optional AI summary clearly labeled `AI USED` or `RULE FALLBACK`)
- Track **Return Status & Timeline** with the `ProductPassport`, branching `RouteMap` SVG, cancel & re-open support (partial unique index on `orderItemId` with `isActive: true`; 7-day rules still apply)

### Seller
- Register / login with permanent `SELLER` role
- Create, edit, archive, and restore products (prices stored as integer paise, INR)
- Review return queue, exception reviews, safety-flagged returns, physical inspection, and approve/reject/override routes (**plain-English reason required** for every decision)
- Optional **AI Assessment** review panel (mark useful/dismissed; human inspection required)
- Manage all **6 Circular Recovery Routes** (`EXCHANGE`, `TROUBLESHOOTING`, `RESALE`, `REPAIR`, `DONATION`, `RECYCLING`) with `SUGGESTED`, `ACCEPTED`, `IN_PROGRESS`, `COMPLETED`, and `FAILED`
- View **Analytics & Reports** (Recharts + `RiverOfReturns` SVG) scoped strictly to the seller's own data, with verified prevented return logic, formulas disclosure, and honest empty/blank states

### Visual Identity — The Second Life Line
- Inspired by transit maps, luggage tags, and repair workshops (no gradients, neon, or glassmorphism)
- Palette: Ivory `#F7F3EA`, Charcoal `#2B2B28`, Forest `#1F4D3A`, Sage `#8FA98F`, plus 6 distinct route lines each paired with its own code (`L1–L6`), icon, and label
- Typography: **Fraunces** (headings), **Instrument Sans** (body), **IBM Plex Mono** (return IDs, line codes, stamps)
- Live specimen page: `/design`

---

## Tech Stack & Architecture

- **Client (`client/`):** React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), React Router v8, Axios, Lucide React, Recharts
- **Server (`server/`):** Node.js 20.19+ / 24, Express 5, Mongoose 9, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `express-rate-limit`, Helmet, CORS, Multer, Cloudinary, `@google/genai`
- **Database:** MongoDB Atlas (separate `return_rescue_test` DB for automated tests)
- **Pattern:** Modular monolith — `routes → middleware → controllers → services → models` (business logic strictly in `services/`)

See the planning docs:
- [docs/architecture.md](./docs/architecture.md)
- [docs/api-documentation.md](./docs/api-documentation.md)
- [docs/decision-rules.md](./docs/decision-rules.md)

---

## Local Setup (Windows 11 PowerShell)

```powershell
# 1. Go to project folder
cd D:\Return_Rescue

# 2. Copy env templates (never commit .env files)
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env

# 3. Install dependencies
npm --prefix server install
npm --prefix client install

# 4. Fill in server\.env (MONGODB_URI, JWT_SECRET, etc.)
# Generate JWT_SECRET without printing it:
$secret = -join ((1..32) | ForEach-Object { '{0:x2}' -f (Get-Random -Maximum 256) })
Add-Content -Path server\.env -Value "`nJWT_SECRET=$secret"
Remove-Variable secret

# 5. Run backend (PowerShell Window 1)
npm --prefix server run dev

# 6. Run frontend (PowerShell Window 2)
npm --prefix client run dev
```

Open `http://localhost:5173` (health check: `http://localhost:5000/api/v1/health`).

### Running Tests & Build

```powershell
# Unit + Supertest integration tests (uses a separate *_test database, mocked Cloudinary & Gemini)
npm --prefix server test

# Frontend production build (with route-level code splitting)
npm --prefix client run build
```

---

## Environment Variable Names Only

### Server (`server/.env` / Render)
- `NODE_ENV`
- `PORT`
- `CLIENT_URL`
- `MONGODB_URI`
- `MONGODB_TEST_URI` *(local/CI tests only — must point to a `*_test` DB, never `return_rescue`)*
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `COOKIE_SAMESITE` *(use `lax` with the Vercel same-origin proxy)*
- `COOKIE_SECURE` *(use `true` in production HTTPS)*
- `AUTH_RATE_LIMIT_MAX`
- `TRUST_PROXY_HOPS` *(use `0` locally, `1` on Render direct, `2` for Vercel rewrites → Render)*
- `DEFAULT_RETURN_WINDOW_DAYS`
- `ENABLE_DEMO_FEATURES` *(default `false`)*
- `MONGO_TRANSACTIONS_ENABLED` *(use `true` on MongoDB Atlas)*
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `GEMINI_API_KEY` *(optional — app falls back to rules cleanly if empty)*
- `GEMINI_MODEL` *(e.g. `gemini-2.5-flash`)*
- `GEMINI_TIMEOUT_MS`
- `GEMINI_MAX_RETRIES`

### Client (`client/.env` / Vercel)
- `VITE_API_BASE_URL` *(recommended: `/api/v1` so the same-origin proxy keeps `httpOnly` cookies first-party)*

---

## Step-by-Step Deployment Guide

### 1. GitHub
1. Confirm `.env` is **not** tracked (`git status` should never show `server/.env` or `client/.env`).
2. Create a new empty repository on GitHub (do not add a second README/gitignore).
3. Push your commits:
   ```powershell
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git branch -M main
   git push -u origin main
   ```

### 2. MongoDB Atlas
1. Create an **M0 Free** cluster in a nearby region (e.g., Mumbai `ap-south-1`).
2. Under **Security → Database Access**, create a dedicated app user with read/write access (rotate passwords if ever exposed).
3. Under **Security → Network Access**, allow Render's outbound IPs (or `0.0.0.0/0` **only** if required by Render's free tier, protected by a strong random DB password).
4. Copy the Node.js driver URI and add database name `return_rescue` before the `?`. Put it **only** in Render's environment variables.

### 3. Render (Backend API)
1. Create a new **Web Service** connected to your GitHub repo.
2. Set **Root Directory** to `server`.
3. Set **Build Command** to `npm install`.
4. Set **Start Command** to `npm start`.
5. Add every server environment variable listed above (names only — paste your own values in Render's dashboard):
   - `NODE_ENV` = `production`
   - `CLIENT_URL` = your Vercel URL (e.g. `https://your-app.vercel.app`, no trailing slash)
   - `COOKIE_SAMESITE` = `lax`
   - `COOKIE_SECURE` = `true`
   - `TRUST_PROXY_HOPS` = `2` *(when using Vercel `/api` rewrites → Render)*
   - `MONGO_TRANSACTIONS_ENABLED` = `true`
   - `ENABLE_DEMO_FEATURES` = `false` *(or `true` only if you want a clearly labeled demo site — see below)*
6. Deploy and verify `https://<your-render-service>.onrender.com/api/v1/health` returns `"serverStatus": "ok"` and `"dbStatus": "connected"`.

### 4. Vercel (Frontend + Same-Origin Cookie Proxy)
1. Before deploying, edit [client/vercel.json](./client/vercel.json) and replace `https://YOUR-RENDER-SERVICE.onrender.com` with your real Render service URL, then commit and push.
2. In Vercel, import your GitHub repo and set **Root Directory** to `client`.
3. Framework Preset: **Vite** | Build Command: `npm run build` | Output Directory: `dist`.
4. Add environment variable: `VITE_API_BASE_URL` = `/api/v1`.
5. Deploy! Because `/api/:path*` rewrites transparently to Render, the browser sees a single origin and keeps `rr_token` as a first-party `HttpOnly; SameSite=Lax; Secure` cookie.

### How Demo Orders Work on the Deployed Site
- By default, **`ENABLE_DEMO_FEATURES=false`**, so `POST /api/v1/orders/demo` and `PATCH /api/v1/orders/:id/demo-deliver` return `403 DEMO_FEATURES_DISABLED`, and the Buyer **Place a DEMO Order** panel stays hidden.
- If you want recruiters/reviewers to test the deployed app without a real checkout gateway, set `ENABLE_DEMO_FEATURES=true` in Render:
  - Demo orders still use **real active products** created by a Seller account, pulling prices and `sellerId` strictly from MongoDB.
  - Every demo order, return, and analytics view created from them is tagged **`isDemo: true`** and displays visible **`DEMO`** / **`DEMO DATA PRESENT`** badges.
  - Remember to warn reviewers that anyone signed in as a Buyer can create simulated demo orders when that flag is enabled.

---

## Known Limitations / Unfinished Items (Post-MVP Backlog)
- No real payments, Razorpay/Stripe checkout, refunds, or courier shipping labels.
- No forgot-password flow, email verification, or change-password UI (endpoint was deferred from MVP).
- No `ADMIN` role or seller KYC verification (anyone can currently sign up as `SELLER` for MVP/demo).
- In-memory `express-rate-limit` store (fine for a single Render instance; move to Redis before scaling to multiple instances).
- No Cloudinary orphan cleanup job if a buyer uploads a photo and abandons the form before submitting.
- No automated browser E2E suite (Playwright/Cypress) — verified manually and via Supertest API + unit tests.
- Environmental CO₂ / landfill kg estimates intentionally postponed until backed by cited category-specific factors.
- A few form labels in `RequestReturnPage` and `ProductManagementPage` use adjacent text rather than explicit `htmlFor`/`id` bindings (secondary polish item).
