// Aplica en orden los archivos de sql/migrations. Cada migración debe ser idempotente.
// Uso: npm run db:migrate
import sql from "mssql";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env"), quiet: true });

const config = {
  user: process.env.SQL_USER,
  password: process.env.SQL_PASSWORD,
  server: process.env.SQL_SERVER,
  database: process.env.SQL_DATABASE,
  connectionTimeout: 60000,
  options: {
    encrypt: process.env.SQL_ENCRYPT === "true",
    trustServerCertificate: process.env.SQL_TRUST_CERT === "true",
  },
};

const dir = path.join(__dirname, "migrations");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

const pool = await sql.connect(config);
try {
  for (const file of files) {
    const script = fs.readFileSync(path.join(dir, file), "utf8");
    await pool.request().batch(script);
    console.log(`✓ ${file}`);
  }
} finally {
  await pool.close();
}
