// Cabeceras de seguridad básicas para una API JSON (equivalente ligero a helmet).
export const securityHeaders = (req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cache-Control": "no-store",
  });
  if (req.secure) {
    res.set("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
  }
  next();
};

export const notFoundHandler = (req, res) => {
  res.status(404).json({ message: "Ruta no encontrada" });
};

// Manejador final: garantiza que cualquier error responda JSON (nunca HTML con stack trace).
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err?.message === "Origen no permitido") {
    return res.status(403).json({ message: "Origen no permitido por la política CORS" });
  }

  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ message: "El cuerpo de la petición no es JSON válido" });
  }

  if (err?.type === "entity.too.large") {
    return res.status(413).json({ message: "La petición es demasiado grande" });
  }

  if (err?.name === "MulterError") {
    return res.status(400).json({ message: `Error al subir el archivo: ${err.message}` });
  }

  console.error(`[${req.method} ${req.originalUrl}]`, err);
  return res.status(err?.status || 500).json({ message: "Error interno del servidor" });
};
