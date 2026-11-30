import { test } from "node:test";
import assert from "node:assert/strict";
import { createRateLimiter } from "../src/middlewares/rateLimit.js";
import { validatePasswordPolicy, passwordFingerprint } from "../src/config/security.js";

const fakeRes = () => {
  const res = { statusCode: 200, headers: {}, body: null };
  res.set = (key, value) => {
    res.headers[key] = value;
    return res;
  };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    return res;
  };
  return res;
};

test("el limitador bloquea al superar el máximo y se reinicia con la ventana", () => {
  let clock = 0;
  const limiter = createRateLimiter({ windowMs: 1000, max: 2, now: () => clock });
  const req = { ip: "1.2.3.4" };
  let passed = 0;
  const next = () => passed++;

  limiter(req, fakeRes(), next);
  limiter(req, fakeRes(), next);
  const blocked = fakeRes();
  limiter(req, blocked, next);

  assert.equal(passed, 2);
  assert.equal(blocked.statusCode, 429);
  assert.equal(blocked.headers["Retry-After"], "1");

  clock = 1001;
  limiter(req, fakeRes(), next);
  assert.equal(passed, 3);
});

test("el limitador separa claves distintas", () => {
  const limiter = createRateLimiter({ windowMs: 1000, max: 1 });
  let passed = 0;
  limiter({ ip: "a" }, fakeRes(), () => passed++);
  limiter({ ip: "b" }, fakeRes(), () => passed++);
  assert.equal(passed, 2);
});

test("política de contraseñas igual a la del frontend", () => {
  assert.match(validatePasswordPolicy("abc"), /al menos 6/);
  assert.match(validatePasswordPolicy("abcdefg"), /mayúscula/);
  assert.equal(validatePasswordPolicy("Rino#2026"), null);
});

test("la huella de contraseña cambia cuando cambia el hash", () => {
  assert.notEqual(passwordFingerprint("$2b$10$aaa"), passwordFingerprint("$2b$10$bbb"));
  assert.equal(passwordFingerprint("x").length, 16);
});
