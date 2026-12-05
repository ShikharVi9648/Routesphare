import express, { type NextFunction, type Request, type Response } from 'express';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import helmet from 'helmet';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool, query } from './db.js';
import { createLabelSandbox, geocodeSandbox } from './integrations.js';

const roles = ['dispatcher', 'driver', 'warehouse_operator', 'customer', 'fleet_admin'] as const;
type Role = typeof roles[number];
type Claims = { sub: string; role: Role };
declare global { namespace Express { interface Request { user?: Claims; requestId?: string } } }
const secret = () => process.env.JWT_SECRET ?? 'local-only-secret-change-me';
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) throw new Error('JWT_SECRET is required in production');
const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000' }));
app.use(express.json({ limit: '128kb' }));
app.use((req, res, next) => {
  req.requestId = req.header('x-request-id')?.slice(0, 100) || randomUUID();
  res.setHeader('x-request-id', req.requestId);
  next();
});

const asyncRoute = (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };
const auth = (req: Request, res: Response, next: NextFunction) => {
  const token = req.header('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: { code: 'unauthorized', message: 'Sign-in required' }, requestId: req.requestId });
  try { req.user = jwt.verify(token, secret()) as Claims; next(); }
  catch { return res.status(401).json({ error: { code: 'unauthorized', message: 'Session is invalid or expired' }, requestId: req.requestId }); }
};
const allow = (...allowed: Role[]) => (req: Request, res: Response, next: NextFunction) => {
  if (!req.user || !allowed.includes(req.user.role)) return res.status(403).json({ error: { code: 'forbidden', message: 'You do not have access to this resource' }, requestId: req.requestId });
  next();
};

app.get('/health/live', (_req, res) => res.json({ status: 'ok' }));
app.get('/health/ready', asyncRoute(async (_req, res) => {
  await query('SELECT 1');
  res.json({ status: 'ready', dependencies: { postgres: 'ok' } });
}));
app.get('/docs/openapi.yaml', (_req,res) => res.type('text/yaml').send(readFileSync(new URL('../openapi.yaml',import.meta.url),'utf8')));
app.get('/api/v1/openapi.json', (_req, res) => res.json({ openapi: '3.1.0', info: { title: 'RouteSphere API', version: '1.0.0' }, servers: [{ url: '/api/v1' }], paths: { '/shipments': { get: { summary: 'List visible shipments', security: [{ bearerAuth: [] }] }, post: { summary: 'Create a shipment', security: [{ bearerAuth: [] }] } }, '/shipments/{id}': { get: { summary: 'Read a shipment visible to the caller', security: [{ bearerAuth: [] }] } }, '/shipments/{id}/events': { get: { summary: 'Read shipment event history', security: [{ bearerAuth: [] }] }, post: { summary: 'Record a valid status transition', security: [{ bearerAuth: [] }] } }, '/shipments/{id}/location': { get: { summary: 'Read latest authorized GPS position', security: [{ bearerAuth: [] }] }, post: { summary: 'Submit an idempotent GPS position', security: [{ bearerAuth: [] }] } }, '/shipments/{id}/proof': { post: { summary: 'Record delivery proof', security: [{ bearerAuth: [] }] } }, '/shipments/{id}/label': { post: { summary: 'Create a sandbox label reference', security: [{ bearerAuth: [] }] } }, '/routes/dispatch': { post: { summary: 'Create a capacity checked dispatch plan', security: [{ bearerAuth: [] }] } }, '/fleet/vehicles': { get: { summary: 'List vehicles and maintenance summary', security: [{ bearerAuth: [] }] } }, '/fleet/vehicles/{id}/maintenance': { post: { summary: 'Schedule vehicle maintenance', security: [{ bearerAuth: [] }] } }, '/integrations/geocode': { get: { summary: 'Lookup a sandbox address fixture', security: [{ bearerAuth: [] }] } } }, components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } } }));
app.get('/docs', (_req,res) => res.type('html').send(`<!doctype html><html><head><meta charset="utf-8"><title>RouteSphere API</title><style>body{font:16px system-ui;max-width:900px;margin:40px auto;padding:0 20px;color:#183047}code{background:#f1f4f7;padding:4px 7px;border-radius:4px}li{margin:12px 0}</style></head><body><h1>RouteSphere API v1</h1><p>Complete API contract: <a href="/docs/openapi.yaml">OpenAPI YAML</a>. Machine-readable summary: <a href="/api/v1/openapi.json">OpenAPI JSON</a>. Send a Bearer token from the local-only demo session endpoint.</p><ul><li><code>POST /api/v1/dev/session</code> — local demo persona (disabled in production)</li><li><code>GET, POST /api/v1/shipments</code> — list and create shipments</li><li><code>GET /api/v1/shipments/:id</code> — read an authorized shipment</li><li><code>POST /api/v1/routes/dispatch</code> — capacity-checked transactional dispatch</li><li><code>POST /api/v1/shipments/:id/events</code> — status transition with idempotency</li><li><code>GET /api/v1/shipments/:id/events</code> — shipment event history</li><li><code>GET, POST /api/v1/shipments/:id/location</code> — scoped GPS tracking</li><li><code>POST /api/v1/shipments/:id/proof</code> — delivery proof</li><li><code>GET /api/v1/fleet/vehicles</code> and <code>POST /api/v1/fleet/vehicles/:id/maintenance</code> — fleet operations</li></ul><p>This training API uses synthetic demo data and is not production authentication.</p></body></html>`));

