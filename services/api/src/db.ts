import pg from 'pg';

const { Pool } = pg;
export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
export async function query<T extends pg.QueryResultRow>(sql: string, values: unknown[] = []) {
  return pool.query<T>(sql, values);
}
