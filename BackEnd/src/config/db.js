import sql from "mssql";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const requiredEnv = ["SQL_USER", "SQL_PASSWORD", "SQL_SERVER", "SQL_DATABASE"];

const validateConfig = () => {
  const missing = requiredEnv.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(
      `Faltan variables de conexion SQL en BackEnd/.env: ${missing.join(", ")}`
    );
  }
};

const config = {
  user: process.env.SQL_USER,
  password: process.env.SQL_PASSWORD,
  server: process.env.SQL_SERVER,
  database: process.env.SQL_DATABASE,
  // Azure SQL serverless se pausa sola y tarda en despertar más que los 15 s por defecto
  connectionTimeout: Number(process.env.SQL_CONNECT_TIMEOUT_MS) || 60000,
  requestTimeout: Number(process.env.SQL_REQUEST_TIMEOUT_MS) || 30000,
  options: {
    encrypt: process.env.SQL_ENCRYPT === "true",
    trustServerCertificate: process.env.SQL_TRUST_CERT === "true",
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

let pool;

export const getPool = async () => {
  validateConfig();

  if (!pool) {
    pool = new sql.ConnectionPool(config);
    pool.on("error", (err) => {
      console.error("Error en el pool de SQL Server", err);
      pool = null;
    });
    try {
      await pool.connect();
    } catch (error) {
      pool = null;
      throw error;
    }
  } else if (!pool.connected) {
    try {
      await pool.connect();
    } catch (error) {
      pool = null;
      throw error;
    }
  }
  return pool;
};

export const runQuery = async (queryText, params = []) => {
  const poolConn = await getPool();
  const request = poolConn.request();
  params.forEach(({ name, type = sql.NVarChar, value }) => {
    request.input(name, type, value);
  });
  return request.query(queryText);
};

/**
 * Ejecuta varias consultas en una sola transacción: si cualquiera falla se
 * revierten todas, evitando registros a medias (p. ej. un usuario sin perfil).
 *
 *   await withTransaction(async (tx) => {
 *     await tx.query("INSERT ...", [{ name, type, value }]);
 *   });
 */
export const withTransaction = async (work) => {
  const poolConn = await getPool();
  const transaction = new sql.Transaction(poolConn);
  await transaction.begin();

  const tx = {
    query: (queryText, params = []) => {
      const request = new sql.Request(transaction);
      params.forEach(({ name, type = sql.NVarChar, value }) => {
        request.input(name, type, value);
      });
      return request.query(queryText);
    },
  };

  try {
    const result = await work(tx);
    await transaction.commit();
    return result;
  } catch (error) {
    try {
      await transaction.rollback();
    } catch (rollbackError) {
      console.error("Error al revertir la transacción:", rollbackError);
    }
    throw error;
  }
};

export { sql };
