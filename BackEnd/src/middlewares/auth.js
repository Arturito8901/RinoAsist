import jwt from "jsonwebtoken";
import { getJwtSecret } from "../config/security.js";

export const authRequired = (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({ message: "Token no proporcionado", code: "TOKEN_MISSING" });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] });

    // Los tokens de recuperación de contraseña no sirven como sesión.
    if (decoded.type && decoded.type !== "session") {
      return res.status(401).json({ message: "Token inválido", code: "TOKEN_INVALID" });
    }

    req.user = decoded;
    return next();
  } catch (error) {
    if (error?.name === "TokenExpiredError") {
      return res.status(401).json({
        message: "Tu sesión ha expirado. Inicia sesión nuevamente.",
        code: "TOKEN_EXPIRED",
      });
    }
    return res.status(401).json({ message: "Token inválido", code: "TOKEN_INVALID" });
  }
};

export const roleRequired =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "No autenticado" });
    }
    if (!roles.includes(req.user.rol)) {
      return res.status(403).json({ message: "Sin permisos suficientes" });
    }
    return next();
  };
