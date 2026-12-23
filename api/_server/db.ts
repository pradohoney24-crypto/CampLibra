import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { createInitialSnapshot, type DatabaseSnapshot } from './seed.js';

// parents first, so foreign keys are satisfied on insert
const TABLES = [['categories', 'categories'], ['books', 'books'], ['borrowers', 'borrowers'], ['staff', 'staff'],
  ['transactions', 'transactions'], ['transaction_details', 'transactionDetails']] as const;

let pool: pg.Pool;
const columns: Record<string, string> = {};

export async function readDatabase(): Promise<DatabaseSnapshot | null> {
  const out: any = {};
  for (const [table, key] of TABLES) {
    const { rows } = await pool.query(`SELECT * FROM libra.${table} ORDER BY seq`);
    out[key] = rows.map(({ seq, ...row }) => {
      for (const k of ['LostDate', 'LostSettlement', 'Penalty']) if (row[k] === null) delete row[k];
      if (row.Penalty !== undefined) row.Penalty = Number(row.Penalty);
      return row;
    });
  }
  return out.books.length || out.categories.length ? out : null;
}

export async function writeDatabase(data: DatabaseSnapshot): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const [table] of [...TABLES].reverse()) await client.query(`DELETE FROM libra.${table}`);
    for (const [table, key] of TABLES) {
      await client.query(
        `INSERT INTO libra.${table}(${columns[table]}) SELECT ${columns[table]} FROM jsonb_populate_recordset(NULL::libra.${table}, $1)`,
        [JSON.stringify(data[key])]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function openDatabase(): Promise<DatabaseSnapshot> {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing from your .env file.');
  pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(fs.readFileSync(path.resolve(process.cwd(), 'database.sql'), 'utf-8'));
  for (const [table] of TABLES) {
    const { rows } = await pool.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema='libra' AND table_name=$1 AND column_name<>'seq'`, [table]);
    columns[table] = rows.map((r) => `"${r.column_name}"`).join(',');
  }
  const saved = await readDatabase();
  if (saved) return saved;

  // first run: import the old records file if it is there, otherwise sample data
  const file = path.resolve(process.cwd(), '.data', 'camp-libra-db.json');
  const old = fs.existsSync(file);
  const first: DatabaseSnapshot = old ? JSON.parse(fs.readFileSync(file, 'utf-8')) : createInitialSnapshot();
  await writeDatabase(first);
  console.log(old ? 'Imported your old records into PostgreSQL.' : 'Loaded sample data into PostgreSQL.');
  return first;
}
