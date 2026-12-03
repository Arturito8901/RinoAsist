import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin, Clock3, QrCode, ChevronDown } from 'lucide-react';
import { getSchoolCycle } from '../services/api';
import ThemeToggle from '../components/ThemeToggle';
import AttendanceQr from '../components/QrCode';
import { useTheme } from '../context/ThemeContext';
import { prefetch, prefetchWhenIdle } from '../utils/prefetch';
import rinoasistBanner from '../assets/rinoasist_banner.png';
import rinoasistBannerDark from '../assets/rinoasist_banner_dark.png';
import rhinoMascot from '../assets/rhino_mascot.webp';
import roleAdmin from '../assets/role_admin.webp';
import roleDocente from '../assets/role_docente.webp';
import roleAlumno from '../assets/role_alumno.webp';

// Reglas reales del sistema (ver BackEnd/src/controllers/attendance.controller.js)
const QR_ROTATION_SECONDS = 30;

// Datos de ejemplo para la demostración de la portada (no son registros reales).
const DEMO_SCANS = [
  { name: 'Mariana G.', mat: '223107422', min: 3, status: 'A' },
  { name: 'Jorge L.', mat: '223107518', min: 6, status: 'A' },
  { name: 'Ana Paula H.', mat: '224107033', min: 12, status: 'R' },
  { name: 'Diego C.', mat: '222107654', min: 14, status: 'R' },
];

const STATUS = {
  A: { label: 'Asistencia', cls: 'bg-emerald-600 text-white' },
  R: { label: 'Retardo', cls: 'bg-amber-500 text-white' },
};

const FAQ = [
  {
    q: '¿Cómo funciona el registro con QR?',
    a: `El docente proyecta un código que se renueva cada ${QR_ROTATION_SECONDS} segundos. El alumno lo escanea desde su celular dentro del campus y su registro queda guardado al instante.`,
  },
  {
    q: '¿Qué pasa si llego tarde?',
    a: 'Se cuenta desde que el docente abre el pase de lista: hasta 10 minutos es asistencia, de 10 a 20 minutos es retardo y después de 20 minutos el registro por QR se cierra.',
  },
  {
    q: '¿Cómo justifico una falta?',
    a: 'Desde tu panel, en «Justificantes», indicas el motivo y las fechas y adjuntas tu comprobante. Tu docente o la coordinación lo revisan.',
  },
  {
    q: '¿Qué significa estar en riesgo?',
    a: 'Tener menos del 80 % de asistencia en una materia. La coordinación ve esos casos a tiempo para darles seguimiento antes de que se conviertan en reprobación o abandono.',
  },
  {
    q: '¿Puedo descargar reportes?',
    a: 'Sí. Docentes y coordinación pueden exportar la asistencia en PDF o Excel.',
  },
];

const ROLES = [
  {
    img: roleDocente,
    title: 'Docentes',
    text: 'Abren la clase, proyectan el QR y corrigen el pase de lista a mano cuando hace falta. El historial del grupo queda listo para exportar.',
  },
  {
    img: roleAlumno,
    title: 'Alumnos',
    text: 'Escanean desde su celular y ven su porcentaje por materia, su horario y cuántas faltas les quedan antes del límite.',
  },
  {
    img: roleAdmin,
    title: 'Coordinación',
    text: 'Administra ciclos, grupos, materias y asignaciones, y ve qué alumnos están por debajo del 80 % antes de que sea tarde.',
  },
];