app.post('/api/v1/dev/session', asyncRoute(async (req, res) => {
  if (process.env.NODE_ENV === 'production') return res.status(404).json({ error: { code: 'not_found', message: 'Not found' }, requestId: req.requestId });
  const parsed = z.object({ role: z.enum(roles) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'validation_error', message: 'Choose a valid demo role' }, requestId: req.requestId });
  const user = await query<{id:string;role:Role}>('SELECT id, role FROM app_users WHERE role = $1 AND active = true ORDER BY created_at LIMIT 1', [parsed.data.role]);
  if (!user.rows[0]) return res.status(404).json({ error: { code: 'demo_user_missing', message: 'Run the seed script first' }, requestId: req.requestId });
  res.json({ accessToken: jwt.sign({ sub: user.rows[0].id, role: user.rows[0].role }, secret(), { expiresIn: '1h' }), tokenType: 'Bearer', expiresIn: 3600 });
}));

const address = z.object({ label: z.string().trim().min(2).max(160), latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) });
const createShipment = z.object({ customerId: z.string().uuid(), origin: address, destination: address, weightKg: z.number().positive().max(50000), deliveryBefore: z.string().datetime().optional() });
app.get('/api/v1/shipments', auth, asyncRoute(async (req, res) => {
  const page = Math.max(1, Math.min(10000, Number(req.query.page) || 1));
  const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 25));
  const status = z.enum(['created','planned','assigned','picked_up','in_transit','delivered','failed','cancelled']).optional().safeParse(req.query.status);
  if (!status.success) return res.status(400).json({ error: { code: 'validation_error', message: 'Invalid shipment status filter' }, requestId: req.requestId });
  const customerOnly = req.user!.role === 'customer';
  const driverOnly = req.user!.role === 'driver';
  const result = await query('SELECT s.id, s.tracking_code, s.status, s.origin, s.destination, s.weight_kg, s.delivery_before, s.created_at FROM shipments s WHERE ($1::uuid IS NULL OR s.customer_id = $1) AND ($2::uuid IS NULL OR EXISTS (SELECT 1 FROM route_stops rs JOIN routes r ON r.id=rs.route_id WHERE rs.shipment_id=s.id AND r.driver_id=$2 AND r.status IN (\'planned\',\'active\'))) AND ($3::shipment_status IS NULL OR s.status = $3) ORDER BY s.created_at DESC LIMIT $4 OFFSET $5', [customerOnly ? req.user!.sub : null, driverOnly ? req.user!.sub : null, status.data ?? null, limit, (page - 1) * limit]);
  res.json({ data: result.rows, page, limit });
}));
app.post('/api/v1/shipments', auth, allow('dispatcher','warehouse_operator','fleet_admin'), asyncRoute(async (req, res) => {
  const parsed = createShipment.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'validation_error', message: 'Shipment details are invalid', fields: parsed.error.issues.map(i => ({ field: i.path.join('.'), message: i.message })) }, requestId: req.requestId });
  const trackingCode = `RS-${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`;
  const result = await query('INSERT INTO shipments(tracking_code, customer_id, origin, destination, weight_kg, delivery_before) SELECT $1,id,$3,$4,$5,$6 FROM app_users WHERE id=$2 AND role=\'customer\' AND active=true RETURNING id, tracking_code, status, origin, destination, weight_kg, delivery_before, created_at', [trackingCode, parsed.data.customerId, parsed.data.origin, parsed.data.destination, parsed.data.weightKg, parsed.data.deliveryBefore ?? null]);
  if (!result.rowCount) return res.status(400).json({error:{code:'invalid_customer',message:'Choose an active customer account'},requestId:req.requestId});
  res.status(201).json({ data: result.rows[0] });
}));
app.get('/api/v1/shipments/:id', auth, asyncRoute(async (req, res) => {
  const result = await query('SELECT id, tracking_code, status, origin, destination, weight_kg, delivery_before, created_at FROM shipments WHERE id = $1 AND ($2::uuid IS NULL OR customer_id = $2)', [req.params.id, req.user!.role === 'customer' ? req.user!.sub : null]);
  if (!result.rows[0]) return res.status(404).json({ error: { code: 'not_found', message: 'Shipment not found' }, requestId: req.requestId });
  if (req.user!.role === 'driver') {
    const assigned = await query("SELECT 1 FROM routes r JOIN route_stops rs ON rs.route_id=r.id WHERE rs.shipment_id=$1 AND r.driver_id=$2 AND r.status IN ('planned','active')",[req.params.id,req.user!.sub]);
    if (!assigned.rowCount) return res.status(404).json({error:{code:'not_found',message:'Shipment not found'},requestId:req.requestId});
  }
  res.json({ data: result.rows[0] });
}));

