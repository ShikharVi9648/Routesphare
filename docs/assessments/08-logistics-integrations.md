# 08 — Logistics integrations

**Objective:** Isolate maps/geocoding, notifications and carrier labels behind adapters that make provider limits and failures clear.

**Implementation:** `services/api/src/integrations.ts` supplies a fixed geocoder fixture set, deterministic label references and a notification logger. The adapter results explicitly say `sandbox-mock`, do not return a real download URL, and do not contact a provider.

**Run/check:** API tests verify fixture boundaries and deterministic label references. Use `GET /api/v1/integrations/geocode` and `POST /api/v1/shipments/:id/label` with a demo token.

**Acceptance/evidence:** Mock behavior is covered. Real providers, provider-specific timeouts/rate limits, authenticated webhook verification and live API evidence remain intentionally unconfigured.