function LiveQrDemo() {
  const [seconds, setSeconds] = useState(QR_ROTATION_SECONDS);
  const [round, setRound] = useState(1);

  useEffect(() => {
    const t = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          setRound((r) => r + 1);
          return QR_ROTATION_SECONDS;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const progress = seconds / QR_ROTATION_SECONDS;

  return (
    <figure className="relative bg-bg-card border border-bdr-base rounded-[28px] shadow-[0_24px_60px_-28px_rgba(15,23,42,0.35)] overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 px-5 sm:px-6 py-4 border-b border-bdr-base">
        <div>
          <p className="text-sm font-semibold text-txt-base">Bases de Datos · ISC-501</p>
          <p className="text-xs text-txt-muted">Lunes 07:00 – 09:00 · Lic. Torres</p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          Pase de lista abierto
        </span>
      </div>

      <div className="grid sm:grid-cols-[auto_1fr] gap-6 p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="bg-white p-3 rounded-2xl border border-slate-200">
            <AttendanceQr
              key={round}
              value={`${window.location.origin}/scan?token=ejemplo-${round}`}
              size={148}
              alt="Código QR de ejemplo"
              className="w-[148px] h-[148px]"
            />
          </div>
          <div className="w-full" aria-label={`El código se renueva en ${seconds} segundos`}>
            <div className="h-1.5 rounded-full bg-bdr-base overflow-hidden">
              <div
                className="h-full bg-brand-primary rounded-full transition-[width] duration-1000 ease-linear"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-txt-muted text-center tabular-nums">Nuevo código en {seconds} s</p>
          </div>
        </div>

        <div className="min-w-0">
          <p className="text-xs font-semibold text-txt-muted mb-2">Registros de esta clase</p>
          <ul className="divide-y divide-bdr-base">
            {DEMO_SCANS.map((s) => (
              <li key={s.mat} className="flex items-center gap-3 py-2.5">
                <span
                  className={`w-6 h-6 rounded-md grid place-items-center text-[11px] font-bold ${STATUS[s.status].cls}`}
                  title={STATUS[s.status].label}
                >
                  {s.status}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-txt-base truncate">{s.name}</span>
                  <span className="block text-[11px] text-txt-muted tabular-nums">{s.mat}</span>
                </span>
                <span className="text-xs text-txt-muted tabular-nums">min {s.min}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="px-6 py-2.5 border-t border-bdr-base bg-bg-surface text-[11px] text-txt-muted">
        Demostración con datos de ejemplo
      </figcaption>
    </figure>
  );
}

function ToleranceRuler() {
  return (
    <div className="mt-10">
      <div className="grid grid-cols-[10fr_10fr_8fr] text-sm font-semibold rounded-2xl overflow-hidden border border-bdr-base">
        <div className="bg-emerald-600 text-white px-4 py-4">
          <span className="block text-base">Asistencia</span>
          <span className="block text-xs font-medium text-emerald-50">Minuto 0 al 10</span>
        </div>
        <div className="bg-amber-500 text-white px-4 py-4">
          <span className="block text-base">Retardo</span>
          <span className="block text-xs font-medium text-amber-50">Minuto 10 al 20</span>
        </div>
        <div className="bg-bg-card text-txt-base px-4 py-4 bg-[repeating-linear-gradient(135deg,transparent_0_8px,var(--border-base)_8px_10px)]">
          <span className="block text-base">Cerrado</span>
          <span className="block text-xs font-medium text-txt-muted">Después del 20</span>
        </div>
      </div>
      <div className="grid grid-cols-[10fr_10fr_8fr] text-[11px] text-txt-muted tabular-nums mt-1.5">
        <span>0 min<span className="hidden sm:inline"> · se abre el pase de lista</span></span>
        <span>10 min</span>
        <span>20 min</span>
      </div>
    </div>
  );
}

export default function Welcome() {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const cycle = getSchoolCycle();

  // La portada casi siempre lleva al login: se descarga en segundo plano.
  useEffect(() => prefetchWhenIdle('login'), []);
  const warmLogin = () => prefetch('login');

  return (
    <div className="min-h-screen bg-bg-base text-txt-base flex flex-col">
      <header className="sticky top-0 z-50 bg-bg-base/90 backdrop-blur border-b border-bdr-base">
        <div className="container mx-auto px-4 sm:px-6 h-16 sm:h-20 flex justify-between items-center gap-3">
          <button type="button" aria-label="RinoAsist, ir al inicio" className="flex items-center cursor-pointer min-w-0" onClick={() => navigate('/')}>
            <img src={isDark ? rinoasistBannerDark : rinoasistBanner} alt="RinoAsist" className="h-8 sm:h-9 w-auto object-contain" />
          </button>
          <nav className="flex items-center gap-2 sm:gap-3 shrink-0" aria-label="Principal">
            <a href="#como-funciona" className="hidden md:inline-flex text-sm font-semibold text-txt-muted hover:text-txt-base px-3 py-2 rounded-lg">Cómo funciona</a>
            <a href="#preguntas" className="hidden md:inline-flex text-sm font-semibold text-txt-muted hover:text-txt-base px-3 py-2 rounded-lg">Preguntas</a>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => navigate('/login')}
              onPointerEnter={warmLogin}
              onFocus={warmLogin}
              className="bg-brand-primary hover:bg-brand-hover text-white font-semibold px-4 sm:px-5 h-10 rounded-xl cursor-pointer whitespace-nowrap text-sm inline-flex items-center gap-2"
            >
              Iniciar sesión
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Primera vista: la mecánica real, no una promesa */}
        <section className="container mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-16 sm:pb-24 grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-16 items-center">
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-txt-muted">
              Ingeniería en Sistemas Computacionales · TESCI · Ciclo {cycle}
            </p>
            <h1 className="mt-4 text-[2.5rem] sm:text-6xl font-extrabold leading-[1.02] tracking-[-0.035em] text-balance">
              El pase de lista del ISC, sin papel y sin dudas.
            </h1>
            <p className="mt-6 text-lg text-txt-muted leading-relaxed max-w-[52ch]">
              El docente proyecta un QR que cambia cada {QR_ROTATION_SECONDS} segundos. El alumno lo escanea desde el salón y queda
              registrado como asistencia o retardo según la hora de su clase. La coordinación ve quién va por debajo del 80 % a tiempo para actuar.
            </p>
            <div className="mt-9 flex flex-col sm:flex-row sm:flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/login')}
                onPointerEnter={warmLogin}
                onFocus={warmLogin}
                className="bg-brand-primary hover:bg-brand-hover text-white font-bold h-14 px-7 rounded-2xl cursor-pointer whitespace-nowrap shadow-lg shadow-brand-primary/25 inline-flex items-center justify-center gap-2.5 active:scale-[0.98]"
              >
                Entrar a mi panel
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
              <a
                href="#como-funciona"
                className="h-14 px-7 rounded-2xl border border-bdr-base text-txt-base font-semibold whitespace-nowrap inline-flex items-center justify-center gap-2 hover:bg-bg-surface"
              >
                Cómo se registra una asistencia
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <LiveQrDemo />
        </section>

        {/* Reglas del registro */}
        <section id="como-funciona" className="bg-bg-surface border-y border-bdr-base scroll-mt-20">
          <div className="container mx-auto px-4 sm:px-6 py-16 sm:py-24">
            <div className="max-w-2xl">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-balance">Cada registro se decide con tres reglas</h2>
              <p className="mt-4 text-txt-muted leading-relaxed">
                El servidor las verifica en cada escaneo, así que un registro no depende de quién tenga el celular, sino de dónde y cuándo se hizo.
              </p>
            </div>

            <ToleranceRuler />

            <dl className="mt-12 grid md:grid-cols-3 gap-x-10 gap-y-8">
              <div>
                <dt className="flex items-center gap-2.5 font-bold text-lg">
                  <Clock3 className="w-5 h-5 text-brand-primary" aria-hidden="true" />
                  En el horario de la clase
                </dt>
                <dd className="mt-2 text-txt-muted leading-relaxed">
                  El pase de lista sólo se abre durante el horario asignado a esa materia y grupo.
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-2.5 font-bold text-lg">
                  <MapPin className="w-5 h-5 text-brand-primary" aria-hidden="true" />
                  Dentro del campus
                </dt>
                <dd className="mt-2 text-txt-muted leading-relaxed">
                  El celular comparte su ubicación al escanear; fuera del radio del plantel el registro se rechaza.
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-2.5 font-bold text-lg">
                  <QrCode className="w-5 h-5 text-brand-primary" aria-hidden="true" />
                  Con el código vigente
                </dt>
                <dd className="mt-2 text-txt-muted leading-relaxed">
                  Una foto del QR de hace un rato no sirve: cada código caduca y sólo cuenta para su clase.
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Roles */}
        <section className="container mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] max-w-2xl text-balance">Un panel para cada quien</h2>
          <ul className="mt-12 divide-y divide-bdr-base border-y border-bdr-base">
            {ROLES.map((r) => (
              <li key={r.title} className="grid grid-cols-[72px_1fr] sm:grid-cols-[96px_220px_1fr] gap-x-6 gap-y-1 items-center py-6">
                <img src={r.img} alt="" aria-hidden="true" loading="lazy" className="w-[72px] h-[72px] sm:w-24 sm:h-24 object-contain row-span-2 sm:row-span-1" />
                <h3 className="text-xl font-bold">{r.title}</h3>
                <p className="text-txt-muted leading-relaxed max-w-[60ch]">{r.text}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Preguntas frecuentes */}
        <section id="preguntas" className="bg-bg-surface border-t border-bdr-base scroll-mt-20">
          <div className="container mx-auto px-4 sm:px-6 py-16 sm:py-24 grid lg:grid-cols-[320px_1fr] gap-10 lg:gap-16">
            <div className="flex lg:flex-col items-center lg:items-start gap-5">
              <img src={rhinoMascot} alt="Rino, la mascota de RinoAsist" loading="lazy" className="w-24 h-24 lg:w-36 lg:h-36 object-contain" />
              <div>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em]">Preguntas frecuentes</h2>
                <p className="mt-2 text-txt-muted">Lo que más nos preguntan alumnos y docentes.</p>
              </div>
            </div>
            <div className="divide-y divide-bdr-base border-y border-bdr-base">
              {FAQ.map((item) => (
                <details key={item.q} className="group py-1">
                  <summary className="flex items-center justify-between gap-4 cursor-pointer list-none py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <ChevronDown className="w-5 h-5 shrink-0 text-txt-muted transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="pb-5 pr-10 text-txt-muted leading-relaxed max-w-[70ch]">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-bdr-base">
        <div className="container mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-txt-muted">
          <div className="flex items-center gap-3">
            <img src="/isc_logo.jpg" alt="Escudo de Ingeniería en Sistemas Computacionales" className="h-9 w-auto rounded-md border border-bdr-base bg-white" />
            <span>Ingeniería en Sistemas Computacionales · TESCI</span>
          </div>
          <span>© {new Date().getFullYear()} RinoAsist</span>
        </div>
      </footer>
    </div>
  );
}