app.post('/api/v1/shipments/:id/events', auth, allow('driver','dispatcher','warehouse_operator','fleet_admin'), asyncRoute(async (req, res) => {
  const body = z.object({ eventId: z.string().min(8).max(120), status: z.enum(['picked_up','in_transit','delivered','failed']), occurredAt: z.string().datetime(), latitude: z.number().min(-90).max(90).optional(), longitude: z.number().min(-180).max(180).optional() }).refine(v => (v.latitude === undefined) === (v.longitude === undefined), 'Latitude and longitude must be supplied together').safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: { code: 'validation_error', message: 'Event details are invalid' }, requestId: req.requestId });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query('SELECT id,status FROM shipments WHERE id=$1 FOR UPDATE', [req.params.id]);
    const shipment = found.rows[0];
    if (!shipment) { await client.query('ROLLBACK'); return res.status(404).json({ error: { code: 'not_found', message: 'Shipment not found' }, requestId: req.requestId }); }
    if (req.user!.role === 'driver') {
      const assigned = await client.query('SELECT 1 FROM routes r JOIN route_stops rs ON rs.route_id=r.id WHERE rs.shipment_id=$1 AND r.driver_id=$2 AND r.status IN (\'planned\',\'active\')', [req.params.id, req.user!.sub]);
      if (!assigned.rowCount) { await client.query('ROLLBACK'); return res.status(403).json({ error: { code: 'forbidden', message: 'Shipment is not assigned to this driver' }, requestId: req.requestId }); }
    }
    const priorEvent = await client.query('SELECT shipment_id FROM shipment_events WHERE idempotency_key=$1',[body.data.eventId]);
    if (priorEvent.rows[0]) {
      await client.query('COMMIT');
      return res.status(priorEvent.rows[0].shipment_id === req.params.id ? 200 : 409).json(priorEvent.rows[0].shipment_id === req.params.id ? {accepted:true,duplicate:true} : {error:{code:'idempotency_conflict',message:'Event ID was already used for another shipment'},requestId:req.requestId});
    }
    const latest = await client.query('SELECT max(occurred_at) AS occurred_at FROM shipment_events WHERE shipment_id=$1',[req.params.id]);
    const stale = latest.rows[0]?.occurred_at && new Date(body.data.occurredAt) < new Date(latest.rows[0].occurred_at);
    const transitions: Record<string,string[]> = { created:['planned','cancelled'], planned:['assigned','cancelled'], assigned:['picked_up','cancelled'], picked_up:['in_transit','failed'], in_transit:['delivered','failed'], failed:['in_transit'], delivered:[], cancelled:[] };
    if (!stale && !transitions[shipment.status]?.includes(body.data.status)) { await client.query('ROLLBACK'); return res.status(409).json({ error: { code: 'invalid_transition', message: `Cannot move shipment from ${shipment.status} to ${body.data.status}` }, requestId: req.requestId }); }
    const event = await client.query('INSERT INTO shipment_events(shipment_id,event_key,status,occurred_at,latitude,longitude,idempotency_key) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(idempotency_key) DO NOTHING RETURNING id', [req.params.id, body.data.eventId, body.data.status, body.data.occurredAt, body.data.latitude ?? null, body.data.longitude ?? null, body.data.eventId]);
    if (!event.rowCount) { await client.query('COMMIT'); return res.status(200).json({ accepted: true, duplicate: true }); }
    if (!stale) {
      await client.query('UPDATE shipments SET status=$2,updated_at=now() WHERE id=$1', [req.params.id, body.data.status]);
      await client.query("UPDATE routes r SET status=CASE WHEN $2='delivered' AND NOT EXISTS (SELECT 1 FROM route_stops rs JOIN shipments s ON s.id=rs.shipment_id WHERE rs.route_id=r.id AND s.status<>'delivered') THEN 'completed' WHEN r.status='planned' AND $2 IN ('picked_up','in_transit') THEN 'active' ELSE r.status END WHERE r.id IN (SELECT route_id FROM route_stops WHERE shipment_id=$1)",[req.params.id,body.data.status]);
      await client.query("INSERT INTO outbox_jobs(job_key,job_type,payload) VALUES($1,'shipment.status.changed',$2) ON CONFLICT(job_key) DO NOTHING", [`shipment:${req.params.id}:status:${body.data.eventId}`, { shipmentId:req.params.id, status:body.data.status }]);
    }
    await client.query('COMMIT');
    res.status(202).json({ accepted: true, duplicate: false, stale: Boolean(stale) });
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}));

