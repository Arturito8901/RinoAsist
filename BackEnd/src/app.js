import express from "express";
import cors from "cors";
import morgan from "morgan";
import authRoutes from "./routes/auth.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import attendanceRoutes from "./routes/attendance.routes.js";
import assignmentsRoutes from "./routes/assignments.routes.js";
import docentesRoutes from "./routes/docentes.routes.js";
import alumnosRoutes from "./routes/alumnos.routes.js";
import periodosRoutes from "./routes/periodos.routes.js";
import materiasRoutes from "./routes/materias.routes.js";
import { isProduction } from "./config/security.js";
import { getPool } from "./config/db.js";
import { securityHeaders, notFoundHandler, errorHandler } from "./middlewares/http.js";

const app = express();

const allowedOrigins = [
  !isProduction && "http://localhost:5173",
  !isProduction && "http://127.0.0.1:5173",
  process.env.FRONTEND_URL,
  ...(process.env.CLIENT_ORIGINS?.split(",") || []),
].filter(Boolean).map((origin) => origin.trim().replace(/\/+$/, ""));

export const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) return true;

  if (isProduction) return false;

  try {
    const { hostname, protocol } = new URL(origin);
    return (
      ["http:", "https:"].includes(protocol) &&
      (hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname.endsWith(".devtunnels.ms"))
    );
  } catch {
    return false;
  }
};

// Azure App Service / proxies: necesario para que req.ip y req.secure sean reales
// (lo usa el limitador de intentos de login).
app.set("trust proxy", 1);
app.disable("etag");
app.disable("x-powered-by");

app.use(securityHeaders);
app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Origen no permitido"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Frontend-Origin"],
    exposedHeaders: ["Retry-After", "RateLimit-Remaining"],
    optionsSuccessStatus: 204,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(morgan(isProduction ? "combined" : "dev"));

app.get("/api/health", async (req, res) => {
  const startedAt = Date.now();
  try {
    const pool = await getPool();
    await pool.request().query("SELECT 1 AS ok");
    return res.json({ status: "ok", database: "ok", latencyMs: Date.now() - startedAt });
  } catch {
    return res.status(503).json({ status: "degraded", database: "unreachable" });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/assignments", assignmentsRoutes);
app.use("/api/docentes", docentesRoutes);
app.use("/api/alumnos", alumnosRoutes);
app.use("/api/periodos", periodosRoutes);
app.use("/api/materias", materiasRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
