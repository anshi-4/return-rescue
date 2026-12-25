\# Return Rescue rules

Read docs/spec.md before planning. It is the source of truth.



\## Working style

\- I am a beginner on Windows 11 using PowerShell. Use simple English.

\- Do only the phase I ask for, then stop and wait.

\- Explain each new file: what it does and why it exists.

\- Never say something works unless you ran it. Show the output.

\- Ask before adding a dependency or rewriting working code.

\- Never print or commit secrets. Keep .env in .gitignore and provide .env.example.



\## Architecture

\- client: React + Vite, JavaScript, Tailwind. server: Express + Mongoose.

\- Modular monolith. Routes > controllers > services > models. Business logic only in services.

\- All APIs under /api/v1. Success: {success, data}. Error: {success:false, error:{code, message}}.



\## MVP defaults

\- Money is stored as integer paise (INR). Dates are stored in UTC.

\- The return window ends at 23:59:59 Asia/Kolkata on the 7th day after the delivery date.

\- No delivery date means the standard window has not started.

\- An expired window goes to EXCEPTION\_REVIEW, never automatic rejection.

\- One seller per order. Full quantity per order item. A cancelled return can be re-opened (use a partial unique index on `orderItemId` with `isActive: true`; set `isActive: false` only on cancel). The 7-day rules still apply.

\- Return photos use `images[]` with a maximum of 3 optional photos.

\- Demo orders, demo delivery dates, and demo endpoints are gated behind `ENABLE_DEMO_FEATURES` (default `false`).

\- Return status: REQUESTED, EXCEPTION\_REVIEW, UNDER\_REVIEW, APPROVED, REJECTED, ITEM\_RECEIVED, INSPECTED, CLOSED, CANCELLED.

\- Route status: SUGGESTED, ACCEPTED, IN\_PROGRESS, COMPLETED, FAILED.

\- No real payments or refunds in the MVP.



\## Safety and honesty

\- Business rules are authoritative. AI only suggests.

\- Never suggest troubleshooting for smoke, burning smell, overheating, swollen battery or liquid near electricals.

\- Buyers can always decline an alternative and continue the return.

\- Label demo data and estimates clearly. Never invent impact numbers.

