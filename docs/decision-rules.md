# Return Rescue — Decision Rules, State Machines & AI Contract

> **Status:** Specification & rules contract (no application code written yet).
> **Sources of Truth:** [AGENTS.md](../AGENTS.md) and [docs/spec.md](./spec.md).
> **Related Docs:** [docs/architecture.md](./architecture.md) | [docs/api-documentation.md](./api-documentation.md)

---

## 1. Core Principles

1. **Business rules are authoritative. AI only suggests.**
2. **Safety first:** Never suggest troubleshooting when a safety hazard is reported or detected.
3. **Buyer rights protected:** An expired return window routes to `EXCEPTION_REVIEW`, never automatic rejection. Buyers may always **decline** a suggested alternative and continue the return process.
4. **Proposal vs. outcome:** A suggested route is only a proposal until inspected and completed. A return counts as **prevented** only after a verified successful resolution that does not proceed to a physical return.
5. **Explainability:** Every rule result produces a plain-English `explanation` stored on `return.decision` and shown on the buyer's Suggested Fix / Return Status screen.

---

## 2. Authority Hierarchy

```text
1. Safety Hazard Gate (P0)               <-- Highest authority; cannot be overridden by AI
2. Ownership, Order & Duplicate Guards (P1)
3. Delivery Date & 7-Day IST Window (P2) <-- Expired goes to EXCEPTION_REVIEW
4. Deterministic Reason/Condition Rules (P3-P5)
5. Buyer Choice (Accept / Decline)       <-- Buyer can always decline alternatives
6. Human Seller Inspection & Decision    <-- Required for approvals, rejections, condition
7. Gemini AI Suggestions                 <-- Lowest authority; advisory only
```

---

## 3. Decision Rules in Priority Order

Rules run top-to-bottom. The **first matching rule** produces the decision (and records `ruleId`, `suggestedRoute`, `reasonCode`, and `explanation`).

