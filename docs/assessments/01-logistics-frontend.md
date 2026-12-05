# 01 — Logistics frontend

**Objective:** Give dispatchers, drivers, warehouse operators, customers and fleet administrators a responsive view matched to their role.

**Implementation:** `apps/web/src/app/page.tsx` uses the versioned API and local demo persona flow. It provides the dispatcher overview, assigned driver task actions, warehouse queue, customer-owned tracking view, and fleet maintenance summary. The map drawing is illustrative and labeled simulated.

**Run/check:** `npm ci --prefix apps/web && npm run dev --prefix apps/web`; production build: `npm run build --prefix apps/web`.

**Acceptance/evidence:** Verify each persona displays only the API data visible to that role; capture desktop/mobile screenshots and a short driver status update. Build passes. Browser automation, detailed route planning controls, and visual evidence remain outstanding.
