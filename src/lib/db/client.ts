import 'dotenv/config';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type DrizzleDb = NodePgDatabase<typeof schema>;

declare global {
  var __clinicPgPool: Pool | undefined;
  var __clinicDrizzleDb: DrizzleDb | undefined;
}

function createPool(connectionString: string): Pool {
  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
}

export function getDb(): DrizzleDb {
  if (globalThis.__clinicDrizzleDb) {
    return globalThis.__clinicDrizzleDb;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required to connect to PostgreSQL');
  }

  const pool = globalThis.__clinicPgPool ?? createPool(connectionString);
  const db = drizzle({ client: pool, schema });

  globalThis.__clinicPgPool = pool;
  globalThis.__clinicDrizzleDb = db;
  return db;
}

export async function closeDb(): Promise<void> {
  if (globalThis.__clinicPgPool) {
    await globalThis.__clinicPgPool.end();
    globalThis.__clinicPgPool = undefined;
    globalThis.__clinicDrizzleDb = undefined;
  }
}
