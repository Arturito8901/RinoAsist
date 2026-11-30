import app from "./app.js";
import { getPool } from "./config/db.js";
import { getJwtSecret } from "./config/security.js";

const PORT = process.env.PORT || 4000;

const start = async () => {
  try {
    // Falla al arrancar (y no en el primer login) si la configuración es insegura.
    getJwtSecret();
    const pool = await getPool();

    const server = app.listen(PORT, () => {
      console.log(`API escuchando en http://localhost:${PORT}`);
    });

    const shutdown = (signal) => {
      console.log(`${signal} recibido, cerrando servidor...`);
      server.close(async () => {
        try {
          await pool?.close();
        } finally {
          process.exit(0);
        }
      });
      setTimeout(() => process.exit(1), 10_000).unref();
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    console.error("No se pudo iniciar el servidor:", error);
    process.exit(1);
  }
};

process.on("unhandledRejection", (reason) => {
  console.error("Promesa rechazada sin manejar:", reason);
});

start();
