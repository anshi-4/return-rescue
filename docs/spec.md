PROJECT: RETURN RESCUE – AN INTELLIGENT CIRCULAR RETURN MANAGEMENT PLATFORM



VISION: Build a full-stack, AI-assisted platform that helps e-commerce businesses handle product returns intelligently, resolve customer problems where possible, recover value from returned products, and reduce unnecessary waste. It has two roles: Buyer and Seller.



PROBLEM: Conventional e-commerce return workflows often send products directly into reverse logistics even when an exchange, troubleshooting, repair, resale, donation, or recycling pathway may be more appropriate. This creates operational costs, customer inconvenience, and avoidable waste. Return Rescue should recommend suitable alternatives without unfairly restricting legitimate customer returns.



TECH STACK:

\- Frontend: React + Vite, JavaScript, Tailwind CSS, React Router, Axios, Lucide React, Recharts.

\- Backend: Node.js, Express.js, REST APIs.

\- Database: MongoDB + Mongoose.

\- Authentication: JWT and bcryptjs, with secure role-based authorization.

\- AI: Gemini API, accessed only through the backend.

\- Image storage: Cloudinary.

\- Testing: Jest or Vitest, Supertest.

\- Deployment: Vercel frontend, Render backend, MongoDB Atlas.



ARCHITECTURE: Use a modular monolithic architecture. Separate routes, controllers, services, models, middleware, validators, configuration and utilities. Keep business logic in service modules. Use API versioning under /api/v1. Never expose secrets to the frontend.



USER ROLES:

BUYER:

1\. Register and log in.

2\. View personal orders and products.

3\. Select an order item and request a return.

4\. Select a return reason and answer follow-up questions.

5\. Optionally upload product photographs.

6\. View suggested troubleshooting or exchange options.

7\. Accept or decline alternatives without being forced to do so.

8\. Track return and recovery status.

9\. View the reason behind the suggested route.



SELLER:

1\. Register and log in.

2\. Add, edit and manage products.

3\. View products, orders and return requests belonging to them.

4\. Review product condition and AI-assisted assessments.

5\. Approve, reject or modify recovery proposals with a recorded reason, subject to applicable policies and customer rights.

6\. Manage exchange, repair, resale, donation and recycling workflows.

7\. View return analytics and recovery performance.



APPLICATION SCREENS:

1\. Login and Signup with role selection.

2\. Buyer dashboard.

3\. My Orders.

4\. Return Reason form with conditional follow-up questions and optional photo upload.

5\. Suggested Fix page.

6\. Return Status page with a timeline and transparent explanation.

7\. Seller dashboard.

8\. Product management.

9\. Seller return review page.

10\. Recovery management.

11\. Analytics and reports.

12\. Profile and settings.



RETURN REASONS:

\- Wrong size or variant.

\- Product not working.

\- Product damaged.

\- Product not as described.

\- No longer needed.

\- Missing parts or accessories.

\- Other.



FOLLOW-UP QUESTIONS: Use conditional questions based on the selected reason. For example, wrong size should ask received and requested sizes; not working should ask whether the product turns on and whether troubleshooting was attempted; damaged should ask about damage severity and packaging condition. Support optional image upload.



RETURN ELIGIBILITY: Implement a configurable 7-day standard return window. Calculate eligibility using the delivery date, not the order date. The server must enforce eligibility, verify order ownership and seller ownership, prevent duplicate return requests and handle boundary dates consistently. An expired standard window must not automatically erase applicable statutory or exception-based rights; provide an appropriate review workflow. Never rely solely on frontend validation.



HYBRID DECISION ENGINE:

Build a deterministic rule engine first, then add AI assistance. Business rules are authoritative; AI never overrides eligibility, approves refunds, rejects valid returns, or makes consequential decisions independently.



Initial rules:

\- Wrong size: offer exchange if available.

\- Not working: offer relevant troubleshooting steps first, if appropriate.

\- Unopened or unused: assess for resale after verification.

\- Damaged but fixable: assess for repair.

\- Usable but unsuitable for resale: assess for donation.

\- Cannot reasonably be reused: assess for recycling.

\- Exchange unavailable or troubleshooting unsuccessful: continue the applicable return and inspection process.



The engine must consider eligibility, return reason, product category, reported condition, verified condition, exchange availability, buyer preference and seller review requirements. It should explain why a route was suggested. Treat recovery routes as proposals until the product is inspected and the route is completed.



AI INTEGRATION:

Use Gemini for optional natural-language return reason classification, extracting structured details, summarizing buyer descriptions, suggesting troubleshooting instructions and preliminary image condition observations. Validate AI output against a strict JSON schema and allowed enums. Handle invalid responses, API failures, rate limits and timeouts. Provide a deterministic fallback. Store model name, output, timestamp and review information for auditing. AI confidence must not be treated as proof of product condition. Human inspection is required when appropriate.



CIRCULAR RECOVERY ROUTES:

1\. Exchange.

2\. Troubleshooting.

3\. Resale.

4\. Repair.

5\. Donation.

6\. Recycling.



Track each route using statuses such as SUGGESTED, ACCEPTED, IN\_PROGRESS, COMPLETED and FAILED. Distinguish a suggested route from an accepted intervention and a verified completed outcome. Buyers retain their applicable return rights.



MONGODB COLLECTIONS:

1\. users: name, email, passwordHash, role, isActive, createdAt, updatedAt.

2\. products: sellerId, name, description, category, price, imageUrl, inventory, returnPolicy, timestamps.

3\. orders: buyerId, sellerId, items containing productId, quantity, size, variant and unitPrice, orderDate, deliveredAt, status.

4\. returns: orderId, buyerId, sellerId, productId, reason, description, answers, imageUrl, reported and verified condition, eligibility, decision, status, timestamps.

