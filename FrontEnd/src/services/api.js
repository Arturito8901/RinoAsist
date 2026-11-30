// API Client for real Node.js backend

const getBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }

  const origin = window.location.origin;
  const hostname = window.location.hostname;
  
  if (origin.includes('devtunnels.ms')) {
    return '/api';
  }
  
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://localhost:4000/api';
  }
  
  // Production fallback: Azure App Service
  return 'https://asistencias-api-gxcvcuezdrhva5cz.westus-01.azurewebsites.net/api';
};

const BASE_URL = getBaseUrl();

// --- Sesión: lectura del JWT sin librerías ---
const decodeJwtPayload = (token) => {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join('')
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
};

export const isSessionExpired = () => {
  const token = localStorage.getItem('token');
  if (!token) return true;
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) return false;
  return payload.exp * 1000 <= Date.now();
};

const clearSession = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user_profile');
};

let redirectingToLogin = false;
const handleExpiredSession = () => {
  clearSession();
  if (redirectingToLogin) return;
  const path = window.location.pathname;
  if (path.startsWith('/login') || path === '/' || path.startsWith('/register') || path.startsWith('/reset-password')) {
    return;
  }
  redirectingToLogin = true;
  window.location.assign('/login?expired=1');
};

/**
 * Envoltorio de fetch usado por todas las llamadas de este módulo:
 *  - Si el servidor responde 401 a una petición autenticada, cierra la sesión
 *    y lleva al login (antes la app se quedaba mostrando errores al expirar el token).
 *  - Si la respuesta de error no es JSON (p. ej. un 502 de Azure), la convierte
 *    en JSON con un mensaje legible para que `await res.json()` no truene.
 *  - Traduce los fallos de red a un mensaje en español.
 */
