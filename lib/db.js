import pg from 'pg';

const { Pool } = pg;

// Supabase transaction pooler (port 6543) works with plain pg queries.
// We remove sslmode from the URL and set ssl ourselves, because newer pg
// versions treat sslmode=require as "verify the certificate", which fails
// with Supabase's pooler certificate chain.
function makePool() {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.');
  }
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('DATABASE_URL is not a valid URL. URL-encode special characters in the password.');
  }
  url.searchParams.delete('sslmode');
  url.searchParams.delete('pgbouncer');
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);

  const pool = new Pool({
    connectionString: url.toString(),
    ssl: local ? false : { rejectUnauthorized: false },
    max: Number(process.env.PG_POOL_MAX || 3),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
  pool.on('error', (err) => console.error('pg pool error', err.message));
  return pool;
}

// Reuse one pool across hot reloads and warm serverless invocations.
export function getPool() {
  if (!globalThis.__cheatcheckerPool) globalThis.__cheatcheckerPool = makePool();
  return globalThis.__cheatcheckerPool;
}

export function query(text, params) {
  return getPool().query(text, params);
}

// For transactions: const client = await getClient(); ... finally client.release()
export function getClient() {
  return getPool().connect();
}