app.post('/api/v1/routes/dispatch', auth, allow('dispatcher','fleet_admin'), asyncRoute(async (req, res) => {
  const body = z.object({ vehicleId: z.string().uuid(), driverId: z.string().uuid(), shipmentIds: z.array(z.string().uuid()).min(1).max(30), serviceDate: z.string().date() }).refine(v => new Set(v.shipmentIds).size === v.shipmentIds.length, 'Shipment IDs must be unique').safeParse(req.body);
  if (!body.success) return res.status(400).json({error:{code:'validation_error',message:'Dispatch plan is invalid'},requestId:req.requestId});
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const vehicle = await client.query('SELECT id,capacity_kg,active FROM vehicles WHERE id=$1 FOR UPDATE',[body.data.vehicleId]);
    const driver = await client.query("SELECT id FROM app_users WHERE id=$1 AND role='driver' AND active=true FOR UPDATE",[body.data.driverId]);
    if (!vehicle.rows[0] || !vehicle.rows[0].active || !driver.rowCount) { await client.query('ROLLBACK'); return res.status(400).json({error:{code:'invalid_resource',message:'Active vehicle and driver are required'},requestId:req.requestId}); }
    const openRoute = await client.query("SELECT id FROM routes WHERE (driver_id=$1 OR vehicle_id=$2) AND service_date=$3 AND status IN ('planned','active') FOR UPDATE",[body.data.driverId,body.data.vehicleId,body.data.serviceDate]);
    if (openRoute.rowCount) { await client.query('ROLLBACK'); return res.status(409).json({error:{code:'resource_unavailable',message:'Driver or vehicle already has an open route on this date'},requestId:req.requestId}); }
    const shipments = await client.query('SELECT id,status,weight_kg FROM shipments WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[body.data.shipmentIds]);
    if (shipments.rowCount !== body.data.shipmentIds.length || shipments.rows.some(s=>!['created','planned'].includes(s.status))) { await client.query('ROLLBACK'); return res.status(409).json({error:{code:'shipment_unavailable',message:'Every shipment must exist and be ready for dispatch'},requestId:req.requestId}); }
    const totalWeight = shipments.rows.reduce((sum,s)=>sum+Number(s.weight_kg),0);
    if (totalWeight > Number(vehicle.rows[0].capacity_kg)) { await client.query('ROLLBACK'); return res.status(409).json({error:{code:'capacity_exceeded',message:'Selected shipments exceed vehicle capacity'},requestId:req.requestId}); }
    const route = await client.query('INSERT INTO routes(vehicle_id,driver_id,service_date,status) VALUES($1,$2,$3,\'planned\') RETURNING id,vehicle_id,driver_id,service_date,status',[body.data.vehicleId,body.data.driverId,body.data.serviceDate]);
    for (const [index, shipmentId] of body.data.shipmentIds.entries()) {
      await client.query('INSERT INTO route_stops(route_id,shipment_id,sequence) VALUES($1,$2,$3)',[route.rows[0].id,shipmentId,index+1]);
      await client.query("UPDATE shipments SET status='assigned',updated_at=now() WHERE id=$1",[shipmentId]);
      const eventKey=`dispatch:${route.rows[0].id}:${shipmentId}`;
      await client.query("INSERT INTO shipment_events(shipment_id,event_key,status,occurred_at,idempotency_key,source) VALUES($1,$2,'assigned',now(),$2,'dispatch')",[shipmentId,eventKey]);
      await client.query("INSERT INTO outbox_jobs(job_key,job_type,payload) VALUES($1,'shipment.status.changed',$2) ON CONFLICT(job_key) DO NOTHING",[`shipment:${shipmentId}:status:${eventKey}`,{shipmentId,status:'assigned'}]);
    }
    await client.query('COMMIT');
    res.status(201).json({data:{...route.rows[0],shipmentCount:body.data.shipmentIds.length,totalWeightKg:totalWeight}});
  } catch(error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}));

app.post('/api/v1/shipments/:id/proof', auth, allow('driver','dispatcher','fleet_admin'), asyncRoute(async (req, res) => {
  const body = z.object({ recipientName: z.string().trim().min(2).max(120), note: z.string().trim().max(500).optional() }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: { code: 'validation_error', message: 'Proof details are invalid' }, requestId: req.requestId });
  const shipment = await query<{id:string;status:string}>('SELECT id,status FROM shipments WHERE id=$1', [req.params.id]);
  if (!shipment.rows[0]) return res.status(404).json({ error: { code: 'not_found', message: 'Shipment not found' }, requestId: req.requestId });
  if (req.user!.role === 'driver') {
    const assigned=await query("SELECT 1 FROM routes r JOIN route_stops rs ON rs.route_id=r.id WHERE rs.shipment_id=$1 AND r.driver_id=$2",[req.params.id,req.user!.sub]);
    if (!assigned.rowCount) return res.status(404).json({error:{code:'not_found',message:'Shipment not found'},requestId:req.requestId});
  }
  if (shipment.rows[0].status !== 'delivered') return res.status(409).json({ error: { code: 'not_delivered', message: 'Delivery proof can be recorded after delivery only' }, requestId: req.requestId });
  const result = await query('INSERT INTO delivery_proofs(shipment_id,recipient_name,note) VALUES($1,$2,$3) ON CONFLICT(shipment_id) DO UPDATE SET recipient_name=EXCLUDED.recipient_name,note=EXCLUDED.note RETURNING id,shipment_id,recipient_name,note,captured_at', [req.params.id,body.data.recipientName,body.data.note ?? null]);
  res.status(201).json({ data: result.rows[0] });
}));

