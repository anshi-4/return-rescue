# Return Rescue — API Documentation (`/api/v1`)

> **Status:** Planned API contract (no application code written yet).
> **Sources of Truth:** [AGENTS.md](../AGENTS.md) and [docs/spec.md](./spec.md).
> **Related Docs:** [docs/architecture.md](./architecture.md) | [docs/decision-rules.md](./decision-rules.md)

---

## 1. General Conventions

- **Base URL:** `/api/v1`
- **Content-Type:** `application/json` (except image upload, which uses `multipart/form-data`)
- **Authentication:** `httpOnly` cookie (`rr_token`) holding a signed JWT (`HS256`, `JWT_EXPIRES_IN`, default `1d`). Verified by `requireAuth` middleware (checks `user.isActive` and `user.tokenVersion`). No JWT is stored in `localStorage`.
- **CSRF Protection:** Readable `rr_csrf` cookie paired with `X-CSRF-Token` header (double-submit pattern checked with `crypto.timingSafeEqual`) on authenticated state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`), plus strict `Origin` allow-list checking.
- **Vercel ↔ Render Cookie Strategy:** Same-origin proxy (Vite `server.proxy` locally, `client/vercel.json` rewrites in production) so `rr_token` stays a first-party `HttpOnly; SameSite=Lax; Secure` cookie. Optional fallback env vars (`COOKIE_SAMESITE=none`, `COOKIE_SECURE=true`) support direct cross-origin calls.
- **Roles:** `BUYER`, `SELLER` (derived strictly from the verified JWT, never from request bodies).
- **Money:** Integer **paise (INR)**. Example: `₹1,499.00` = `149900`.
- **Dates:** ISO-8601 strings in **UTC** (e.g., `2026-12-24T18:29:59.999Z`). Return-window boundaries are calculated in `Asia/Kolkata` and returned alongside UTC timestamps.
- **Pagination (list endpoints):** `?page=1&limit=20` (max `limit=100`).
- **Demo/Dev Endpoints:** Routes tagged `[DEV/DEMO]` are gated behind `ENABLE_DEMO_FEATURES` (default **`false`**) and return `403 DEMO_FEATURES_DISABLED` when disabled.

### Standard Response Envelopes

**Success:**
```json
{
  "success": true,
  "data": {}
}
```

**Paginated Success:**
```json
{
  "success": true,
  "data": {
    "items": [],
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalItems": 0,
      "totalPages": 0
    }
  }
}
```

**Error:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Plain-English explanation of what went wrong."
  }
}
```

---

## 2. Standard Error Codes

| HTTP Status | `error.code` | When Used |
|-------------|--------------|-----------|
| `400` | `VALIDATION_ERROR` | Missing/invalid request field, bad enum, non-integer paise, invalid ObjectId |
| `400` | `INVALID_FILE` | Unsupported image MIME type, magic-byte mismatch, or missing file |
| `400` | `INVALID_TRANSITION` | Return or recovery status transition is not allowed by the state machine |
| `401` | `UNAUTHORIZED` | Missing, expired, malformed, or revoked JWT (`tokenVersion` mismatch) |
| `401` | `INVALID_CREDENTIALS` | Wrong email or password on login |
| `403` | `FORBIDDEN` | Authenticated user lacks required role or does not own the resource |
| `403` | `CSRF_INVALID` | Missing or mismatched `X-CSRF-Token` header on a state-changing authenticated request |
| `403` | `ACCOUNT_INACTIVE` | User account is deactivated (`isActive: false`) |
| `403` | `DEMO_FEATURES_DISABLED` | Dev/demo route called while `ENABLE_DEMO_FEATURES` is `false` (the default) |
| `404` | `NOT_FOUND` | Resource does not exist |
| `409` | `EMAIL_ALREADY_EXISTS` | Registering with an existing email |
| `409` | `DUPLICATE_RETURN` | An active return (`isActive: true`) already exists for `orderItemId` (partial unique index violation) |
| `409` | `CONFLICT` | Concurrent update conflict or action no longer valid for current state |
| `413` | `FILE_TOO_LARGE` | Uploaded image exceeds max size (default `5 MB`) |
| `429` | `RATE_LIMITED` | Too many requests (auth, upload, or AI classify endpoints) |
| `502` | `UPLOAD_FAILED` | Cloudinary upload failed |
| `503` | `AI_UNAVAILABLE` | Only if caller requests strict AI mode; default behavior returns `200` with deterministic fallback |
| `500` | `INTERNAL_ERROR` | Unexpected server error (no stack trace or secrets leaked in production) |

