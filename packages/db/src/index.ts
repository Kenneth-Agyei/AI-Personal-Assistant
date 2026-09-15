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

export async function migrate(): Promise<void> {
  console.log("Migrations placeholder — implement with a migration tool in Sprint 1+.");
}