app.post('/api/v1/shipments/:id/label', auth, allow('dispatcher','warehouse_operator','fleet_admin'), asyncRoute(async (req,res) => {
  const shipment = await query<{id:string;tracking_code:string}>('SELECT id,tracking_code FROM shipments WHERE id=$1',[req.params.id]);
  if (!shipment.rows[0]) return res.status(404).json({error:{code:'not_found',message:'Shipment not found'},requestId:req.requestId});
  const label = createLabelSandbox(shipment.rows[0].tracking_code);
  const saved = await query('INSERT INTO shipping_labels(shipment_id,provider,label_reference,download_url) VALUES($1,$2,$3,$4) ON CONFLICT(shipment_id) DO UPDATE SET shipment_id=EXCLUDED.shipment_id RETURNING id,shipment_id,provider,label_reference,download_url,created_at',[req.params.id,label.provider,label.labelReference,label.downloadUrl]);
  res.status(200).json({data:saved.rows[0],notice:'Sandbox reference only; no carrier label was purchased or produced.'});
}));

app.get('/api/v1/integrations/geocode', auth, allow('dispatcher','warehouse_operator','fleet_admin'), (req,res) => {
  const addressQuery = z.string().trim().min(2).max(160).safeParse(req.query.q);
  if (!addressQuery.success) return res.status(400).json({error:{code:'validation_error',message:'Provide a query between 2 and 160 characters'},requestId:req.requestId});
  const result = geocodeSandbox(addressQuery.data);
  res.json({data:result,notice:'Sandbox fixture provider; coordinates are approximate demonstration data.'});
});