---

## 3. Endpoint Tables

### 3.1 System / Health

| Method | Path | Role | Request Body / Query | Success Response (`data`) | Error Codes |
|--------|------|------|----------------------|---------------------------|-------------|
| `GET` | `/health` | Public | — | `200` `{ status, dbStatus, environment, timestamp }` | `500` |

### 3.2 Authentication & Profile (`/auth`)

Rate limit: stricter window on `register` and `login`.

| Method | Path | Role | Request Body / Query | Success Response (`data`) | Error Codes |
|--------|------|------|----------------------|---------------------------|-------------|
| `POST` | `/auth/register` | Public | `{ name, email, password, role }` (`BUYER` or `SELLER`; locked after signup) | `201` `{ user: { id, name, email, role, isActive, createdAt, updatedAt } }` *(sets `rr_token` httpOnly + `rr_csrf` cookies)* | `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_EXISTS`, `429 RATE_LIMITED` |
| `POST` | `/auth/login` | Public | `{ email, password }` | `200` `{ user }` *(sets `rr_token` httpOnly + `rr_csrf` cookies)* | `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ACCOUNT_INACTIVE`, `429 RATE_LIMITED` |
| `GET` | `/auth/me` | `BUYER`, `SELLER` | — | `200` `{ user }` | `401 UNAUTHORIZED`, `403 ACCOUNT_INACTIVE` |
| `PATCH` | `/auth/me` | `BUYER`, `SELLER` | `{ name }` + `X-CSRF-Token` *(explicitly rejects `role`, `email`, `isActive`, etc.)* | `200` `{ user }` | `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 CSRF_INVALID` |
| `POST` | `/auth/logout` | `BUYER`, `SELLER` | `X-CSRF-Token` header | `200` `{ message }` *(increments `tokenVersion` and clears cookies)* | `401 UNAUTHORIZED`, `403 CSRF_INVALID` |

### 3.3 Products (`/products`)

| Method | Path | Role | Request Body / Query | Success Response (`data`) | Error Codes |
|--------|------|------|----------------------|---------------------------|-------------|
| `GET` | `/products` | Public / Auth | Query: `page, limit, category, search, sellerId, includeArchived` *(only owning seller sees archived)* | `200` `{ items: Product[], pagination }` | `400 VALIDATION_ERROR` |
| `POST` | `/products` | `SELLER` | `{ name, description, category, pricePaise, imageUrl?, inventory, variants?, returnPolicy? }` | `201` `{ product }` | `400 VALIDATION_ERROR`, `401`, `403 FORBIDDEN` |
| `GET` | `/products/:id` | Public / Auth | — | `200` `{ product }` | `400 VALIDATION_ERROR`, `404 NOT_FOUND` |
| `PATCH` | `/products/:id` | `SELLER` (owner) | Partial `{ name, description, category, pricePaise, imageUrl, inventory, variants, returnPolicy }` | `200` `{ product }` | `400 VALIDATION_ERROR`, `401`, `403 FORBIDDEN`, `404 NOT_FOUND` |
| `PATCH` | `/products/:id/archive` | `SELLER` (owner) | `{ isActive: false }` (or toggle archive) | `200` `{ product }` *(sets `isActive=false`, `archivedAt`)* | `400`, `401`, `403 FORBIDDEN`, `404 NOT_FOUND` |