| Priority | Rule ID | Condition | Resulting Return Status / Outcome | Suggested Route / Action | Explanation Template (Shown to User) |
|----------|---------|-----------|-----------------------------------|--------------------------|--------------------------------------|
| **P0** | `R00_SAFETY_HAZARD` | Any `safetyFlags` selected (`SMOKE`, `BURNING_SMELL`, `OVERHEATING`, `SWOLLEN_BATTERY`, `LIQUID_NEAR_ELECTRICALS`) **OR** description matches hazard keywords (e.g., "smoke", "smoking", "burning smell", "burnt", "sparks", "overheating", "hot to touch", "swollen battery", "bulging battery", "leaking battery", "liquid spilled", "water near plug"). | `UNDER_REVIEW` (flagged `hasSafetyHazard: true`). **Troubleshooting is strictly blocked.** If window expired, also record `EXPIRED_EXCEPTION_REVIEW` in `eligibility.status`. | `SELLER_REVIEW` (stop using product; manual safety review) | "Safety flag detected. For your safety, we have not suggested troubleshooting. Do not use or charge the item; the seller will review this directly." |
| **P1** | `R01_INTEGRITY_GUARD` | Caller does not own order item, item not found, order is `CANCELLED`, `images.length > 3`, or an active return (`isActive: true`) already exists for `orderItemId`. (A previously `CANCELLED` return has `isActive: false`, so re-opening is allowed and re-evaluated against P0–P5 including the 7-day window.) | **Reject HTTP request** (`403`, `404`, `400`, or `409 DUPLICATE_RETURN`). No return created. | None | Clear error message in API envelope. |
| **P2a** | `R02_WINDOW_NOT_STARTED` | `order.deliveredAt` is `null` (order not yet delivered). | `UNDER_REVIEW` with `eligibility.status: 'WINDOW_NOT_STARTED'` (standard 7-day window has **not** started). | `SELLER_REVIEW` | "Your order has no recorded delivery date yet, so the standard 7-day return window has not started. The seller will review your request." |
| **P2b** | `R03_WINDOW_EXPIRED` | Current UTC time `>` `windowEndsAt` (which is `23:59:59.999 Asia/Kolkata` on the 7th calendar day after the delivery date). | `EXCEPTION_REVIEW` with `eligibility.status: 'EXPIRED_EXCEPTION_REVIEW'`. **Never auto-reject.** | `SELLER_REVIEW` (exception review; applicable policy/statutory rights still reviewed by seller) | "The standard 7-day return window ended on `<IST date>`. Your request is not automatically rejected and has been sent for exception review." |
| **P3a** | `R04_WRONG_SIZE_EXCHANGE` | `reason === 'WRONG_SIZE_OR_VARIANT'`, product `returnPolicy.allowsExchange !== false`, **and** requested size/variant stock `> 0` (checked on DB). | `REQUESTED` + creates `Intervention` (`type: 'EXCHANGE'`, `status: 'SUGGESTED'`). | `EXCHANGE` | "Your requested size/variant is in stock. We suggest an exchange, or you may decline and continue the return." |
| **P3b** | `R05_WRONG_SIZE_NO_STOCK` | `reason === 'WRONG_SIZE_OR_VARIANT'` and requested size/variant is out of stock (or variant not offered). | `UNDER_REVIEW` (`exchangeAvailable: false`). | `STANDARD_RETURN` (proceed to seller review/inspection) | "The requested size/variant is currently out of stock, so we are routing your request directly to seller review." |
| **P3c** | `R06_NOT_WORKING_TROUBLESHOOT` | `reason === 'NOT_WORKING'`, `hasSafetyHazard === false`, product `returnPolicy.allowsTroubleshooting !== false`, **and** `answers.troubleshootingAttempted !== true`. | `REQUESTED` + creates `Intervention` (`type: 'TROUBLESHOOTING'`, `status: 'SUGGESTED'`, category-safe checklist steps). | `TROUBLESHOOTING` | "Because no safety hazard was reported, here are quick troubleshooting steps you can try. You can decline these steps anytime and continue the return." |
| **P3d** | `R07_NOT_WORKING_AFTER_TRY` | `reason === 'NOT_WORKING'` and (`answers.troubleshootingAttempted === true` **or** previous troubleshooting intervention `FAILED` / `DECLINED`). | `UNDER_REVIEW`. | `STANDARD_RETURN` (inspect for `REPAIR` or `RECYCLING` after receipt) | "Since troubleshooting did not resolve the issue (or was declined), your request is moving to seller review and inspection." |
| **P3e** | `R08_UNOPENED_RESALE` | `reportedCondition` (or after inspection, `verifiedCondition`) is `UNOPENED` or `UNUSED_OPENED` (typically `NO_LONGER_NEEDED` or `NOT_AS_DESCRIBED`). | `UNDER_REVIEW` (or `INSPECTED` during seller assessment). Proposal only — **requires human verification**. | `RESALE` | "Because the item is reported unopened/unused, we suggest assessing it for resale after the seller inspects it." |
| **P3f** | `R09_DAMAGED_FIXABLE_REPAIR` | (`reason === 'DAMAGED'` or `MISSING_PARTS`) and condition is `DAMAGED_FIXABLE` (or severity is `MINOR` / `MODERATE`). | `UNDER_REVIEW` (or `INSPECTED`). | `REPAIR` | "The item appears fixable. After inspection, the seller may route it for repair instead of disposal." |
| **P3g** | `R10_USABLE_NOT_RESALE_DONATION` | Verified condition (or post-inspection assessment) is `LIGHTLY_USED` or usable but unsuitable for resale (e.g., missing retail packaging/cosmetic wear, seller marks not resellable). | `INSPECTED` / `UNDER_REVIEW`. | `DONATION` | "The item is still usable but unsuitable for resale. After inspection, we suggest assessing it for donation." |
| **P3h** | `R11_UNUSABLE_RECYCLING` | Condition is `DAMAGED_UNUSABLE` or `DEFECTIVE` (non-fixable) and cannot reasonably be reused. | `INSPECTED` / `UNDER_REVIEW`. | `RECYCLING` | "The item cannot reasonably be reused or repaired. After inspection, we suggest responsible recycling." |
| **P4** | `R12_BUYER_DECLINED_ALT` | Buyer declines a `SUGGESTED` / `ACCEPTED` `EXCHANGE` or `TROUBLESHOOTING` intervention. | `UNDER_REVIEW` (never penalizes buyer). | `STANDARD_RETURN` | "You declined the suggested option. Your return continues directly to seller review." |
| **P5** | `R13_DEFAULT_SELLER_REVIEW` | Any remaining case (e.g., `OTHER`, `NOT_AS_DESCRIBED` used, `MISSING_PARTS` unclear, unknown condition). | `UNDER_REVIEW`. | `SELLER_REVIEW` | "Your request needs a closer look. The seller will review the details and follow up." |

