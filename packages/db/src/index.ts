// Database layer — PostgreSQL connection, migrations, repositories
import { Pool } from "pg";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function connect(): Promise<void> {
  const client = await pool.connect();
  console.log("Database connected");
  client.release();
}

export async function ensureUserTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  console.log("Users table ensured");
}

export async function migrate(): Promise<void> {
  await ensureUserTable();
  console.log("Migrations placeholder — implement with a migration tool in Sprint 1+.");
}
