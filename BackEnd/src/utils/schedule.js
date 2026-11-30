// Utilidades de horario de clases.
// El horario se guarda como texto, p. ej. "Lu 07:00-09:00, Mi 09:00-11:00"
// (formato que genera sql/import_docentes.js), aunque también se toleran
// variantes como "Lunes y Miércoles 7:00 - 9:00".

export const SCHOOL_TIMEZONE = process.env.SCHOOL_TIMEZONE || "America/Mexico_City";

// Minutos de margen para abrir el pase de lista antes de la hora de inicio.
const EARLY_MARGIN_MINUTES = 10;

const DAY_PATTERNS = [
  [1, /\b(lu|lun|lunes)\b/],
  [2, /\b(ma|mar|martes)\b/],
  [3, /\b(mi|mie|mié|miercoles|miércoles)\b/],
  [4, /\b(ju|jue|jueves)\b/],
  [5, /\b(vi|vie|viernes)\b/],
  [6, /\b(sa|sab|sáb|sabado|sábado)\b/],
  [0, /\b(do|dom|domingo)\b/],
];

const normalize = (text) =>
  String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/**
 * Convierte el texto de horario en bloques { days: number[], start, end }
 * con start/end en minutos desde la medianoche. Devuelve [] si no hay
 * información de días u horas utilizable.
 */
export const parseSchedule = (scheduleStr) => {
  if (!scheduleStr) return [];
  const blocks = [];
  let pendingDays = [];

  // Cada bloque separado por coma/punto y coma puede tener sus propios días y horas.
  for (const rawChunk of normalize(scheduleStr).split(/[,;\n]+/)) {
    const chunk = rawChunk.trim();
    if (!chunk) continue;

    // Quita las horas antes de buscar días para que "mi" no coincida dentro de números.
    const withoutTimes = chunk.replace(/\d{1,2}:\d{2}/g, " ");
    const days = DAY_PATTERNS.filter(([, re]) => re.test(withoutTimes)).map(([day]) => day);
    const times = [...chunk.matchAll(/(\d{1,2}):(\d{2})/g)].map(
      (m) => Number(m[1]) * 60 + Number(m[2])
    );

    const effectiveDays = days.length ? [...pendingDays, ...days] : pendingDays;

    if (!times.length) {
      // "Lu, Mi 07:00-09:00": días sin hora heredan la hora del siguiente bloque.
      pendingDays = effectiveDays;
      continue;
    }

    const start = times[0];
    const end = times[1] && times[1] > start ? times[1] : start + 120;
    blocks.push({ days: [...new Set(effectiveDays)], start, end });
    pendingDays = [];
  }

  return blocks.filter((block) => block.days.length);
};

/** Día de la semana (0 = domingo) y minutos del día en la zona horaria del plantel. */
export const getSchoolClock = (date = new Date(), timeZone = SCHOOL_TIMEZONE) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type) => parts.find((p) => p.type === type)?.value;
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  return {
    day: weekdayMap[get("weekday")],
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
};

/** Fecha YYYY-MM-DD en la zona horaria del plantel (evita que una clase nocturna caiga "mañana" en UTC). */
export const getSchoolDate = (date = new Date(), timeZone = SCHOOL_TIMEZONE) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

/**
 * ¿La hora actual cae dentro de alguno de los bloques del horario?
 * Sin horario interpretable se permite (comportamiento previo del sistema).
 */
export const isWithinSchedule = (scheduleStr, date = new Date(), timeZone = SCHOOL_TIMEZONE) => {
  const blocks = parseSchedule(scheduleStr);
  if (!blocks.length) return true;

  const { day, minutes } = getSchoolClock(date, timeZone);
  return blocks.some(
    (block) =>
      block.days.includes(day) &&
      minutes >= block.start - EARLY_MARGIN_MINUTES &&
      minutes <= block.end
  );
};