> **Important post-inspection re-evaluation:** When a seller calls `POST /returns/:id/assess` with `verifiedCondition`, the engine re-runs `P0` + `R08–R13` using `verifiedCondition` (authoritative over `reportedCondition`). If the initial `eligibility` was `EXPIRED_EXCEPTION_REVIEW`, that flag is preserved on the return even after re-evaluation.

### Exact 7-Day `Asia/Kolkata` Window Calculation Example

- Formula:
  1. Convert `order.deliveredAt` (UTC) to `Asia/Kolkata` (`UTC+05:30`) calendar date `(YYYY, MM, DD)`.
  2. Add `windowDays` (`7` by default) calendar days.
  3. Set local time to `23:59:59.999+05:30`, then convert back to UTC (`windowEndsAt`).
- Example:
  - Delivered: `2026-12-10T10:00:00.000Z` -> `2026-12-10 15:30:00 IST`.
  - 7th day after delivery date: `2026-12-17`.
  - `windowEndsAt`: `2026-12-17T23:59:59.999+05:30` = **`2026-12-17T18:29:59.999Z`**.
  - Request at `2026-12-17T18:29:59.999Z` -> `ELIGIBLE`.
  - Request at `2026-12-17T18:30:00.000Z` -> `EXPIRED_EXCEPTION_REVIEW`.

---

## 4. Conditional Follow-Up Questions & Safety Check Matrix

| Return Reason | Required / Optional Follow-Up Answers (`answers`) | Safety Checkboxes Shown? |
|---------------|---------------------------------------------------|--------------------------|
| `WRONG_SIZE_OR_VARIANT` | `receivedSize` / `receivedVariant` (required), `requestedSize` / `requestedVariant` (required), `tagsAttached` (optional) | Optional general note |
| `NOT_WORKING` | `turnsOn` (bool, required), `troubleshootingAttempted` (bool, required), `issueStarted` (optional) | **Yes — required check** |
| `DAMAGED` | `damageSeverity` (`MINOR` / `MODERATE` / `SEVERE`, required), `packagingCondition` (`INTACT` / `DAMAGED` / `MISSING`, required), `isFixable` (optional) | **Yes — required check** |
| `NOT_AS_DESCRIBED` | `mismatchDetail` (string, required), `opened` (bool, required) | Optional |
| `NO_LONGER_NEEDED` | `opened` (bool, required), `originalPackaging` (bool, required) | Optional |
| `MISSING_PARTS` | `missingPartsList` (string, required), `packagingCondition` (required) | Optional |
| `OTHER` | `details` (string, required) | **Yes — optional check** |

Hazard flags enum (`safetyFlags`): `SMOKE`, `BURNING_SMELL`, `OVERHEATING`, `SWOLLEN_BATTERY`, `LIQUID_NEAR_ELECTRICALS`.

---

## 5. Status Lifecycles & Allowed Transitions

### 5.1 Return Status State Machine