### 3.4 Orders (`/orders`)

| Method | Path | Role | Request Body / Query | Success Response (`data`) | Error Codes |
|--------|------|------|----------------------|---------------------------|-------------|
| `GET` | `/orders/my` | `BUYER` | Query: `page, limit, status` | `200` `{ items: Order[], pagination }` *(includes per-item return status summary)* | `401`, `403 FORBIDDEN` |
| `GET` | `/orders/seller` | `SELLER` | Query: `page, limit, status` | `200` `{ items: Order[], pagination }` *(orders where `sellerId === req.user.id`)* | `401`, `403 FORBIDDEN` |
| `GET` | `/orders/:id` | `BUYER` (owner) or `SELLER` (owner) | — | `200` `{ order }` | `400`, `401`, `403 FORBIDDEN`, `404 NOT_FOUND` |
| `POST` | `/orders/demo` | `BUYER` `[DEV/DEMO]` | `{ productId, quantity, size?, variant?, deliveredDaysAgo? }` *(server looks up price & sellerId; never trusts client price)* | `201` `{ order }` *(tagged `isDemo: true`)* | `400`, `401`, `403 DEMO_FEATURES_DISABLED`, `404 NOT_FOUND` |
| `PATCH` | `/orders/:id/demo-deliver` | `BUYER` or `SELLER` (owner) `[DEV/DEMO]` | `{ deliveredAt? }` *(sets `status: 'DELIVERED'` for testing boundaries)* | `200` `{ order }` | `400`, `401`, `403 DEMO_FEATURES_DISABLED`, `403 FORBIDDEN`, `404` |

### 3.5 File Uploads (`/uploads`)

| Method | Path | Role | Request Body / Query | Success Response (`data`) | Error Codes |
|--------|------|------|----------------------|---------------------------|-------------|
| `POST` | `/uploads/return-image` | `BUYER` | `multipart/form-data`: field `image` (`jpg`, `png`, `webp`, max `5 MB`) | `201` `{ url, publicId, mimeType, sizeBytes }` | `400 INVALID_FILE`, `401`, `403 FORBIDDEN`, `413 FILE_TOO_LARGE`, `429 RATE_LIMITED`, `502 UPLOAD_FAILED` |

### 3.6 Returns (`/returns`)

