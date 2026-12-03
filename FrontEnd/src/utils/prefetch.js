// Precarga de los fragmentos de código (chunks) de las vistas.
//
// Las vistas se cargan con React.lazy, así que la primera vez que se visita
// una aparece el "Cargando..." mientras se descarga su JS. Como el navegador
// guarda en caché cada `import()`, pedirlos antes de tiempo (en un momento
// ocioso o al pasar el cursor por un enlace) hace que la navegación sea
// instantánea sin cambiar nada más.

const loaders = {
  login: () => import('../views/Login'),
  dashboard: () => import('../views/Dashboard'),
  scan: () => import('../views/ScanAttendance'),
  admin: () => import('../components/dashboards/AdminDashboard'),
  docente: () => import('../components/dashboards/TeacherDashboard'),
  alumno: () => import('../components/dashboards/StudentDashboard'),
};

const started = new Set();

// En conexiones lentas o con ahorro de datos no se precarga nada.
const shouldSkip = () => {
  const conn = typeof navigator !== 'undefined' ? navigator.connection : null;
  return Boolean(conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '')));
};

export function prefetch(...names) {
  if (shouldSkip()) return;
  for (const name of names) {
    const load = loaders[name];
    if (!load || started.has(name)) continue;
    started.add(name);
    // Un fallo aquí no importa: lazy() lo volverá a intentar al navegar.
    load().catch(() => started.delete(name));
  }
}

/** Precarga cuando el navegador esté libre, sin competir con la vista actual. */
export function prefetchWhenIdle(...names) {
  if (typeof window === 'undefined') return () => {};
  const run = () => prefetch(...names);
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(run, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 1500);
  return () => window.clearTimeout(id);
}

/** Panel principal y el panel propio del rol, en paralelo (evita la cascada Dashboard → panel). */
export function prefetchDashboardFor(rol) {
  prefetch('dashboard', ...(loaders[rol] ? [rol] : []));
}
