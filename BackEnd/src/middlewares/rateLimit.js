/**
 * Limitador de peticiones en memoria (sin dependencias externas).
 * Suficiente para una sola instancia de App Service; si se escala a varias
 * instancias conviene moverlo a Redis.
 */
export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 10,
  message = "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
  keyGenerator = (req) => req.ip,
  now = () => Date.now(),
} = {}) => {
  const hits = new Map();

  const sweep = setInterval(() => {
    const current = now();
    for (const [key, entry] of hits) {
      if (entry.resetAt <= current) hits.delete(key);
    }
  }, Math.min(windowMs, 60 * 1000));
  sweep.unref?.();

  const middleware = (req, res, next) => {
    const key = keyGenerator(req) || "anon";
    const current = now();
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= current) {
      entry = { count: 0, resetAt: current + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    res.set("RateLimit-Limit", String(max));
    res.set("RateLimit-Remaining", String(remaining));

    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.resetAt - current) / 1000);
      res.set("Retry-After", String(retryAfter));
      return res.status(429).json({ message, retryAfter });
    }

    return next();
  };

  middleware.reset = () => hits.clear();
  return middleware;
};

const emailKey = (req) => {
  const email = String(req.body?.correo || req.body?.currentEmail || "").trim().toLowerCase();
  return `${req.ip}|${email}`;
};

// Intentos de login por IP + correo (frena fuerza bruta sin bloquear a todo un salón que comparte red).
export const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: emailKey,
  message: "Demasiados intentos de inicio de sesión. Espera 15 minutos e inténtalo de nuevo.",
});

// Recuperación de contraseña, vinculación de correo e invitaciones públicas.
export const sensitiveLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo.",
});
