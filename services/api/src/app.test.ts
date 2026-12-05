import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { app, pool } from './app.js';
import { query } from './db.js';

vi.mock('./db.js', () => ({
  pool: { end: vi.fn() },
  query: vi.fn()
}));
const mockedQuery = vi.mocked(query);
afterEach(() => { vi.clearAllMocks(); });

describe('RouteSphere API boundary behavior', () => {
  it('rejects invalid demo roles and hides the route in production', async () => {
    const invalid = await request(app).post('/api/v1/dev/session').send({ role: 'root' });
    expect(invalid.status).toBe(400);
    vi.stubEnv('NODE_ENV', 'production');
    const hidden = await request(app).post('/api/v1/dev/session').send({ role: 'dispatcher' });
    expect(hidden.status).toBe(404);
    vi.unstubAllEnvs();
  });

  it('validates shipment payloads before touching storage', async () => {
    vi.stubEnv('JWT_SECRET', 'test-secret-long-enough');
    const jwt = await import('jsonwebtoken');
    const token = jwt.default.sign({ sub: '00000000-0000-4000-8000-000000000001', role: 'dispatcher' }, 'test-secret-long-enough');
    const response = await request(app).post('/api/v1/shipments').set('Authorization', `Bearer ${token}`).send({ weightKg: -4 });
    expect(response.status).toBe(400);
    expect(mockedQuery).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it('requires authentication for shipment reads and returns request correlation IDs', async () => {
    const response = await request(app).get('/api/v1/shipments');
    expect(response.status).toBe(401);
    expect(response.body.requestId).toBeTruthy();
    expect(response.headers['x-request-id']).toBe(response.body.requestId);
  });

  it('keeps customer and driver shipment visibility in the server query', async () => {
    vi.stubEnv('JWT_SECRET', 'test-secret-long-enough');
    mockedQuery.mockResolvedValueOnce({rows:[],rowCount:0} as never);
    const jwt = await import('jsonwebtoken');
    const token = jwt.default.sign({ sub: '00000000-0000-4000-8000-000000000004', role: 'customer' }, 'test-secret-long-enough');
    const response = await request(app).get('/api/v1/shipments').set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(mockedQuery.mock.calls[0]?.[0]).toContain('customer_id');
    expect(mockedQuery.mock.calls[0]?.[1]?.[0]).toBe('00000000-0000-4000-8000-000000000004');
    vi.unstubAllEnvs();
  });
});