| Method | Path | Role | Request Body / Query | Success Response (`data`) | Error Codes |
|--------|------|------|----------------------|---------------------------|-------------|
| `POST` | `/returns` | `BUYER` | `{ orderId, orderItemId, reason, description?, answers?, reportedCondition, safetyFlags?, images?, requestedExchange? }` *(`images[]` optional, max 3; server enforces ownership, full qty, `unitPricePaise`, 7-day IST window, active duplicate check, safety gate, deterministic decision)* | `201` `{ return, decision, eligibility, interventions }` | `400 VALIDATION_ERROR`, `401`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 DUPLICATE_RETURN` |
| `GET` | `/returns/my` | `BUYER` | Query: `page, limit, status, reason` | `200` `{ items: Return[], pagination }` | `401`, `403 FORBIDDEN` |
| `GET` | `/returns/seller` | `SELLER` | Query: `page, limit, status, reason, hasSafetyHazard, productId` | `200` `{ items: Return[], pagination }` | `401`, `403 FORBIDDEN` |
| `GET` | `/returns/:id` | `BUYER` (owner) or `SELLER` (owner) | — | `200` `{ return, interventions, recoveryRecords, latestAiAssessment }` | `400`, `401`, `403 FORBIDDEN`, `404 NOT_FOUND` |
| `POST` | `/returns/:id/cancel` | `BUYER` (owner) | `{ note? }` *(allowed only before `ITEM_RECEIVED` / `CLOSED`; sets `status: 'CANCELLED'` and `isActive: false` so the buyer can re-open a return later under the 7-day rules)* | `200` `{ return }` | `400 INVALID_TRANSITION`, `401`, `403 FORBIDDEN`, `404` |
| `POST` | `/returns/:id/interventions/:interventionId/respond` | `BUYER` (owner) | `{ response: 'ACCEPTED' \| 'DECLINED', note? }` *(buyers may always decline)* | `200` `{ intervention, return }` | `400 INVALID_TRANSITION`, `401`, `403 FORBIDDEN`, `404` |
| `POST` | `/returns/:id/interventions/:interventionId/outcome` | `BUYER` (owner) | `{ successful: boolean, note? }` *(e.g. troubleshooting fixed or still broken)* | `200` `{ intervention, return }` *(if `successful: true`, resolves return as `PREVENTED_BY_INTERVENTION`; if `false`, continues to `UNDER_REVIEW`)* | `400 INVALID_TRANSITION`, `401`, `403 FORBIDDEN`, `404` |
| `POST` | `/returns/:id/assess` | `SELLER` (owner) | `{ verifiedCondition, note?, triggerAi?: boolean }` | `200` `{ return, decision, aiAssessment? }` | `400 VALIDATION_ERROR`, `401`, `403 FORBIDDEN`, `404` |
| `POST` | `/returns/:id/decision` | `SELLER` (owner) | `{ action: 'APPROVE' \| 'REJECT' \| 'MODIFY_ROUTE', suggestedRoute?, reason, aiAssessmentId?, acceptedAi?: boolean }` *(`reason` required)* | `200` `{ return, recoveryRecord? }` | `400 VALIDATION_ERROR`, `400 INVALID_TRANSITION`, `401`, `403 FORBIDDEN`, `404` |
| `PATCH` | `/returns/:id/status` | `SELLER` (owner) | `{ newStatus, note, refundStatus? }` *(validated against state machine; no real refunds)* | `200` `{ return }` | `400 INVALID_TRANSITION`, `401`, `403 FORBIDDEN`, `404` |
| `GET` | `/returns/:id/timeline` | `BUYER` (owner) or `SELLER` (owner) | — | `200` `{ events: ReturnEvent[] }` | `400`, `401`, `403 FORBIDDEN`, `404` |

### 3.7 Decision & AI Assistance (`/decision`)

Rate limit: stricter window on `/decision/classify` to protect Gemini quota.

| Method | Path | Role | Request Body / Query | Success Response (`data`) | Error Codes |
|--------|------|------|----------------------|---------------------------|-------------|
| `POST` | `/decision/evaluate` | `BUYER` or `SELLER` (owner) | `{ returnId }` **OR** preview payload `{ orderItemId, reason, answers?, safetyFlags?, reportedCondition }` *(server-computed; read-only preview when no `returnId`)* | `200` `{ eligibility, hasSafetyHazard, decision, explanation }` | `400 VALIDATION_ERROR`, `401`, `403 FORBIDDEN`, `404` |
| `POST` | `/decision/classify` | `BUYER` or `SELLER` (owner) | `{ returnId }` *(server fetches non-PII return/product details; strips emails/phones; never lets AI set eligibility, refunds, or status)* | `200` `{ assessment: AiAssessment, fallbackUsed: boolean, disclosure: string }` *(returns `SKIPPED_SAFETY_HAZARD` notice if hazardous)* | `400`, `401`, `403 FORBIDDEN`, `404`, `429 RATE_LIMITED` |
| `PATCH` | `/decision/assessments/:assessmentId/review` | `SELLER` (owner) | `{ acceptedBySeller: boolean, reviewNote?: string }` | `200` `{ assessment: AiAssessment }` *(marks `humanReviewed: true` + audit event)* | `400`, `401`, `403 FORBIDDEN`, `404` |

### 3.8 Recovery Workflows (`/recovery`)

| Method | Path | Role | Request Body / Query | Success Response (`data`) | Error Codes |
|--------|------|------|----------------------|---------------------------|-------------|
| `POST` | `/recovery` | `SELLER` (owner) | `{ returnId, route, conditionAfterInspection, recoveredValuePaise?, estimatedCostPaise?, notes? }` | `201` `{ recoveryRecord }` | `400 VALIDATION_ERROR`, `401`, `403 FORBIDDEN`, `404` |
| `GET` | `/recovery` | `SELLER` | Query: `page, limit, route, recoveryStatus, returnId` | `200` `{ items: RecoveryRecord[], pagination }` | `401`, `403 FORBIDDEN` |
| `PATCH` | `/recovery/:id/status` | `SELLER` (owner) | `{ recoveryStatus, conditionAfterInspection?, recoveredValuePaise?, estimatedCostPaise?, notes? }` *(updates `completedAt` when `COMPLETED`)* | `200` `{ recoveryRecord, return }` | `400 INVALID_TRANSITION`, `401`, `403 FORBIDDEN`, `404` |
| `GET` | `/recovery/summary` | `SELLER` | Query: `from?, to?` (UTC ISO dates) | `200` `{ byRoute, byStatus, estimatedRecoveredPaise, estimatedCostPaise, estimatedNetPaise, isEstimate: true }` | `400`, `401`, `403 FORBIDDEN` |

### 3.9 Seller Analytics (`/analytics`)

All analytics are scoped strictly to `sellerId === req.user.id`. Responses include `dataLabels: { containsDemoData: boolean, includesEstimates: boolean }` so the UI labels demo data and estimates honestly.

| Method | Path | Role | Request Body / Query | Success Response (`data`) | Error Codes |
|--------|------|------|----------------------|---------------------------|-------------|
| `GET` | `/analytics/overview` | `SELLER` | Query: `from?, to?` | `200` `{ totalReturns, pendingReview, exceptionReview, approvedReturns, rejectedReturns, preventedReturns, avgDecisionTimeHours, estimatedNetSavingsPaise, labels }` | `400`, `401`, `403 FORBIDDEN` |
| `GET` | `/analytics/reasons` | `SELLER` | Query: `from?, to?` | `200` `{ items: [{ reason, count, percentage }] }` | `400`, `401`, `403 FORBIDDEN` |
| `GET` | `/analytics/products` | `SELLER` | Query: `from?, to?, limit?` | `200` `{ items: [{ productId, name, orderItemCount, returnCount, returnRatePercent }] }` | `400`, `401`, `403 FORBIDDEN` |
| `GET` | `/analytics/recovery` | `SELLER` | Query: `from?, to?` | `200` `{ routeDistribution, completedCounts: { EXCHANGE, TROUBLESHOOTING, RESALE, REPAIR, DONATION, RECYCLING }, failedCount, estimatedRecoveredPaise, estimatedCostPaise, isEstimate: true }` | `400`, `401`, `403 FORBIDDEN` |
| `GET` | `/analytics/interventions` | `SELLER` | Query: `from?, to?` | `200` `{ suggestedCount, acceptedCount, declinedCount, completedSuccessfulCount, completedFailedCount, preventedReturnsCount, labels, note }` | `400`, `401`, `403 FORBIDDEN` |
| `GET` | `/analytics/river` | `SELLER` | Query: `from?, to?` | `200` `{ totalReturns, routes, pendingOrReview, rejectedOrCancelled, preventedCount, labels }` | `400`, `401`, `403 FORBIDDEN` |

---

## 4. Security & Ownership Checklist (Every Request)

1. Validate body, query, and URL params (`ObjectId` format, allowed enums, string length, integer paise) before calling any service.
2. Derive actor ID and role exclusively from `req.user` (never from `req.body` or `req.query`).
3. Verify ownership in the service layer (`order.buyerId === req.user.id`, `product.sellerId === req.user.id`, `return.sellerId === req.user.id`).
4. Strip unknown fields on write endpoints (no mass assignment).
5. Never return `passwordHash`, `tokenVersion`, stack traces, or environment secrets.
6. Log consequential seller decisions and buyer choices in `returnEvents`.
