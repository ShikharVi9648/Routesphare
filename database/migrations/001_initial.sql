CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE user_role AS ENUM ('dispatcher', 'driver', 'warehouse_operator', 'customer', 'fleet_admin');
CREATE TYPE shipment_status AS ENUM ('created', 'planned', 'assigned', 'picked_up', 'in_transit', 'delivered', 'failed', 'cancelled');

CREATE TABLE app_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role user_role NOT NULL,
  display_name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration text NOT NULL UNIQUE,
  capacity_kg numeric(10,2) NOT NULL CHECK (capacity_kg > 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_code text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES app_users(id),
  status shipment_status NOT NULL DEFAULT 'created',
  origin jsonb NOT NULL,
  destination jsonb NOT NULL,
  weight_kg numeric(10,2) NOT NULL CHECK (weight_kg > 0),
  delivery_before timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shipments_status_created_idx ON shipments(status, created_at DESC);
CREATE INDEX shipments_customer_created_idx ON shipments(customer_id, created_at DESC);
CREATE INDEX shipments_delivery_due_idx ON shipments(delivery_before) WHERE delivery_before IS NOT NULL AND status NOT IN ('delivered','failed','cancelled');

CREATE TABLE routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  driver_id uuid NOT NULL REFERENCES app_users(id),
  service_date date NOT NULL,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE route_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  shipment_id uuid NOT NULL REFERENCES shipments(id),
  sequence integer NOT NULL CHECK (sequence > 0),
  eta timestamptz,
  arrived_at timestamptz,
  UNIQUE(route_id, sequence),
  UNIQUE(route_id, shipment_id)
);
CREATE TABLE shipment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES shipments(id),
  event_key text NOT NULL,
  status shipment_status NOT NULL,
  occurred_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  latitude numeric(9,6),
  longitude numeric(9,6),
  speed_kph numeric(6,2) CHECK (speed_kph IS NULL OR speed_kph BETWEEN 0 AND 250),
  idempotency_key text NOT NULL UNIQUE,
  source text NOT NULL DEFAULT 'api',
  CHECK ((latitude IS NULL AND longitude IS NULL) OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180))
);
CREATE INDEX shipment_events_latest_idx ON shipment_events(shipment_id, occurred_at DESC, received_at DESC);
CREATE TABLE delivery_proofs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL UNIQUE REFERENCES shipments(id),
  recipient_name text NOT NULL,
  note text,
  captured_at timestamptz NOT NULL DEFAULT now(),
  object_key text
);
CREATE TABLE maintenance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  description text NOT NULL,
  due_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE outbox_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_key text NOT NULL UNIQUE,
  job_type text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','succeeded','dead_letter')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX outbox_ready_idx ON outbox_jobs(available_at,created_at) WHERE status IN ('pending','processing');
CREATE TABLE shipping_labels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL UNIQUE REFERENCES shipments(id),
  provider text NOT NULL,
  label_reference text NOT NULL,
  download_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
