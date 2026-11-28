// Local development Postgres on port 5544 (no Docker / no system install needed).
// Usage: npm run db:local   (keep this terminal open while developing)
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve('.localdb');
const fresh = !existsSync(path.join(dataDir, 'PG_VERSION'));

const db = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'hawa',
  password: 'hawa_local_dev',
  port: 5544,
  persistent: true,
});

if (fresh) await db.initialise();
await db.start();

const client = db.getPgClient();
await client.connect();
for (const name of ['hawa_amber', 'hawa_amber_shadow']) {
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
  if (!rowCount) await client.query(`CREATE DATABASE "${name}"`);
}
await client.end();

console.log('Local Postgres running on localhost:5544 (Ctrl+C to stop)');

const stop = async () => { await db.stop(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