app.get('/api/v1/fleet/vehicles', auth, allow('dispatcher','fleet_admin','warehouse_operator'), asyncRoute(async (_req, res) => {
  const result = await query('SELECT v.id,v.registration,v.capacity_kg,v.active, count(m.id) FILTER (WHERE m.completed_at IS NULL) AS open_maintenance FROM vehicles v LEFT JOIN maintenance_records m ON m.vehicle_id=v.id GROUP BY v.id ORDER BY v.registration LIMIT 100');
  res.json({ data: result.rows });
}));
app.post('/api/v1/fleet/vehicles/:id/maintenance', auth, allow('fleet_admin','dispatcher'), asyncRoute(async (req, res) => {
  const body = z.object({ description: z.string().trim().min(5).max(300), dueAt: z.string().datetime().optional() }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: { code: 'validation_error', message: 'Maintenance details are invalid' }, requestId: req.requestId });
  const result = await query('INSERT INTO maintenance_records(vehicle_id,description,due_at) SELECT id,$2,$3 FROM vehicles WHERE id=$1 RETURNING id,vehicle_id,description,due_at,completed_at', [req.params.id,body.data.description,body.data.dueAt ?? null]);
  if (!result.rowCount) return res.status(404).json({ error: { code: 'not_found', message: 'Vehicle not found' }, requestId: req.requestId });
  res.status(201).json({ data: result.rows[0] });
}));

app.get('/api/v1/drivers', auth, allow('dispatcher','fleet_admin','warehouse_operator'), asyncRoute(async (_req, res) => {
  const result = await query('SELECT id, email, full_name, role, created_at FROM users WHERE role=$1 ORDER BY full_name LIMIT 100', ['driver']);
  res.json({ data: result.rows });
}));