5\. interventions: returnId, type, description, status, acceptedAt, completedAt, successful.

6\. returnEvents: returnId, previousStatus, newStatus, changedBy, note, timestamp.

7\. recoveryRecords: returnId, productId, sellerId, route, conditionAfterInspection, recoveryStatus, recoveredValue, estimatedCost, completedAt.

8\. aiAssessments: returnId, model, predictedReason, suggestedRoute, confidence, humanReviewed, acceptedBySeller, createdAt.



Define proper Mongoose schemas, validation, references, enums, timestamps and indexes. Add a unique email index. Design duplicate-return protection for individual order items. Use appropriate atomic updates or MongoDB transactions for operations that modify multiple related records, with graceful handling when transactions are unavailable in a local development environment.



BACKEND API GROUPS (under /api/v1):

\- /auth: register, login, me, logout.

\- /products: list, create, get details, update, archive.

\- /orders: my orders, order details, create demo order.

\- /returns: create, my returns, seller returns, details, assess, record decision, update status, timeline.

\- /decision: evaluate and AI-assisted classify.

\- /recovery: create, seller records, update status, summary.

\- /analytics: overview, return reasons, product returns, recovery, interventions.



Define the HTTP method, request body, response format, validation, authorization and error codes for each endpoint. Check ownership and permissions in the backend. Do not trust IDs, roles, prices or eligibility claims supplied by the client.



SELLER ANALYTICS:

Display total return requests, return rate by product, top reasons, successful interventions, recovery-route distribution, products repaired, resold, donated and recycled, average decision time, and estimated net operational savings. Clearly distinguish estimates from actual measured values. Calculate return prevention only from verified successful resolutions that did not subsequently proceed to a return. Never count merely accepted suggestions as prevented returns.



ENVIRONMENTAL ANALYTICS:

Provide a later-stage module to estimate waste avoided and emissions impact. Use documented, category-specific assumptions and transparent calculation methods. Do not present unsupported estimates as scientifically measured results.



SECURITY:

\- Hash passwords with bcryptjs.

\- Secure JWT handling and expiration.

\- Role-based access control.

\- Verify buyer and seller ownership.

\- Validate and sanitize input.

\- Rate-limit authentication and sensitive endpoints.

\- Protect file uploads with file type and size validation.

\- Keep API keys and credentials in environment variables.

\- Add CORS and security headers.

\- Avoid logging passwords, tokens or sensitive user data.

\- Record consequential seller decisions in an audit trail.



UI/UX DIRECTION:

Create a polished, modern, trustworthy e-commerce sustainability product. Avoid generic AI SaaS styling, excessive gradients, neon colours and unnecessary glassmorphism. Use a warm neutral palette with ivory/off-white backgrounds, deep forest green or muted sage accents, charcoal text and restrained earthy highlights. Use clean typography, strong visual hierarchy, consistent spacing, subtle borders, attractive cards, responsive layouts and accessible controls. The buyer experience should be simple and reassuring. The seller dashboard should be information-dense but readable. Use realistic demo data, empty states, loading states, error states, confirmation dialogs and responsive mobile layouts. Do not use fake charts or misleading metrics.



PROJECT STRUCTURE:

Return-Rescue/

&#x20; client/src/components, pages, services, context, hooks, utils

&#x20; server/src/config, models, controllers, routes, middleware, services, validators, utils, seeds

&#x20; docs/architecture.md, docs/api-documentation.md, docs/decision-rules.md

&#x20; README.md



DEVELOPMENT ROADMAP:

Phase 1: Project setup, React frontend, Express server, MongoDB connection and UI skeleton.

Phase 2: User authentication, JWT and role-based access control.

Phase 3: Product, order and return management; image upload; 7-day server-side eligibility.

Phase 4: Deterministic decision engine, buyer alternatives, seller review, six recovery routes and timeline.

Phase 5: Gemini integration, AI validation, fallbacks and audit records.

Phase 6: Seller analytics, intervention measurement and recovery statistics.

Phase 7: Testing, security review, deployment, documentation and GitHub README.



TESTING REQUIREMENTS:

Test successful and expired returns, exact eligibility boundaries, unauthorized access, wrong ownership, duplicate requests, all six routes, exchange unavailability, failed troubleshooting, invalid AI JSON, Gemini downtime, invalid uploads, seller review, failed recovery and analytics calculations. Include unit tests for decision rules and integration tests for APIs.



IMPORTANT DEVELOPMENT INSTRUCTIONS:

1\. I am a beginner and want to learn while building. Explain concepts in simple English and use exact Windows PowerShell and VS Code instructions.

2\. Do not generate the entire project in one response.

3\. Begin by reviewing this specification and identifying missing requirements, technical risks and reasonable MVP simplifications.

4\. Propose the final folder structure and architecture.

5\. Then give me Phase 1 only, with exact commands and complete code for each file.

6\. Tell me exactly where to create each file and where to paste the code.

7\. Explain important code blocks and why they exist.

8\. After each milestone, give me commands to run and a checklist of expected results.

9\. Wait for me to confirm that a milestone works before moving to the next phase.

10\. Never assume a command succeeded. Ask me to share errors and help debug them.

11\. Use maintainable code, proper naming, error handling and security practices. Avoid unnecessary dependencies and overengineering.

12\. Do not replace working code or rewrite entire modules unnecessarily when making changes.

13\. Keep the project runnable after every phase.

14\. Create meaningful Git commits and update documentation as the project progresses.

15\. Never fabricate performance metrics or claim real-world impact from simulated data.



FIRST TASK: Analyze the project and give me the recommended MVP scope, final architecture, folder structure, initial setup commands for Windows 11 PowerShell, and Phase 1 implementation. Do not start Phase 2 until I confirm Phase 1 is working.

