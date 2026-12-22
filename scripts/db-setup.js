// Runs database/01_schema.sql ... 06_seed.sql in order on DATABASE_URL.
// Use on an EMPTY database:  npm run db:setup
// (On Supabase, run the same six files as saved queries in the SQL Editor.)
const fs = require('node:fs');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') });
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');

async function main() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL is missing. Create .env.local from .env.example first.');
  const url = new URL(raw);
  url.searchParams.delete('sslmode');
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  const client = new Client({ connectionString: url.toString(), ssl: local ? false : { rejectUnauthorized: false } });
  await client.connect();
  const dir = path.join(__dirname, '..', 'database');
  const files = fs.readdirSync(dir).filter((f) => /^\d\d_.*\.sql$/.test(f)).sort();
  try {
    for (const f of files) {
      process.stdout.write(`Running ${f} ... `);
      await client.query(fs.readFileSync(path.join(dir, f), 'utf8'));
      console.log('ok');
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('\n' + err.message);
  process.exit(1);
});
