# Deployment runbook

This runbook describes a production-like deployment. No public host, DNS zone, cloud account, or live provider credentials are configured by this project.

## Before deployment

- Set strong, unique `JWT_SECRET` and `TRACKING_API_KEY` values in the platform secret manager.
- Set a non-default PostgreSQL password and keep the database on a private network. Never expose port 5432 publicly.
- Put the web and API behind an HTTPS reverse proxy. Forward `X-Request-Id`; configure HSTS only after HTTPS works.
- Set `WEB_ORIGIN`, `NEXT_PUBLIC_API_URL`, and `TRACKING_URL` for the final domains/network.
- Replace demo session authentication and sandbox provider adapters before accepting real users, addresses, GPS or payment data.
- Pin image digests, scan dependencies/images and review permissions before a release.

## Start and verify

```sh
cp .env.example .env
# Replace both placeholder secrets before starting.
docker compose up --build -d
docker compose ps
curl -fsS http://localhost:4000/health/ready
curl -fsS http://localhost:8001/health/ready
curl -fsS http://localhost:8002/health/live
```

Open the UI at `http://localhost:3000`, API reference at `http://localhost:4000/docs`, tracking schema at `http://localhost:8001/docs`, and optimizer schema at `http://localhost:8002/docs`. The Compose stack is a local training environment; it does not terminate TLS.

## Backup and restore drill

```sh
docker compose exec -T postgres pg_dump -U routesphere -Fc routesphere > routesphere.dump
createdb -h localhost -p 5432 -U routesphere routesphere_restore
pg_restore -h localhost -p 5432 -U routesphere -d routesphere_restore routesphere.dump
psql -h localhost -p 5432 -U routesphere -d routesphere_restore -c 'SELECT count(*) FROM shipments;'
```

Keep backups encrypted and access-controlled in deployment. Record backup age and restore duration. The commands above are a local learning drill using the Compose database; they are not a managed backup policy.

## Rollback

Keep the previous immutable image tag. For an application rollback, redeploy that tag and inspect `/health/ready`, API errors and outbox backlog. Database migrations must be backward-compatible before rollout; do not automatically roll back a destructive schema migration. Restore a verified backup only under the incident lead's direction.