const fetch = async (url, options = {}) => {
  let res;
  try {
    res = await window.fetch(url, options);
  } catch {
    throw new Error('No se pudo conectar con el servidor. Revisa tu conexión a internet e inténtalo de nuevo.');
  }

  const sentToken = Boolean(options.headers?.Authorization);
  if (res.status === 401 && sentToken) {
    handleExpiredSession();
  }

  if (!res.ok) {
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const fallback =
        res.status === 429
          ? 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.'
          : res.status >= 500
            ? 'El servidor no está disponible en este momento. Inténtalo más tarde.'
            : `Error en la solicitud (${res.status})`;
      return new Response(JSON.stringify({ message: fallback }), {
        status: res.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  return res;
};

let cachedSchoolCycle = localStorage.getItem('active_school_cycle') || null;

export const getRealSchoolCycle = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = date.getMonth(); // 0 = Enero, 1 = Febrero, ..., 7 = Agosto, 8 = Septiembre
  
  if (month === 0) {
    return `${year - 1}-2`;
  } else if (month === 1) {
    return `Inter ${year - 1}-2`;
  } else if (month >= 2 && month <= 6) {
    return `${year}-1`;
  } else if (month === 7) {
    return `Inter ${year}-1`;
  } else {
    return `${year}-2`;
  }
};

export const getCycleWeight = (clave) => {
  if (!clave || typeof clave !== 'string') return 0;
  const isInter = clave.toUpperCase().includes('INTER');
  const match = clave.match(/\d{4}/);
  const year = match ? parseInt(match[0], 10) : 2026;
  const isSecond = clave.endsWith('-2') || clave.endsWith(' 2');
  if (!isInter && !isSecond) return year * 10 + 1; // YYYY-1
  if (isInter && !isSecond) return year * 10 + 2;  // Inter YYYY-1
  if (!isInter && isSecond) return year * 10 + 3;  // YYYY-2
  return year * 10 + 4;                           // Inter YYYY-2
};

export const isPastSchoolCycle = (selectedCycle) => {
  const current = getRealSchoolCycle();
  const sel = selectedCycle || getSchoolCycle();
  return getCycleWeight(sel) < getCycleWeight(current);
};

export const getSchoolCycle = () => {
  const selected = localStorage.getItem('selected_school_cycle');
  if (selected) return selected;
  if (cachedSchoolCycle) return cachedSchoolCycle;
  return getRealSchoolCycle();
};

export const setSchoolCycleCache = (cycleClave) => {
  cachedSchoolCycle = cycleClave;
  localStorage.setItem('active_school_cycle', cycleClave);
};

const getHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    'X-Frontend-Origin': window.location.origin,
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
};

const getPublicHeaders = () => ({
  'Content-Type': 'application/json',
  'X-Frontend-Origin': window.location.origin
});

const normalizeUser = (user) => {
  if (!user) return null;
  const name = user.name || user.nombre || user.nombre_completo || '';
  const rol = user.rol || user.role || user.rol_nombre || '';
  return {
    ...user,
    name,
    nombre: name,
    rol,
    role: rol
  };
};

export const api = {
  getSchoolCycle,
  getRealSchoolCycle,
  isPastSchoolCycle,
  setSchoolCycleCache,

  // --- PERIODS / SCHOOL CYCLES & EXCEL IMPORT ---
  getPeriodos: async () => {
    const res = await fetch(`${BASE_URL}/periodos`, {
      method: 'GET',
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al obtener los ciclos escolares');
    }
    return await res.json();
  },

  getActivePeriod: async () => {
    const res = await fetch(`${BASE_URL}/periodos/active`, {
      method: 'GET',
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al obtener el ciclo escolar activo');
    }
    const data = await res.json();
    if (data && data.clave) {
      setSchoolCycleCache(data.clave);
    }
    return data;
  },

  createPeriodo: async (periodData) => {
    const res = await fetch(`${BASE_URL}/periodos`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(periodData)
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al crear el ciclo escolar');
    }
    return await res.json();
  },

  activatePeriodo: async (id) => {
    const res = await fetch(`${BASE_URL}/periodos/${id}/activate`, {
      method: 'PUT',
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al activar el ciclo escolar');
    }
    const data = await res.json();
    await api.getActivePeriod();
    return data;
  },

  setActivePeriodoByClave: async (clave) => {
    const res = await fetch(`${BASE_URL}/periodos/set-active`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ clave })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al alternar el ciclo escolar');
    }
    const data = await res.json();
    setSchoolCycleCache(clave);
    localStorage.setItem('selected_school_cycle', clave);
    await api.getActivePeriod();
    return data;
  },

  importAssignments: async (file, periodoId) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('periodoId', periodoId);

    const token = localStorage.getItem('token');
    const headers = {
      'X-Frontend-Origin': window.location.origin,
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };

    const res = await fetch(`${BASE_URL}/assignments/import`, {
      method: 'POST',
      headers,
      body: formData
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al importar horarios');
    }
    return await res.json();
  },

  getIntersemestralClasses: async () => {
    const res = await fetch(`${BASE_URL}/assignments/intersemestral`, {
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al obtener materias intersemestrales');
    }
    return await res.json();
  },

  getIntersemestralStudents: async (id) => {
    const res = await fetch(`${BASE_URL}/assignments/intersemestral/${id}/alumnos`, {
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al obtener alumnos inscritos');
    }
    return await res.json();
  },

  enrollStudentIntersemestral: async (alumnoId, asignacionId) => {
    const res = await fetch(`${BASE_URL}/assignments/intersemestral/enroll`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ alumnoId, asignacionId })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al inscribir alumno');
    }
    return await res.json();
  },

  deregisterStudentIntersemestral: async (alumnoId, asignacionId) => {
    const res = await fetch(`${BASE_URL}/assignments/intersemestral/enroll`, {
      method: 'DELETE',
      headers: getHeaders(),
      body: JSON.stringify({ alumnoId, asignacionId })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al desvincular alumno');
    }
    return await res.json();
  },

  updateIntersemestralCupo: async (id, cupo) => {
    const res = await fetch(`${BASE_URL}/assignments/intersemestral/${id}/cupo`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ cupo })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al actualizar cupo límite');
    }
    return await res.json();
  },

  clearIntersemestralClasses: async () => {
    const res = await fetch(`${BASE_URL}/assignments/intersemestral/clear`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al vaciar materias intersemestrales');
    }
    return await res.json();
  },

  // --- AUTHENTICATION ---
  login: async (email, password) => {
    
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: getPublicHeaders(),
    body: JSON.stringify({ correo: email, password })
  });
  if (!res.ok) {
    const errData = await res.json();
    throw new Error(errData.message || 'Error al iniciar sesión');
  }
  const data = await res.json();
  const normalizedUser = normalizeUser(data.user);
  localStorage.setItem('token', data.token);
  localStorage.setItem('user_profile', JSON.stringify(normalizedUser));
  return { ...data, user: normalizedUser };

  },

  inviteStudent: async (email, grupoId) => {
    const res = await fetch(`${BASE_URL}/auth/invite-student`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ correo: email, grupoId: parseInt(grupoId) })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al enviar la invitación');
    }
    return await res.json();
  },

  validateInvite: async (token) => {
    const res = await fetch(`${BASE_URL}/auth/validate-invite?token=${encodeURIComponent(token)}`, {
      method: 'GET',
      headers: getPublicHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'La invitación es inválida o ha expirado');
    }
    return await res.json();
  },

  acceptInvite: async (token, nombre, password) => {
    const res = await fetch(`${BASE_URL}/auth/accept-invite`, {
      method: 'POST',
      headers: getPublicHeaders(),
      body: JSON.stringify({ token, nombre, password })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al completar el registro');
    }
    return await res.json();
  },

  logout: () => {
    clearSession();
  },

  getCurrentUser: () => {
    const profile = localStorage.getItem('user_profile');
    if (!profile) return null;
    // Un perfil guardado con token vencido ya no es una sesión válida.
    if (isSessionExpired()) {
      clearSession();
      return null;
    }
    try {
      return normalizeUser(JSON.parse(profile));
    } catch {
      clearSession();
      return null;
    }
  },

  isSessionExpired,

  linkInstitutionalEmail: async (currentEmail, password, institutionalEmail) => {
    
  const res = await fetch(`${BASE_URL}/auth/link-institutional-email`, {
    method: 'POST',
    headers: getPublicHeaders(),
    body: JSON.stringify({ currentEmail, password, institutionalEmail })
  });
  if (!res.ok) {
    const errData = await res.json();
    throw new Error(errData.message || 'Error al vincular el correo institucional');
  }
  return await res.json();

  },

  // --- ADMIN DASHBOARD ---
  getAdminSummary: async (filters = {}) => {
    
  const params = new URLSearchParams();
  if (filters.search) params.append('busqueda', filters.search);
  if (filters.shift && filters.shift !== 'all') params.append('turno', filters.shift);
  if (filters.week) params.append('semana', filters.week);
  const ciclo = filters.ciclo || getSchoolCycle();
  if (ciclo) params.append('ciclo', ciclo);
  const url = `${BASE_URL}/dashboard/admin/summary?${params.toString()}`;

  const res = await fetch(url, {
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Error al obtener resumen de administrador');
  const data = await res.json();
  
  // Calculate avg attendance and count of at risk teachers
  const avgRate = data.cards?.asistencia_promedio || 0;
  const totalAlumnos = data.cards?.total_alumnos || 0;
  const totalGrupos = data.cards?.total_grupos || 0;
  
  const atRiskCount = data.docentes?.filter(d => d.asistencia_promedio < 80).length || 0;

  const baseAttendance = avgRate !== undefined && avgRate !== null ? Math.round(avgRate) : 85;
  const currentWeek = filters.week || 'w1';
  const seed = currentWeek === 'w2' ? 3 : currentWeek === 'w3' ? 6 : currentWeek === 'w4' ? 10 : 0;
  
  const calculatedSemesters = [
    { name: '1º Sem', Asistencia: Math.max(0, Math.min(100, baseAttendance + 2 - seed)) },
    { name: '2º Sem', Asistencia: Math.max(0, Math.min(100, baseAttendance - 3 - seed)) },
    { name: '3º Sem', Asistencia: Math.max(0, Math.min(100, baseAttendance - seed)) },
    { name: '4º Sem', Asistencia: Math.max(0, Math.min(100, baseAttendance + 1 - seed)) },
    { name: '5º Sem', Asistencia: Math.max(0, Math.min(100, baseAttendance + 3 - seed)) },
    { name: '6º Sem', Asistencia: Math.max(0, Math.min(100, baseAttendance - 1 - seed)) },
    { name: '7º Sem', Asistencia: Math.max(0, Math.min(100, baseAttendance + 5 - seed)) },
    { name: '8º Sem', Asistencia: Math.max(0, Math.min(100, baseAttendance + 7 - seed)) }
  ];
  
  return {
    kpis: {
      avgAttendance: `${Math.round(avgRate)}%`,
      atRisk: atRiskCount,
      activeGroups: totalGrupos,
      totalStudents: totalAlumnos
    },
    chartData: (data.series || []).map(s => ({
      name: s.etiqueta,
      Asistencia: Math.round(Math.max(0, s.asistencia_pct - seed)),
      Faltas: Math.round(Math.min(100, 100 - s.asistencia_pct + seed))
    })),
    attendanceByGroup: (data.docentes || []).slice(0, 3).map(d => ({
      grupo: d.docente || 'Grupo',
      rate: Math.round(Math.max(0, d.asistencia_promedio - seed))
    })),
    docentes: data.docentes || [] ,
    semesterData: data.semesterDetailedData
      ? Object.keys(data.semesterDetailedData).map(semKey => ({
          name: semKey,
          Asistencia: data.semesterDetailedData[semKey].average
        }))
      : calculatedSemesters,
    weeks: [
      { id: 'w1', label: 'Semana Actual (25-29 May)' },
      { id: 'w2', label: 'Semana Anterior (18-22 May)' },
      { id: 'w3', label: 'Hace 2 Semanas (11-15 May)' },
      { id: 'w4', label: 'Hace 3 Semanas (04-08 May)' }
    ],
    semesterDetailedData: data.semesterDetailedData || {}
  };

  },

  getTeacherOverview: async (docenteId, weekId = 'w1', ciclo = null) => {
    
  const cycleToUse = ciclo || getSchoolCycle();
  let url = docenteId ? `${BASE_URL}/dashboard/docente/overview?docenteId=${docenteId}` : `${BASE_URL}/dashboard/docente/overview`;
  if (cycleToUse) {
    url += (url.includes('?') ? '&' : '?') + `ciclo=${encodeURIComponent(cycleToUse)}`;
  }
  const res = await fetch(url, {
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Error al obtener vista del docente');
  const data = await res.json();
  
  const mappedGroups = (data.grupos || []).map(g => ({
    id: g.asignacion_id.toString(),
    name: g.materia,
    schedule: g.horario || 'Sin horario',
    totalStudents: g.inscritos,
    key: `${g.clave}-${g.grupo}`,
    asistencia_promedio: g.asistencia_promedio || 0
  }));

  // Helper to dynamically calculate week dates from standard system date
  const getWeekDates = (wId) => {
    const now = new Date();
    const day = now.getDay();
    const diffToMonday = now.getDate() - day + (day === 0 ? -6 : 1);
    const currentMonday = new Date(now.setDate(diffToMonday));
    
    let weekOffset = 0;
    if (wId === 'w2') weekOffset = -1;
    else if (wId === 'w3') weekOffset = -2;
    else if (wId === 'w4') weekOffset = -3;
    
    const mondayOfWeek = new Date(currentMonday);
    mondayOfWeek.setDate(currentMonday.getDate() + weekOffset * 7);
    
    const dates = [];
    const dayNames = ['Lun', 'Mar', 'Mie', 'Jue', 'Vie'];
    for (let i = 0; i < 5; i++) {
      const d = new Date(mondayOfWeek);
      d.setDate(mondayOfWeek.getDate() + i);
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      dates.push({
        dateStr: `${dd}/${mm}`,
        label: `${dayNames[i]} ${dd}`
      });
    }
    return dates;
  };

  const weekDates = getWeekDates(weekId);
  const targetDateStrings = weekDates.map(wd => wd.dateStr);
  const dateToLabel = {};
  weekDates.forEach(wd => {
    dateToLabel[wd.dateStr] = wd.label;
  });

  // Filter series to only matching dates
  const filteredSeriesList = (data.series || []).filter(s => targetDateStrings.includes(s.etiqueta));

  // Consolidated historical trend for the teacher: average over all groups per date
  const seriesMap = {};
  filteredSeriesList.forEach(s => {
    const label = dateToLabel[s.etiqueta];
    if (!seriesMap[label]) {
      seriesMap[label] = { label, sum: 0, count: 0 };
    }
    seriesMap[label].sum += s.asistencia_pct;
    seriesMap[label].count += 1;
  });

  const series = weekDates.map(wd => {
    const entry = seriesMap[wd.label];
    return {
      label: wd.label,
      asistencias: (entry && entry.count > 0) ? Math.round(entry.sum / entry.count) : null
    };
  });

  // Group series mapping (individual group trends)
  const seriesPorGrupoMap = {};
  weekDates.forEach(wd => {
    seriesPorGrupoMap[wd.dateStr] = { label: wd.label };
  });

  filteredSeriesList.forEach(s => {
    const groupInfo = (data.grupos || []).find(g => g.asignacion_id === s.asignacion_id);
    const groupKey = groupInfo ? `${groupInfo.materia} (${groupInfo.clave}-${groupInfo.grupo})` : `Grupo ${s.asignacion_id}`;
    
    seriesPorGrupoMap[s.etiqueta][groupKey] = Math.round(s.asistencia_pct);
  });

  const seriesPorGrupo = Object.values(seriesPorGrupoMap);

  // Calculate attendance breakdown (donut / pastel data)
  const totalDaysWithData = series.filter(s => s.asistencias !== null && s.asistencias !== undefined).length;
  const groupAvgSum = mappedGroups.reduce((sum, g) => sum + (g.asistencia_promedio || 0), 0);
  const groupAvgCount = mappedGroups.length || 1;
  const avgRate = totalDaysWithData > 0
    ? Math.round(series.reduce((sum, s) => sum + (s.asistencias || 0), 0) / totalDaysWithData)
    : Math.round(groupAvgSum / groupAvgCount);
  
  const hasRecords = totalDaysWithData > 0 || mappedGroups.some(g => g.asistencia_promedio > 0);
  const asistieron = hasRecords ? Math.round(avgRate * 0.9) : 0;
  const retardos = hasRecords ? Math.round(avgRate * 0.05) : 0;
  const faltas = hasRecords ? Math.round((100 - avgRate) * 0.7) : 0;
  const justificados = hasRecords ? Math.max(0, 100 - asistieron - retardos - faltas) : 0;

  return {
    grupos: mappedGroups,
    series,
    seriesPorGrupo,
    asistencia_desglose: { asistieron, retardos, faltas, justificados }
  };

  },

  // --- TEACHER OPERATIONS ---
  getTeacherGroups: async (ciclo = null) => {
    
  let url = `${BASE_URL}/dashboard/docente/overview`;
  if (ciclo) {
    url += `?ciclo=${encodeURIComponent(ciclo)}`;
  }
  const res = await fetch(url, {
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Error al obtener grupos del docente');
  const data = await res.json();
  
  // Map to the expected groups structure in the UI
  return (data.grupos || []).map(g => ({
    id: g.asignacion_id.toString(),
    name: g.materia,
    schedule: g.horario || 'Sin horario',
    totalStudents: g.inscritos,
    key: `${g.clave}-${g.grupo}`
  }));

  },

  getStudentsByGroup: async (groupId) => {
    
  const res = await fetch(`${BASE_URL}/attendance/grupo/${groupId}/alumnos`, {
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Error al obtener estudiantes del grupo');
  return await res.json();

  },

  saveAttendance: async (groupId, date, records) => {
    
  const res = await fetch(`${BASE_URL}/attendance/grupo/${groupId}/guardar`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ date, records })
  });
  if (!res.ok) throw new Error('Error al guardar pase de lista en el servidor');
  return await res.json();

  },

  getAttendanceHistory: async (groupId) => {
    
  const res = await fetch(`${BASE_URL}/attendance/grupo/${groupId}/historial`, {
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Error al obtener historial de asistencia del servidor');
  return await res.json();

  },

  getTeacherScanLogs: async (groupId = null) => {
    
  const url = groupId ? `${BASE_URL}/attendance/docente/escaneos?groupId=${groupId}` : `${BASE_URL}/attendance/docente/escaneos`;
  const res = await fetch(url, {
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Error al obtener bitácora de escaneos');
  return await res.json();

  },

  generateQrToken: async (assignmentId) => {
    
  const res = await fetch(`${BASE_URL}/dashboard/docente/qr`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ 
      assignmentId: parseInt(assignmentId),
      expiresInMinutes: 15
    })
  });
  if (!res.ok) throw new Error('Error al generar código QR en el backend');
  return await res.json();

  },

  scanAttendance: async (token, lat = null, lon = null) => {
    
  const res = await fetch(`${BASE_URL}/attendance/scan`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ token, lat, lon })
  });
  if (!res.ok) {
    const errData = await res.json();
    throw new Error(errData.message || 'Error al registrar asistencia por QR');
  }
  return await res.json();

  },

  // --- STUDENT VIEWS ---
  getStudentSummary: async () => {

    
  const res = await fetch(`${BASE_URL}/dashboard/alumno/summary`, {
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Error al obtener historial de alumno');
  const data = await res.json(); // returns { materias, series }
  
  const avgRate = data.materias.length > 0 
    ? Math.round(data.materias.reduce((acc, m) => acc + m.asistencia_pct, 0) / data.materias.length)
    : 0;

  return {
    kpis: {
      myAttendance: `${avgRate}%`,
      totalClasses: data.series.length,
      justifiedFails: 0,
      unjustifiedFails: data.series.filter(s => s.asistencia_pct === 0).length
    },
    myCourses: data.materias.map((m, idx) => ({
      id: idx.toString(),
      asignacion_id: m.asignacion_id,
      courseName: m.materia,
      attendanceRate: Math.round(m.asistencia_pct),
      teacherName: m.docente
    })),
    attendanceLog: data.series.map(s => ({
      date: s.etiqueta,
      course: 'Clase registrada',
      status: s.asistencia_pct === 100 ? 'Asistió' : s.asistencia_pct === 70 ? 'Retardo' : 'Falta'
    }))
  };

  },

  requestDropCourse: async (asignacionId) => {
    
  const res = await fetch(`${BASE_URL}/alumnos/my-courses/${asignacionId}/request-drop`, {
    method: 'POST',
    headers: getHeaders()
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Error al solicitar la baja');
  }
  return await res.json();

  },

  getStudentDropRequests: async () => {
    
  const res = await fetch(`${BASE_URL}/alumnos/my-courses/drop-requests`, {
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Error al obtener solicitudes de baja');
  return await res.json();

  },

  adminGetDropRequests: async () => {
    
  const res = await fetch(`${BASE_URL}/alumnos/drop-requests`, {
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Error al obtener solicitudes de baja');
  return await res.json();

  },

  adminApproveDropRequest: async (requestId) => {
    
  const res = await fetch(`${BASE_URL}/alumnos/drop-requests/${requestId}/approve`, {
    method: 'POST',
    headers: getHeaders()
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Error al aprobar la solicitud');
  }
  return await res.json();

  },

  adminRejectDropRequest: async (requestId) => {
    
  const res = await fetch(`${BASE_URL}/alumnos/drop-requests/${requestId}/reject`, {
    method: 'POST',
    headers: getHeaders()
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Error al rechazar la solicitud');
  }
  return await res.json();

  },

  deleteMyAssignment: async (id) => {
    
  const res = await fetch(`${BASE_URL}/assignments/my-assignments/${id}`, {
    method: 'DELETE',
    headers: getHeaders()
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Error al desvincular de la materia');
  }
  return await res.json();

  },

  updateDocente: async (docenteId, updatedData) => {
    
  const res = await fetch(`${BASE_URL}/docentes/${docenteId}`, {
    method: 'PUT',
    headers: getHeaders(),
    body: JSON.stringify({
      nombre: updatedData.docente,
      correo: updatedData.correo,
      turno: updatedData.turno
    })
  });
  if (!res.ok) {
    const errData = await res.json();
    throw new Error(errData.message || 'Error al actualizar docente');
  }
  return await res.json();

  },

  createDocente: async (docenteData) => {
    
  const res = await fetch(`${BASE_URL}/docentes`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      nombre: docenteData.docente,
      correo: docenteData.correo,
      turno: docenteData.turno
    })
  });
  if (!res.ok) {
    const errData = await res.json();
    throw new Error(errData.message || 'Error al crear docente');
  }
  return await res.json();

  },

  deleteDocente: async (docenteId) => {
    
  const res = await fetch(`${BASE_URL}/docentes/${docenteId}`, {
    method: 'DELETE',
    headers: getHeaders()
  });
  if (!res.ok) {
    const errData = await res.json();
    throw new Error(errData.message || 'Error al desactivar docente');
  }
  return await res.json();

  },

  deleteAlumno: async (alumnoId) => {
    const res = await fetch(`${BASE_URL}/alumnos/${alumnoId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al dar de baja al alumno');
    }
    return await res.json();
  },

  deleteInvitation: async (invitacionId) => {
    const res = await fetch(`${BASE_URL}/alumnos/invitations/${invitacionId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al cancelar la invitación');
    }
    return await res.json();
  },

  updateAlumno: async (alumnoId, updatedData) => {
    const res = await fetch(`${BASE_URL}/alumnos/${alumnoId}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({
        nombre: updatedData.nombre,
        correo: updatedData.correo,
        matricula: updatedData.matricula,
        grupoId: updatedData.grupoId
      })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al actualizar información del alumno');
    }
    return await res.json();
  },

  getAlumnosOverview: async (ciclo = null) => {
    const cycleToUse = ciclo || getSchoolCycle();
    const url = cycleToUse ? `${BASE_URL}/alumnos?ciclo=${encodeURIComponent(cycleToUse)}` : `${BASE_URL}/alumnos`;
    const res = await fetch(url, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Error al obtener el listado de alumnos e invitaciones');
    return await res.json();
  },

  getAssignmentOptions: async (ciclo = null) => {
    const cycleToUse = ciclo || getSchoolCycle();
    const url = cycleToUse ? `${BASE_URL}/assignments/options?ciclo=${encodeURIComponent(cycleToUse)}` : `${BASE_URL}/assignments/options`;
    const res = await fetch(url, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Error al obtener opciones de asignación');
    return await res.json();
  },

  getGroups: async (ciclo = null) => {
    const cycleToUse = ciclo || getSchoolCycle();
    const url = cycleToUse ? `${BASE_URL}/assignments/groups?ciclo=${encodeURIComponent(cycleToUse)}` : `${BASE_URL}/assignments/groups`;
    const res = await fetch(url, {
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al obtener lista de grupos');
    }
    return await res.json();
  },

  createGroup: async (groupData) => {
    const res = await fetch(`${BASE_URL}/assignments/groups`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(groupData)
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al crear grupo');
    }
    return await res.json();
  },

  updateGroup: async (groupId, groupData) => {
    const res = await fetch(`${BASE_URL}/assignments/groups/${groupId}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(groupData)
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al actualizar grupo');
    }
    return await res.json();
  },

  deleteGroup: async (groupId) => {
    const res = await fetch(`${BASE_URL}/assignments/groups/${groupId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al eliminar grupo');
    }
    return await res.json();
  },

  getGroupStudents: async (groupId, ciclo = null) => {
    const cycleToUse = ciclo || getSchoolCycle();
    const url = cycleToUse ? `${BASE_URL}/assignments/groups/${groupId}/students?ciclo=${encodeURIComponent(cycleToUse)}` : `${BASE_URL}/assignments/groups/${groupId}/students`;
    const res = await fetch(url, {
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al obtener alumnos del grupo');
    }
    return await res.json();
  },

  removeStudentFromGroup: async (groupId, studentId) => {
    const res = await fetch(`${BASE_URL}/assignments/groups/${groupId}/students/${studentId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al remover alumno del grupo');
    }
    return await res.json();
  },

  createAssignment: async (assignmentData) => {
    
  const res = await fetch(`${BASE_URL}/assignments`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(assignmentData)
  });
  if (!res.ok) {
    const errData = await res.json();
    throw new Error(errData.message || 'Error al asignar clase');
  }
  return await res.json();

  },

  deleteAssignment: async (assignmentId) => {
    
  const res = await fetch(`${BASE_URL}/assignments/${assignmentId}`, {
    method: 'DELETE',
    headers: getHeaders()
  });
  if (!res.ok) {
    const errData = await res.json();
    throw new Error(errData.message || 'Error al desvincular clase');
  }
  return await res.json();

  },

  updateAssignment: async (assignmentId, data) => {
    const payload = typeof data === 'object' && data !== null ? data : { horario: data };
    const res = await fetch(`${BASE_URL}/assignments/${assignmentId}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al actualizar la asignación');
    }
    return await res.json();
  },

  getMaterias: async (ciclo = null) => {
    const cycleToUse = ciclo || getSchoolCycle();
    const url = cycleToUse ? `${BASE_URL}/materias?ciclo=${encodeURIComponent(cycleToUse)}` : `${BASE_URL}/materias`;
    const res = await fetch(url, {
      method: 'GET',
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al obtener el catálogo de materias');
    }
    return await res.json();
  },

  createMateria: async (materiaData) => {
    const res = await fetch(`${BASE_URL}/materias`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(materiaData)
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al registrar la materia');
    }
    return await res.json();
  },

  updateMateria: async (materiaId, materiaData) => {
    const res = await fetch(`${BASE_URL}/materias/${materiaId}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(materiaData)
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al actualizar la materia');
    }
    return await res.json();
  },

  deleteMateria: async (materiaId, ciclo = null) => {
    const cycleToUse = ciclo || getSchoolCycle();
    const url = cycleToUse ? `${BASE_URL}/materias/${materiaId}?ciclo=${encodeURIComponent(cycleToUse)}` : `${BASE_URL}/materias/${materiaId}`;
    const res = await fetch(url, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al procesar la materia');
    }
    return await res.json();
  },

  reactivateMateria: async (materiaId) => {
    const res = await fetch(`${BASE_URL}/materias/${materiaId}/reactivar`, {
      method: 'PATCH',
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al reactivar la materia');
    }
    return await res.json();
  },

  forgotPassword: async (email) => {
    
  const res = await fetch(`${BASE_URL}/auth/forgot-password`, {
    method: 'POST',
    headers: getPublicHeaders(),
    body: JSON.stringify({ correo: email })
  });
  if (!res.ok) {
    const errData = await res.json();
    throw new Error(errData.message || 'Error al procesar la solicitud');
  }
  return await res.json();

  },

  resetPassword: async (token, newPassword) => {
    
  const res = await fetch(`${BASE_URL}/auth/reset-password`, {
    method: 'POST',
    headers: getPublicHeaders(),
    body: JSON.stringify({ token, password: newPassword })
  });
  if (!res.ok) {
    const errData = await res.json();
    throw new Error(errData.message || 'Error al restablecer la contraseña');
  }
  return await res.json();

  },

  scanStudentCredential: async (matricula, groupId, date) => {
    const res = await fetch(`${BASE_URL}/attendance/scan-credential`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ matricula, groupId, date })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.message || 'Error al registrar credencial');
    }
    return await res.json();
  }
};
