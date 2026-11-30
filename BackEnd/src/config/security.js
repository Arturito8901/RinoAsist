import crypto from "crypto";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

export const isProduction = process.env.NODE_ENV === "production";

const INSECURE_SECRETS = new Set(["", "secret", "cambia-este-secreto"]);

let warnedAboutSecret = false;
let devFallbackSecret = null;

/**
 * Devuelve el secreto para firmar JWT.
 * En producción es obligatorio un JWT_SECRET propio (mínimo 32 caracteres):
 * con un secreto por defecto cualquiera podría falsificar tokens de administrador.
 * En desarrollo se genera uno aleatorio por proceso si falta (las sesiones se
 * invalidan al reiniciar el servidor, lo cual es aceptable localmente).
 */
export const getJwtSecret = () => {
  const secret = (process.env.JWT_SECRET || "").trim();
  const isDefault = INSECURE_SECRETS.has(secret);

  if (isDefault && isProduction) {
    throw new Error(
      "JWT_SECRET no está configurado o usa un valor por defecto. Define un valor aleatorio de al menos 32 caracteres en las variables de entorno."
    );
  }

  if ((isDefault || secret.length < 32) && !warnedAboutSecret) {
    warnedAboutSecret = true;
    console.warn(
      "[seguridad] JWT_SECRET ausente o débil (se recomiendan 32+ caracteres). Genera uno con: node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\""
    );
  }

  if (!isDefault) return secret;
  if (!devFallbackSecret) devFallbackSecret = crypto.randomBytes(48).toString("hex");
  return devFallbackSecret;
};

export const getTokenTtlHours = () => {
  const ttl = Number(process.env.TOKEN_TTL_HOURS);
  return Number.isFinite(ttl) && ttl > 0 && ttl <= 72 ? ttl : 8;
};

/**
 * Misma política que validan Register.jsx y ResetPassword.jsx en el frontend:
 * mínimo 6 caracteres con mayúscula, número y carácter especial.
 */
export const validatePasswordPolicy = (password) => {
  if (typeof password !== "string" || password.length < 6) {
    return "La contraseña debe tener al menos 6 caracteres.";
  }
  if (password.length > 128) {
    return "La contraseña no puede superar los 128 caracteres.";
  }
  if (!/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return "La contraseña debe incluir al menos una mayúscula, un número y un carácter especial.";
  }
  return null;
};

/**
 * Huella corta del hash de contraseña actual. Se incluye en los tokens de
 * recuperación para que dejen de ser válidos en cuanto la contraseña cambia
 * (así cada enlace de recuperación sólo sirve una vez).
 */
export const passwordFingerprint = (passwordHash = "") =>
  crypto.createHash("sha256").update(String(passwordHash)).digest("hex").slice(0, 16);

/**
 * Accesos de soporte del equipo de desarrollo. Desactivados por defecto y
 * nunca disponibles en producción. Para usarlos en local define en .env:
 *   DEV_SUPPORT_LOGIN=true
 *   DEV_SUPPORT_PASSWORD_HASH=<hash bcrypt>
 */
export const getDevSupportLogin = () => {
  if (isProduction || process.env.DEV_SUPPORT_LOGIN !== "true") return null;
  const hash = (process.env.DEV_SUPPORT_PASSWORD_HASH || "").trim();
  if (!/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash)) return null;
  return { hash };
};