app.post('/api/v1/drivers', auth, allow('fleet_admin','dispatcher'), asyncRoute(async (req, res) => {
  const body = z.object({ email: z.string().email(), fullName: z.string().trim().min(2).max(120) }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: { code: 'validation_error', message: 'Driver details are invalid' }, requestId: req.requestId });
  const result = await query('INSERT INTO users(email, full_name, role) VALUES($1, $2, $3) RETURNING id, email, full_name, role, created_at', [body.data.email, body.data.fullName, 'driver']);
  res.status(201).json({ data: result.rows[0] });
}));

app.post('/api/v1/routes/optimize', auth, allow('dispatcher','fleet_admin'), asyncRoute(async (req, res) => {
  const optimizerUrl = process.env.OPTIMIZER_SERVICE_URL || 'http://127.0.0.1:8002';
  const upstream = await fetch(`${optimizerUrl}/optimize`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(req.body)
  });
  const payload = await upstream.json().catch(() => ({ error: 'Optimizer unavailable' }));
  if (!upstream.ok) return res.status(upstream.status).json({ error: { code: 'optimizer_error', message: payload.detail || 'Route optimization failed' }, requestId: req.requestId });
  res.json({ data: payload });
}));

app.get('/api/v1/shipments/:id/events', auth, asyncRoute(async (req,res) => {
  const visible = await query('SELECT id FROM shipments WHERE id=$1 AND ($2::uuid IS NULL OR customer_id=$2)',[req.params.id,req.user!.role==='customer'?req.user!.sub:null]);
  if (!visible.rowCount) return res.status(404).json({error:{code:'not_found',message:'Shipment not found'},requestId:req.requestId});
  if (req.user!.role === 'driver') {
    const assigned = await query("SELECT 1 FROM routes r JOIN route_stops rs ON rs.route_id=r.id WHERE rs.shipment_id=$1 AND r.driver_id=$2 AND r.status IN ('planned','active')",[req.params.id,req.user!.sub]);
    if (!assigned.rowCount) return res.status(404).json({error:{code:'not_found',message:'Shipment not found'},requestId:req.requestId});
  }
  const result = await query('SELECT event_key,status,occurred_at,received_at,latitude,longitude FROM shipment_events WHERE shipment_id=$1 ORDER BY occurred_at DESC,received_at DESC LIMIT 100',[req.params.id]);
  res.json({data:result.rows});
}));

app.get('/api/v1/shipments/:id/location', auth, allow('customer','driver','dispatcher','fleet_admin'), asyncRoute(async (req,res) => {
  const shipment = await query('SELECT id FROM shipments WHERE id=$1 AND ($2::uuid IS NULL OR customer_id=$2)',[req.params.id,req.user!.role==='customer'?req.user!.sub:null]);
  if (!shipment.rowCount) return res.status(404).json({error:{code:'not_found',message:'Shipment not found'},requestId:req.requestId});
  if (req.user!.role === 'driver') {
    const assigned = await query("SELECT 1 FROM routes r JOIN route_stops rs ON rs.route_id=r.id WHERE rs.shipment_id=$1 AND r.driver_id=$2 AND r.status IN ('planned','active')",[req.params.id,req.user!.sub]);
    if (!assigned.rowCount) return res.status(404).json({error:{code:'not_found',message:'Shipment not found'},requestId:req.requestId});
  }
  try {
    const response = await fetch(`${process.env.TRACKING_URL || 'http://localhost:8001'}/v1/shipments/${req.params.id}/latest`, {headers:{'X-Tracking-Key':process.env.TRACKING_API_KEY || ''},signal:AbortSignal.timeout(2500)});
    if (response.status === 404) return res.status(404).json({error:{code:'location_not_found',message:'No location is available yet'},requestId:req.requestId});
    if (!response.ok) throw new Error('tracking dependency failure');
    res.json({data:await response.json()});
  } catch { res.status(503).json({error:{code:'tracking_unavailable',message:'Live location is temporarily unavailable'},requestId:req.requestId}); }
}));