Exact statuses (from `AGENTS.md`):
`REQUESTED`, `EXCEPTION_REVIEW`, `UNDER_REVIEW`, `APPROVED`, `REJECTED`, `ITEM_RECEIVED`, `INSPECTED`, `CLOSED`, `CANCELLED`.

```mermaid
stateDiagram-v2
    [*] --> REQUESTED: "Eligible + alternative suggested"
    [*] --> EXCEPTION_REVIEW: "7-day IST window expired"
    [*] --> UNDER_REVIEW: "Safety hazard / no delivery date / no alt"

    REQUESTED --> UNDER_REVIEW: "Buyer declines or troubleshooting fails"
    REQUESTED --> CLOSED: "Intervention succeeded (prevented return)"
    REQUESTED --> CANCELLED: "Buyer cancels"

    EXCEPTION_REVIEW --> UNDER_REVIEW: "Seller opens review"
    EXCEPTION_REVIEW --> APPROVED: "Seller approves exception (reason required)"
    EXCEPTION_REVIEW --> REJECTED: "Seller rejects (reason required)"
    EXCEPTION_REVIEW --> CANCELLED: "Buyer cancels"

    UNDER_REVIEW --> APPROVED: "Seller approves (reason required)"
    UNDER_REVIEW --> REJECTED: "Seller rejects (reason required)"
    UNDER_REVIEW --> CANCELLED: "Buyer cancels"

    APPROVED --> ITEM_RECEIVED: "Seller marks item received"
    APPROVED --> CLOSED: "Exchange completed without return / manual close"

    ITEM_RECEIVED --> INSPECTED: "Seller records verifiedCondition"

    INSPECTED --> CLOSED: "Recovery completed or failed + closed"

    REJECTED --> [*]
    CLOSED --> [*]
    CANCELLED --> [*]
```

| From Status | Allowed To Status | Allowed Actor | Required Input |
|-------------|-------------------|---------------|----------------|
| `REQUESTED` | `UNDER_REVIEW` | `BUYER` (decline/failed) or `SELLER` | Note |
| `REQUESTED` | `CLOSED` | `BUYER` (confirmed intervention fixed issue) | `successful: true` on intervention |
| `REQUESTED` | `CANCELLED` | `BUYER` | Optional note (sets `isActive: false`; re-opening allowed under 7-day rules) |
| `EXCEPTION_REVIEW` | `UNDER_REVIEW`, `APPROVED`, `REJECTED` | `SELLER` | `reason` required for approve/reject |
| `EXCEPTION_REVIEW` | `CANCELLED` | `BUYER` | Optional note (sets `isActive: false`; re-opening allowed under 7-day rules) |
| `UNDER_REVIEW` | `APPROVED`, `REJECTED` | `SELLER` | `reason` required |
| `UNDER_REVIEW` | `CANCELLED` | `BUYER` | Optional note (sets `isActive: false`; re-opening allowed under 7-day rules) |
| `APPROVED` | `ITEM_RECEIVED`, `CLOSED` | `SELLER` | Note |
| `ITEM_RECEIVED` | `INSPECTED` | `SELLER` | `verifiedCondition` |
| `INSPECTED` | `CLOSED` | `SELLER` | Recovery record finished + note |
| `REJECTED`, `CLOSED`, `CANCELLED` | *(terminal)* | None | — |

### 5.2 Recovery Route Status State Machine

Exact statuses (from `AGENTS.md`):
`SUGGESTED`, `ACCEPTED`, `IN_PROGRESS`, `COMPLETED`, `FAILED`.

| From Status | Allowed To Status | Meaning |
|-------------|-------------------|---------|
| `SUGGESTED` | `ACCEPTED`, `FAILED` | Proposed by engine/seller; not yet committed |
| `ACCEPTED` | `IN_PROGRESS`, `FAILED` | Seller or buyer agreed to pursue route |
| `IN_PROGRESS` | `COMPLETED`, `FAILED` | Work underway (exchange shipping, repair, resale listing, donation, recycling) |
| `COMPLETED` | *(terminal)* | Verified completed outcome (`completedAt` set) |
| `FAILED` | *(terminal)* | Attempt did not succeed; seller may create a fallback `RecoveryRecord` (e.g., `REPAIR` failed -> create `RECYCLING`) |

