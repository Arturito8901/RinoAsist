import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSchedule, isWithinSchedule, getSchoolDate, getSchoolClock } from "../src/utils/schedule.js";

const TZ = "America/Mexico_City";
// 2026-11-30 es lunes. México (sin horario de verano desde 2022) = UTC-6.
const at = (isoLocal) => new Date(`${isoLocal}-06:00`);

test("interpreta el formato del importador con horas distintas por día", () => {
  const blocks = parseSchedule("Lu 07:00-09:00, Mi 11:00-13:00");
  assert.deepEqual(blocks, [
    { days: [1], start: 7 * 60, end: 9 * 60 },
    { days: [3], start: 11 * 60, end: 13 * 60 },
  ]);
});

test("cada día usa su propio bloque (antes se usaba la primera hora para todos)", () => {
  const schedule = "Lu 07:00-09:00, Mi 11:00-13:00";
  assert.equal(isWithinSchedule(schedule, at("2026-12-02T11:30:00"), TZ), true); // miércoles 11:30
  assert.equal(isWithinSchedule(schedule, at("2026-12-02T07:30:00"), TZ), false); // miércoles 07:30
});

test("'sábado' ya no activa el domingo por contener 'do'", () => {
  const [block] = parseSchedule("Sábado 08:00-10:00");
  assert.deepEqual(block.days, [6]);
});

test("acepta horas de un dígito y días agrupados", () => {
  const [block] = parseSchedule("Lunes y Miércoles 7:00 - 9:00");
  assert.deepEqual(block, { days: [1, 3], start: 420, end: 540 });
});

test("sólo hora de inicio asume clase de 2 horas", () => {
  const [block] = parseSchedule("Vi 16:00");
  assert.equal(block.end, 18 * 60);
});

test("sin horario interpretable se permite", () => {
  assert.equal(isWithinSchedule(null), true);
  assert.equal(isWithinSchedule("Sin horario"), true);
});

test("permite abrir el pase de lista 10 minutos antes", () => {
  const schedule = "Lu 07:00-09:00";
  assert.equal(isWithinSchedule(schedule, at("2026-11-30T06:52:00"), TZ), true);
  assert.equal(isWithinSchedule(schedule, at("2026-11-30T06:45:00"), TZ), false);
  assert.equal(isWithinSchedule(schedule, at("2026-11-30T09:01:00"), TZ), false);
});

test("usa la hora del plantel aunque el servidor esté en UTC", () => {
  // 01:30 UTC del martes = 19:30 del lunes en Ciudad de México
  const utc = new Date("2026-12-01T01:30:00Z");
  assert.deepEqual(getSchoolClock(utc, TZ), { day: 1, minutes: 19 * 60 + 30 });
  assert.equal(getSchoolDate(utc, TZ), "2026-11-30");
  assert.equal(isWithinSchedule("Lu 19:00-21:00", utc, TZ), true);
});
