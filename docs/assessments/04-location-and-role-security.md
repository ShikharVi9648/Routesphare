# 04 — Location and role security

**Objective:** Enforce dispatcher permissions, driver assignment scope, customer ownership and protected GPS history on the server.

**Implementation:** JWT role middleware and row-level visibility predicates are in `services/api/src/app.ts`. Driver queries join active routes/stops. The tracking service requires `X-Tracking-Key` when configured; production mode fails closed if its key is absent. Local demo sessions do not accept passwords and are disabled in production.

**Run/check:** Start the Compose stack with unique `.env` secrets; test API personas using the Postman collection. API tests check authentication, invalid role, and customer-scoped query parameters.

**Acceptance/evidence:** Add an automated role matrix for every sensitive route, token expiry/revocation review, and a test proving another customer's and another driver's GPS cannot be read. The demo session is not production authentication.