app.get('/api/v1/shipments/:id/eta', auth, allow('customer','driver','dispatcher','fleet_admin'), asyncRoute(async (req,res) => {
  const shipment = await query('SELECT id FROM shipments WHERE id=$1 AND ($2::uuid IS NULL OR customer_id=$2)',[req.params.id,req.user!.role==='customer'?req.user!.sub:null]);
  if (!shipment.rowCount) return res.status(404).json({error:{code:'not_found',message:'Shipment not found'},requestId:req.requestId});
  if (req.user!.role === 'driver') {
    const assigned = await query("SELECT 1 FROM routes r JOIN route_stops rs ON rs.route_id=r.id WHERE rs.shipment_id=$1 AND r.driver_id=$2 AND r.status IN ('planned','active')",[req.params.id,req.user!.sub]);
    if (!assigned.rowCount) return res.status(404).json({error:{code:'not_found',message:'Shipment not found'},requestId:req.requestId});
  }
  try {
    const response=await fetch(`${process.env.TRACKING_URL || 'http://localhost:8001'}/v1/shipments/${req.params.id}/eta`,{headers:{'X-Tracking-Key':process.env.TRACKING_API_KEY || ''},signal:AbortSignal.timeout(2500)});
    if (response.status === 404) return res.status(404).json({error:{code:'eta_not_found',message:'An ETA is not available yet'},requestId:req.requestId});
    if (!response.ok) throw new Error('tracking dependency failure');
    res.json({data:await response.json()});
  } catch { res.status(503).json({error:{code:'tracking_unavailable',message:'ETA is temporarily unavailable'},requestId:req.requestId}); }
}));

app.post('/api/v1/shipments/:id/location', auth, allow('driver','dispatcher','fleet_admin'), asyncRoute(async (req,res) => {
  const body = z.object({eventId:z.string().min(8).max(120),occurredAt:z.string().datetime(),latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180),speedKph:z.number().min(0).max(250)}).safeParse(req.body);
  if (!body.success) return res.status(400).json({error:{code:'validation_error',message:'Location details are invalid'},requestId:req.requestId});
  const shipment = await query('SELECT id FROM shipments WHERE id=$1',[req.params.id]);
  if (!shipment.rowCount) return res.status(404).json({error:{code:'not_found',message:'Shipment not found'},requestId:req.requestId});
  if (req.user!.role === 'driver') {
    const assigned = await query("SELECT 1 FROM routes r JOIN route_stops rs ON rs.route_id=r.id WHERE rs.shipment_id=$1 AND r.driver_id=$2 AND r.status IN ('planned','active')",[req.params.id,req.user!.sub]);
    if (!assigned.rowCount) return res.status(404).json({error:{code:'not_found',message:'Shipment not found'},requestId:req.requestId});
  }
  try {
    const response=await fetch(`${process.env.TRACKING_URL || 'http://localhost:8001'}/v1/events`,{method:'POST',headers:{'content-type':'application/json','X-Tracking-Key':process.env.TRACKING_API_KEY || '','Idempotency-Key':body.data.eventId},body:JSON.stringify({shipment_id:req.params.id,event_id:body.data.eventId,occurred_at:body.data.occurredAt,latitude:body.data.latitude,longitude:body.data.longitude,speed_kph:body.data.speedKph}),signal:AbortSignal.timeout(3000)});
    const result=await response.json();
    res.status(response.status).json(result);
  } catch { res.status(503).json({error:{code:'tracking_unavailable',message:'Location could not be recorded; retry with the same event ID'},requestId:req.requestId}); }
}));

app.use((_req, res) => res.status(404).json({ error: { code: 'not_found', message: 'Route not found' } }));
app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
  console.error(JSON.stringify({ level: 'error', requestId: req.requestId, message: error instanceof Error ? error.message : 'Unknown error' }));
  res.status(500).json({ error: { code: 'internal_error', message: 'An unexpected error occurred' }, requestId: req.requestId });
});

export { app, pool };
