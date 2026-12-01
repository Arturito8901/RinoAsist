import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle, CheckCircle2, Edit, Lock, Mail, RefreshCw, ShieldAlert, Trash2, UserX } from 'lucide-react';
import { api } from '../services/api';
import { notify, confirmAction } from '../services/feedback';

/**
 * Pestaña "Alumnos" del panel de administración: invitaciones, alumnos
 * registrados y solicitudes de baja. Maneja su propio estado y sus datos;
 * el modal de edición de alumno sigue en AdminDashboard (onEditAlumno).
 */
export default function AlumnosTab({
  assignmentOptions,
  isPastCycle = false,
  onEditAlumno,
  onDataChanged,
  reloadKey = 0,
}) {
  const [inviteStudentEmail, setInviteStudentEmail] = useState('');
  const [selectedGroupIdForInvite, setSelectedGroupIdForInvite] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState(false);
  const [inviteGroupSemesterFilter, setInviteGroupSemesterFilter] = useState('all');
  const [inviteGroupShiftFilter, setInviteGroupShiftFilter] = useState('all');
  const [alumnosData, setAlumnosData] = useState({ alumnos: [], invitaciones: [] });
  const [loadingAlumnosData, setLoadingAlumnosData] = useState(false);
  const [alumnosSearchQuery, setAlumnosSearchQuery] = useState('');
  const [invitationsSearchQuery, setInvitationsSearchQuery] = useState('');
  const [alumnosSemesterFilter, setAlumnosSemesterFilter] = useState('all');
  const [alumnosGroupFilter, setAlumnosGroupFilter] = useState('all');
  const [invitationsGroupFilter, setInvitationsGroupFilter] = useState('all');
  const [invitationsStatusFilter, setInvitationsStatusFilter] = useState('all');
  const [alumnosSubTab, setAlumnosSubTab] = useState('invitaciones');
  const [adminDropRequests, setAdminDropRequests] = useState([]);
  const [loadingDropRequests, setLoadingDropRequests] = useState(false);
  const [invitationsSemesterFilter, setInvitationsSemesterFilter] = useState('all');

  const loadData = useCallback(async () => {
    setLoadingAlumnosData(true);
    setLoadingDropRequests(true);
    try {
      const [data, dropRequests] = await Promise.all([
        api.getAlumnosOverview(),
        api.adminGetDropRequests(),
      ]);
      setAlumnosData(data);
      setAdminDropRequests(dropRequests);
    } catch (err) {
      console.error('Error loading alumnos overview data:', err);
    } finally {
      setLoadingAlumnosData(false);
      setLoadingDropRequests(false);
    }
  }, []);

  // reloadKey cambia cuando el panel edita un alumno desde su modal
  useEffect(() => {
    loadData();
  }, [loadData, reloadKey]);

  const filteredAlumnos = useMemo(() => {
    let list = alumnosData?.alumnos || [];
    if (alumnosSemesterFilter !== 'all') {
      list = list.filter(a => String(a.semestre) === String(alumnosSemesterFilter));
    }
    if (alumnosGroupFilter !== 'all') {
      list = list.filter(a => String(a.grupo_clave) === String(alumnosGroupFilter));
    }
    const query = alumnosSearchQuery.trim().toLowerCase();
    if (query) {
      list = list.filter(a => 
        (a.nombre || '').toLowerCase().includes(query) ||
        (a.correo || '').toLowerCase().includes(query) ||
        (a.matricula || '').toLowerCase().includes(query) ||
        (a.grupo_clave || '').toLowerCase().includes(query)
      );
    }
    return list;
  }, [alumnosData?.alumnos, alumnosSearchQuery, alumnosSemesterFilter, alumnosGroupFilter]);

  const filteredInvitations = useMemo(() => {
    let list = alumnosData?.invitaciones || [];
    if (invitationsSemesterFilter !== 'all') {
      list = list.filter(i => String(i.semestre) === String(invitationsSemesterFilter));
    }
    if (invitationsGroupFilter !== 'all') {
      list = list.filter(i => String(i.grupo_clave) === String(invitationsGroupFilter));
    }
    if (invitationsStatusFilter !== 'all') {
      list = list.filter(i => {
        const isExpired = new Date(i.expires_at) < new Date() && i.estatus === 'Pendiente';
        const displayStatus = isExpired ? 'Expirada' : i.estatus;
        return displayStatus.toLowerCase() === invitationsStatusFilter.toLowerCase();
      });
    }
    const query = invitationsSearchQuery.trim().toLowerCase();
    if (query) {
      list = list.filter(i => 
        (i.correo || '').toLowerCase().includes(query) ||
        (i.grupo_clave || '').toLowerCase().includes(query) ||
        (i.estatus || '').toLowerCase().includes(query)
      );
    }
    return list;
  }, [alumnosData?.invitaciones, invitationsSearchQuery, invitationsGroupFilter, invitationsStatusFilter, invitationsSemesterFilter]);

  const filteredGroupsForInvite = useMemo(() => {
    if (!assignmentOptions?.grupos) return [];
    return assignmentOptions.grupos.filter(g => {
      const semMatch = inviteGroupSemesterFilter === 'all' ? true : String(g.semestre) === String(inviteGroupSemesterFilter);
      const shiftMatch = inviteGroupShiftFilter === 'all' ? true : g.turno.toLowerCase() === inviteGroupShiftFilter.toLowerCase();
      return semMatch && shiftMatch;
    });
  }, [assignmentOptions?.grupos, inviteGroupSemesterFilter, inviteGroupShiftFilter]);

  const groupOptionsForAlumnos = useMemo(() => {
    if (!assignmentOptions?.grupos) return [];
    return assignmentOptions.grupos.filter(g => {
      if (g.clave === '*') return false;
      return alumnosSemesterFilter === 'all' ? true : String(g.semestre) === String(alumnosSemesterFilter);
    });
  }, [assignmentOptions?.grupos, alumnosSemesterFilter]);

  const groupOptionsForInvitations = useMemo(() => {
    if (!assignmentOptions?.grupos) return [];
    return assignmentOptions.grupos.filter(g => {
      if (g.clave === '*') return false;
      return invitationsSemesterFilter === 'all' ? true : String(g.semestre) === String(invitationsSemesterFilter);
    });
  }, [assignmentOptions?.grupos, invitationsSemesterFilter]);

  const handleSendStudentInvitation = async (e) => {
    e.preventDefault();
    let email = inviteStudentEmail.trim();
    if (!email || !selectedGroupIdForInvite) {
      setInviteError('Todos los campos son obligatorios.');
      return;
    }

    if (email.includes('@')) {
      email = email.split('@')[0];
    }
    email = `${email}@cuautitlan.tecnm.mx`;

    const institutionalPattern = /^[0-9]+@cuautitlan\.tecnm\.mx$/;
    if (!institutionalPattern.test(email)) {
      setInviteError('Introduce un número de control válido (ej: 223107422).');
      return;
    }

    setSendingInvite(true);
    setInviteError('');
    setInviteSuccess(false);

    try {
      await api.inviteStudent(email, selectedGroupIdForInvite);
      setInviteSuccess(true);
      setInviteStudentEmail('');
      loadData();
      setTimeout(() => {
        setInviteSuccess(false);
      }, 4000);
    } catch (err) {
      console.error("Error sending student invitation:", err);
      setInviteError(err.message || "Error al enviar la invitación.");
    } finally {
      setSendingInvite(false);
    }
  };

  const handleAdminApproveDropRequest = async (requestId, alumnoNombre, courseName) => {
    const confirmed = await confirmAction({
      title: 'Aprobar solicitud de baja',
      message: `¿Estás seguro de que deseas aprobar la baja del alumno "${alumnoNombre}" de la materia "${courseName}"? El alumno será desvinculado, perdiéndose todos sus registros de asistencia para esta clase. Esta acción no se puede deshacer.`,
      confirmLabel: 'Aprobar baja',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await api.adminApproveDropRequest(requestId);
      notify('Baja aprobada con éxito', 'success');
      await loadData();
      onDataChanged?.();
    } catch (err) {
      console.error(err);
      notify(err.message || 'No se pudo aprobar la solicitud.', 'error');
    }
  };

  const handleAdminRejectDropRequest = async (requestId, alumnoNombre, courseName) => {
    const confirmed = await confirmAction({
      title: 'Rechazar solicitud de baja',
      message: `¿Estás seguro de que deseas rechazar la baja del alumno "${alumnoNombre}" de la materia "${courseName}"? La solicitud se cancelará y el alumno permanecerá inscrito.`,
      confirmLabel: 'Rechazar',
      danger: false,
    });
    if (!confirmed) return;
    try {
      await api.adminRejectDropRequest(requestId);
      notify('Solicitud rechazada con éxito', 'success');
      await loadData();
    } catch (err) {
      console.error(err);
      notify(err.message || 'No se pudo rechazar la solicitud.', 'error');
    }
  };

  const handleDeleteAlumno = async (alumnoId, alumnoNombre) => {
    const confirmed = await confirmAction({
      title: 'Dar de baja alumno',
      message: `¿Estás seguro de que deseas dar de baja al alumno "${alumnoNombre}" del sistema? Su acceso será revocado y no aparecerá en las listas de asistencia activas. Su historial se preservará para reportes institucionales.`,
      confirmLabel: 'Confirmar baja',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await api.deleteAlumno(alumnoId);
      notify('Alumno dado de baja con éxito', 'success');
      await loadData();
    } catch (err) {
      console.error(err);
      notify(err.message || 'No se pudo dar de baja', 'error');
    }
  };

  const handleDeleteInvitation = async (invitacionId, invitationEmail) => {
    const confirmed = await confirmAction({
      title: 'Cancelar invitación',
      message: `¿Estás seguro de que deseas cancelar la invitación para "${invitationEmail}"? El enlace enviado por correo dejará de ser válido permanentemente.`,
      confirmLabel: 'Cancelar invitación',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await api.deleteInvitation(invitacionId);
      notify('Invitación cancelada con éxito', 'success');
      await loadData();
    } catch (err) {
      console.error(err);
      notify(err.message || 'No se pudo cancelar la invitación', 'error');
    }
  };

  return (
    <div className="space-y-6 text-left">
      <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm theme-transition flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex-grow">
          <h3 className="font-extrabold text-2xl">Gestión de Alumnos</h3>
          <p className="text-xs font-semibold text-txt-muted mt-1">
            Administra e invita alumnos al sistema y atiende solicitudes de baja escolar.
          </p>
        </div>
        <div className="flex bg-bg-surface border border-bdr-base rounded-xl p-1 theme-transition shrink-0">
          {[
            { id: 'invitaciones', label: 'Invitaciones y Alumnos' },
            { id: 'bajas', label: 'Solicitudes de Baja' }
          ].map((subTab) => (
            <button
              key={subTab.id}
              type="button"
              onClick={() => setAlumnosSubTab(subTab.id)}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer select-none relative ${
                alumnosSubTab === subTab.id
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-txt-muted hover:text-brand-primary'
              }`}
            >
              <span>{subTab.label}</span>
              {subTab.id === 'bajas' && adminDropRequests.length > 0 && (
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-rose-500 rounded-full border border-bg-card animate-pulse"></span>
              )}
            </button>
          ))}
        </div>
      </div>

      {alumnosSubTab === 'invitaciones' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fadeIn">
          <div className="lg:col-span-4 bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm theme-transition flex flex-col space-y-4 h-fit">
            <div>
              <h4 className="font-bold text-lg text-txt-base">Invitar Nuevo Alumno</h4>
              <p className="text-[11px] text-txt-muted mt-0.5">
                El alumno recibirá un correo para completar su registro en el grupo asignado.
              </p>
            </div>

            <form onSubmit={handleSendStudentInvitation} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-txt-muted uppercase tracking-widest block">
                  Número de Control / Correo
                </label>
                <div className="flex items-center bg-bg-surface border border-bdr-base focus-within:border-brand-primary rounded-xl overflow-hidden theme-transition">
                  <input
                    type="text"
                    required
                    value={inviteStudentEmail}
                    onChange={(e) => setInviteStudentEmail(e.target.value)}
                    placeholder="ej: 223107422"
                    className="flex-1 bg-transparent text-txt-base px-4 py-2.5 outline-none text-sm"
                  />
                  <span className="bg-bg-card border-l border-bdr-base text-txt-muted px-4 py-2.5 text-xs select-none font-bold font-mono theme-transition">
                    @cuautitlan.tecnm.mx
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-txt-muted uppercase tracking-widest block">
                  Filtrar por Semestre (Grupo)
                </label>
                <select
                  value={inviteGroupSemesterFilter}
                  onChange={(e) => {
                    setInviteGroupSemesterFilter(e.target.value);
                    setSelectedGroupIdForInvite('');
                  }}
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-3 py-2.5 outline-none text-sm theme-transition cursor-pointer"
                >
                  <option value="all">Todos los Semestres</option>
                  {Array.from({ length: 9 }, (_, i) => String(i + 1)).map(sem => (
                    <option key={sem} value={sem}>{sem}° Semestre</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-txt-muted uppercase tracking-widest block">
                  Filtrar por Turno (Grupo)
                </label>
                <select
                  value={inviteGroupShiftFilter}
                  onChange={(e) => {
                    setInviteGroupShiftFilter(e.target.value);
                    setSelectedGroupIdForInvite('');
                  }}
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-3 py-2.5 outline-none text-sm theme-transition cursor-pointer"
                >
                  <option value="all">Todos los Turnos</option>
                  <option value="Matutino">Matutino</option>
                  <option value="Vespertino">Vespertino</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-txt-muted uppercase tracking-widest block">
                  Grupo a Asignar
                </label>
                <select
                  required
                  value={selectedGroupIdForInvite}
                  onChange={(e) => setSelectedGroupIdForInvite(e.target.value)}
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-3 py-2.5 outline-none text-sm theme-transition cursor-pointer"
                >
                  <option value="">Selecciona un grupo...</option>
                  {filteredGroupsForInvite.map(g => (
                    <option key={g.id} value={g.id}>
                      {g.clave} - {g.turno} ({g.semestre}° Sem)
                    </option>
                  ))}
                </select>
              </div>

              {inviteError && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-500 text-xs rounded-xl flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{inviteError}</span>
                </div>
              )}

              {inviteSuccess && (
                <div className="p-3 bg-green-500/10 border border-green-500/20 text-green-500 text-xs rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>¡Invitación enviada con éxito!</span>
                </div>
              )}

              {isPastCycle ? (
                <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-600 dark:text-amber-400 text-xs font-semibold flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>Ciclo cerrado (solo lectura). No se pueden enviar invitaciones.</span>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={sendingInvite || !selectedGroupIdForInvite || !inviteStudentEmail}
                  className="w-full bg-brand-primary hover:bg-brand-hover disabled:opacity-50 text-white font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md select-none"
                >
                  {sendingInvite ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Enviando...</span>
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4" />
                      <span>Enviar Invitación</span>
                    </>
                  )}
                </button>
              )}
            </form>
          </div>

          <div className="lg:col-span-8 flex flex-col space-y-6 animate-fadeIn">
            <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm theme-transition flex flex-col space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h4 className="font-bold text-lg text-txt-base">Alumnos Registrados</h4>
                  <p className="text-xs font-semibold text-txt-muted">
                    {filteredAlumnos.length} de {alumnosData.alumnos?.length || 0} alumnos activos
                  </p>
                </div>
                
                <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                  <select
                    value={alumnosSemesterFilter}
                    onChange={(e) => {
                      setAlumnosSemesterFilter(e.target.value);
                      setAlumnosGroupFilter('all');
                    }}
                    className="bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-2.5 py-1.5 outline-none text-xs theme-transition cursor-pointer"
                  >
                    <option value="all">Semestre: Todos</option>
                    {Array.from({ length: 9 }, (_, i) => String(i + 1)).map(sem => (
                      <option key={sem} value={sem}>{sem}° Semestre</option>
                    ))}
                  </select>
                  <select
                    value={alumnosGroupFilter}
                    onChange={(e) => setAlumnosGroupFilter(e.target.value)}
                    className="bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-2.5 py-1.5 outline-none text-xs theme-transition cursor-pointer"
                  >
                    <option value="all">Grupo: Todos</option>
                    {groupOptionsForAlumnos.map(g => (
                      <option key={g.id} value={g.clave}>{g.clave}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={alumnosSearchQuery}
                    onChange={(e) => setAlumnosSearchQuery(e.target.value)}
                    placeholder="Buscar alumno..."
                    className="w-full sm:w-36 bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-3 py-1.5 outline-none text-xs theme-transition"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-bdr-base text-txt-muted text-[10px] font-extrabold uppercase tracking-wider">
                      <th className="py-3 px-4">Nombre Completo</th>
                      <th className="py-3 px-4">No. Control</th>
                      <th className="py-3 px-4">Correo</th>
                      <th className="py-3 px-4 text-center">Semestre</th>
                      <th className="py-3 px-4 text-center">Grupo Clave</th>
                      <th className="py-3 px-4 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-bdr-base/40 text-xs">
                    {loadingAlumnosData ? (
                      <tr>
                        <td colSpan="6" className="py-8 text-center text-txt-muted">
                          <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
                          <span>Cargando alumnos...</span>
                        </td>
                      </tr>
                    ) : filteredAlumnos.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-8 text-center text-txt-muted italic">
                          No se encontraron alumnos registrados.
                        </td>
                      </tr>
                    ) : (
                      filteredAlumnos.map(al => (
                        <tr key={al.id} className="hover:bg-bg-surface/30 theme-transition">
                          <td className="py-3.5 px-4 font-semibold text-txt-base">{al.nombre}</td>
                          <td className="py-3.5 px-4 text-txt-subtle font-mono">{al.matricula}</td>
                          <td className="py-3.5 px-4 text-txt-muted">{al.correo}</td>
                          <td className="py-3.5 px-4 text-center font-bold text-txt-subtle">{al.semestre}°</td>
                          <td className="py-3.5 px-4 text-center">
                            <span className="px-2.5 py-1 bg-brand-primary/10 text-brand-primary font-bold rounded-lg text-[10px] border border-brand-primary/20">
                              {al.grupo_clave || 'Sin Grupo'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {!isPastCycle ? (
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onEditAlumno(al)}
                                  className="p-1 text-txt-muted hover:text-brand-primary rounded-lg hover:bg-brand-primary/10 transition-all cursor-pointer"
                                  title="Editar alumno"
                                >
                                  <Edit className="w-4.5 h-4.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAlumno(al.id, al.nombre)}
                                  className="p-1 text-txt-muted hover:text-rose-500 rounded-lg hover:bg-rose-500/10 transition-all cursor-pointer"
                                  title="Dar de baja alumno"
                                >
                                  <UserX className="w-4.5 h-4.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-txt-muted/30 text-xs">-</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm theme-transition flex flex-col space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h4 className="font-bold text-lg text-txt-base">Historial y Estatus de Invitaciones</h4>
                  <p className="text-xs font-semibold text-txt-muted">
                    {filteredInvitations.length} de {alumnosData.invitaciones?.length || 0} invitaciones totales
                  </p>
                </div>
                
                <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                   <select
                     value={invitationsSemesterFilter}
                     onChange={(e) => {
                       setInvitationsSemesterFilter(e.target.value);
                       setInvitationsGroupFilter('all');
                     }}
                     className="bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-2.5 py-1.5 outline-none text-xs theme-transition cursor-pointer"
                   >
                     <option value="all">Semestre: Todos</option>
                     {Array.from({ length: 9 }, (_, i) => String(i + 1)).map(sem => (
                       <option key={sem} value={sem}>{sem}° Semestre</option>
                     ))}
                   </select>
                   <select
                     value={invitationsGroupFilter}
                     onChange={(e) => setInvitationsGroupFilter(e.target.value)}
                     className="bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-2.5 py-1.5 outline-none text-xs theme-transition cursor-pointer"
                   >
                     <option value="all">Grupo: Todos</option>
                     {groupOptionsForInvitations.map(g => (
                       <option key={g.id} value={g.clave}>{g.clave}</option>
                     ))}
                   </select>
                  <select
                    value={invitationsStatusFilter}
                    onChange={(e) => setInvitationsStatusFilter(e.target.value)}
                    className="bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-2.5 py-1.5 outline-none text-xs theme-transition cursor-pointer"
                  >
                    <option value="all">Estatus: Todos</option>
                    <option value="pendiente">Pendiente</option>
                    <option value="aceptada">Aceptada</option>
                    <option value="expirada">Expirada</option>
                  </select>
                  <input
                    type="text"
                    value={invitationsSearchQuery}
                    onChange={(e) => setInvitationsSearchQuery(e.target.value)}
                    placeholder="Buscar invitación..."
                    className="w-full sm:w-36 bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-3 py-1.5 outline-none text-xs theme-transition"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-bdr-base text-txt-muted text-[10px] font-extrabold uppercase tracking-wider">
                      <th className="py-3 px-4">Correo Destinatario</th>
                      <th className="py-3 px-4">Grupo Asignado</th>
                      <th className="py-3 px-4 text-center">Fecha Envío</th>
                      <th className="py-3 px-4 text-center">Expiración</th>
                      <th className="py-3 px-4 text-center">Estatus</th>
                      <th className="py-3 px-4 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-bdr-base/40 text-xs">
                    {loadingAlumnosData ? (
                      <tr>
                        <td colSpan="6" className="py-8 text-center text-txt-muted">
                          <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
                          <span>Cargando historial...</span>
                        </td>
                      </tr>
                    ) : filteredInvitations.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-8 text-center text-txt-muted italic">
                          No hay invitaciones registradas.
                        </td>
                      </tr>
                    ) : (
                      filteredInvitations.map(inv => {
                        const isExpired = new Date(inv.expires_at) < new Date() && inv.estatus === 'Pendiente';
                        const displayStatus = isExpired ? 'Expirada' : inv.estatus;
                        
                        let badgeClass = "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
                        if (displayStatus === 'Aceptada' || displayStatus === 'aceptada') badgeClass = "bg-green-500/10 text-green-500 border-green-500/20";
                        if (displayStatus === 'Expirada' || displayStatus === 'expirada') badgeClass = "bg-red-500/10 text-red-500 border-red-500/20";

                        return (
                          <tr key={inv.id} className="hover:bg-bg-surface/30 theme-transition">
                            <td className="py-3.5 px-4 font-semibold text-txt-base">{inv.correo}</td>
                            <td className="py-3.5 px-4 font-semibold text-brand-primary">{inv.grupo_clave}</td>
                            <td className="py-3.5 px-4 text-center text-txt-muted">
                              {new Date(inv.creado_en).toLocaleDateString()}
                            </td>
                            <td className="py-3.5 px-4 text-center text-txt-muted">
                              {new Date(inv.expires_at).toLocaleDateString()}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <span className={`px-2.5 py-1 border rounded-full font-bold text-[9px] uppercase tracking-wider ${badgeClass}`}>
                                {displayStatus}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              {!isPastCycle && inv.estatus.toLowerCase() !== 'aceptada' ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteInvitation(inv.id, inv.correo)}
                                  className="p-1 text-txt-muted hover:text-rose-500 rounded-lg hover:bg-rose-500/10 transition-all cursor-pointer"
                                  title="Cancelar invitación"
                                >
                                  <Trash2 className="w-4.5 h-4.5" />
                                </button>
                              ) : (
                                <span className="text-txt-muted/30 text-xs">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {alumnosSubTab === 'bajas' && (
        <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm theme-transition flex flex-col space-y-4 animate-fadeIn">
          <div>
            <h4 className="font-bold text-lg text-txt-base">Solicitudes de Baja de Materia</h4>
            <p className="text-xs font-semibold text-txt-muted">
              {adminDropRequests.length} solicitudes pendientes de revisión
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-bdr-base text-txt-muted text-[10px] font-extrabold uppercase tracking-wider">
                  <th className="py-3 px-4">Alumno</th>
                  <th className="py-3 px-4">Matrícula</th>
                  <th className="py-3 px-4">Materia</th>
                  <th className="py-3 px-4 text-center">Grupo</th>
                  <th className="py-3 px-4 text-center">Semestre</th>
                  <th className="py-3 px-4 text-center">Fecha Solicitud</th>
                  <th className="py-3 px-4 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-bdr-base/40 text-xs">
                {loadingDropRequests ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-txt-muted">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
                      <span>Cargando solicitudes...</span>
                    </td>
                  </tr>
                ) : adminDropRequests.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-txt-muted italic">
                      No hay solicitudes de baja pendientes.
                    </td>
                  </tr>
                ) : (
                  adminDropRequests.map(req => (
                    <tr key={req.id} className="hover:bg-bg-surface/30 theme-transition">
                      <td className="py-3.5 px-4 font-semibold text-txt-base">{req.alumno_nombre}</td>
                      <td className="py-3.5 px-4 font-mono text-txt-subtle">{req.alumno_matricula}</td>
                      <td className="py-3.5 px-4 text-txt-base font-semibold">{req.materia_nombre}</td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="px-2.5 py-1 bg-brand-primary/10 text-brand-primary font-bold rounded-lg text-[10px] border border-brand-primary/20">
                          {req.grupo_clave}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-txt-subtle">{req.grupo_semestre}°</td>
                      <td className="py-3.5 px-4 text-center text-txt-muted">
                        {new Date(req.creado_en).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleAdminApproveDropRequest(req.id, req.alumno_nombre, req.materia_nombre)}
                            className="py-1 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[10px] shadow-sm active:scale-95 transition-all cursor-pointer flex items-center gap-1"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Aprobar
                          </button>
                          <button
                            onClick={() => handleAdminRejectDropRequest(req.id, req.alumno_nombre, req.materia_nombre)}
                            className="py-1 px-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-[10px] shadow-sm active:scale-95 transition-all cursor-pointer flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Rechazar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
