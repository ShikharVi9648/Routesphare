# 13 — Logistics API documentation

**Objective:** Document shipment lifecycle, location events, routes, ETA, dispatch, proof and webhooks with request/auth/error examples.

**Implementation:** The API guide is at `/docs`; full schema and examples are in `services/api/openapi.yaml`; a Postman collection is in `docs/postman/RouteSphere.postman_collection.json`. FastAPI services publish their own `/docs` schemas.

**Run/check:** The OpenAPI YAML and Postman JSON parse; use the collection against a local stack and validate every request/response against the running services.

**Acceptance/evidence:** Core routes, roles, inputs and failure responses are documented. Live endpoint validation and complete runtime JSON parity remain.