---

## 6. Gemini AI Integration Contract (Phase 5)

### 6.1 What AI MAY and MAY NOT Do

| Allowed (Suggestions Only) | Forbidden (Hard Blocked) |
|----------------------------|--------------------------|
| Predict likely return reason (`predictedReason`) | Change `eligibility` or return window dates |
| Suggest one of the 6 circular routes (`suggestedRoute`) | Approve or reject a return or refund |
| Summarize buyer's free-text description (`summary`) | Override `hasSafetyHazard` or suggest troubleshooting for hazards |
| Suggest safe troubleshooting checklist items (only when `hasSafetyHazard === false`) | Act as proof of product condition (human inspection required) |
| Provide preliminary observations from uploaded photos (`imageObservations`) | Run on unvalidated client input or write directly to `Return.status` |

### 6.2 Strict Output JSON Schema (Validated on Server)

```json
{
  "predictedReason": "WRONG_SIZE_OR_VARIANT | NOT_WORKING | DAMAGED | NOT_AS_DESCRIBED | NO_LONGER_NEEDED | MISSING_PARTS | OTHER | null",
  "suggestedRoute": "EXCHANGE | TROUBLESHOOTING | RESALE | REPAIR | DONATION | RECYCLING | null",
  "confidence": 0.0,
  "summary": "Max 500 chars plain-text summary",
  "troubleshootingSuggestions": ["Max 5 short, non-hazardous steps"],
  "imageObservations": ["Max 5 preliminary observations; note uncertainty"]
}
```

### 6.3 Failure & Fallback Rules

- **Timeout:** `8000 ms` hard timeout per Gemini request.
- **Invalid JSON / schema mismatch / unknown enum:** Discard invalid fields, store `status: 'INVALID_JSON'` and truncated `rawOutput` in `aiAssessments`, return deterministic decision result (`fallbackUsed: true`).
- **API down / network error / 429 rate limit:** Catch error, log without secrets, store `status: 'FALLBACK'` or `'TIMEOUT'` with `fallbackReason`, return deterministic decision result (`fallbackUsed: true`).
- **Safety hazard present:** Do **not** ask Gemini for troubleshooting. Either skip Gemini entirely (`status: 'SKIPPED_SAFETY_HAZARD'`) or strip `troubleshootingSuggestions` to `[]` unconditionally before saving or responding.
- **Prompt safety:** Wrap buyer text inside explicit delimiters and instruct Gemini to ignore embedded instructions. Even if injected, output validation discards any unauthorized field.

---

## 7. Honesty & Analytics Rules

1. **Prevented Returns:** Count **only** returns where:
   - An `Intervention` (`TROUBLESHOOTING` or `EXCHANGE`) reached `status === 'COMPLETED'` AND `successful === true`,
   - `return.resolutionType === 'PREVENTED_BY_INTERVENTION'`, AND
   - No reverse-logistics `RecoveryRecord` (`RESALE`, `REPAIR`, `DONATION`, `RECYCLING`) exists for that return.
   - *Never* count `SUGGESTED` or merely `ACCEPTED` interventions as prevented returns.
2. **Estimated Net Operational Savings (INR paise):**
   - `estimatedNetPaise = sum(recoveredValuePaise) - sum(estimatedCostPaise)` across `COMPLETED` recovery records.
   - Always label as **Estimate** (`isEstimate: true`) unless backed by verified invoices.
3. **Demo Data Labeling:** Every dashboard response exposes `containsDemoData` whenever any aggregated document has `isDemo: true`, and the UI shows a visible "Demo Data" badge.
4. **No Invented Environmental Impact:** Do not display CO₂ saved or landfill kg avoided until documented, category-specific emission factors are added in a later module.
