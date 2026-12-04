import pg from 'pg';

// Return DATE columns as 'YYYY-MM-DD' strings (no timezone shifting) and bigint counts as numbers.
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(20, (v) => Number(v));
// TIMESTAMP (no time zone) holds tournament-local game times: keep them as plain 'YYYY-MM-DD HH:MM:SS'.
pg.types.setTypeParser(1114, (v) => v);

// One pool per server instance. Neon's pooled connection string works with pg on Vercel.
const g = globalThis as unknown as { __pool?: pg.Pool };

function pool(): pg.Pool {
  if (!g.__pool) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error('Database is not connected (DATABASE_URL is not set).');
    const local = /localhost|127\.0\.0\.1|\/var\/run/.test(url);
    g.__pool = new pg.Pool({ connectionString: url, max: 5, ssl: local ? false : { rejectUnauthorized: true } });
  }
  return g.__pool;
}

export async function q<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const res = await pool().query(text, params as unknown[]);
  return res.rows as T[];
}

export async function one<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await q<T>(text, params))[0] ?? null;
}

/** Runs fn inside a transaction on a dedicated client. */
export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query('begin');
    const out = await fn(c);
    await c.query('commit');
    return out;
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}
