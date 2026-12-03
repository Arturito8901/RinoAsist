import { useState, useEffect, useMemo, useRef, Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLoadError from '../DashboardLoadError';
import { api, getSchoolCycle, getRealSchoolCycle, isPastSchoolCycle } from '../../services/api';
import ThemeToggle from '../ThemeToggle';
// Las pestañas pesadas se descargan sólo cuando el administrador las abre
// y se precargan al pasar el cursor por su entrada del menú lateral.
const TAB_LOADERS = {
  desersion: () => import('../DesersionTab'),
  justificantes: () => import('../JustificantesTab'),
  grupos: () => import('../GruposTab'),
  asignaciones: () => import('../AsignacionesTab'),
  alumnos: () => import('../AlumnosTab'),
  docentes: () => import('../DocentesTab'),
  resumen: () => import('../ResumenTab'),
};
const prefetchTab = (id) => { TAB_LOADERS[id]?.().catch(() => {}); };
const DesersionTab = lazy(TAB_LOADERS.desersion);
const JustificantesTab = lazy(TAB_LOADERS.justificantes);
const GruposTab = lazy(TAB_LOADERS.grupos);
const AsignacionesTab = lazy(TAB_LOADERS.asignaciones);
const AlumnosTab = lazy(TAB_LOADERS.alumnos);
const DocentesTab = lazy(TAB_LOADERS.docentes);
const ResumenTab = lazy(TAB_LOADERS.resumen);

const TabLoader = () => (
  <div role="status" aria-live="polite" className="flex items-center justify-center gap-3 py-24 text-sm font-semibold text-txt-muted">
    <span className="w-5 h-5 rounded-full border-2 border-brand-primary/20 border-t-brand-primary animate-spin" aria-hidden="true" />
    Cargando sección...
  </div>
);
import AdminSidebar from './AdminSidebar';
import { notify, confirmAction } from '../../services/feedback';
import { Calendar, Menu, AlertTriangle, RefreshCw, Layers, ChevronDown, BookOpen, Trash2, CheckCircle2, Lock, UploadCloud, FileSpreadsheet, ArrowRight } from 'lucide-react';



export default function AdminDashboard({ user }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem("admin_sidebar_collapsed") === "1"; } catch { return false; }
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [activeTab, setActiveTab] = useState('resumen');
  const mainContentRef = useRef(null);
  const [selectedWeek, setSelectedWeek] = useState('w1');

  const [isCycleDropdownOpen, setIsCycleDropdownOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importingExcel, setImportingExcel] = useState(false);
  const [importStats, setImportStats] = useState(null);
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState(false);
  const [periodosList, setPeriodosList] = useState([]);
  const [selectedImportPeriodoId, setSelectedImportPeriodoId] = useState('');

  // Intersemestral states
  const [interClasses, setInterClasses] = useState([]);
  const [selectedInterClassId, setSelectedInterClassId] = useState(null);
  const [interStudents, setInterStudents] = useState([]);
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [studentSearchResults, setStudentSearchResults] = useState([]);
  const [loadingInterData, setLoadingInterData] = useState(false);
  const [showAllTeachersInInter, setShowAllTeachersInInter] = useState(false);
  const [allAlumnosList, setAllAlumnosList] = useState([]);

  const getCycleSafeStr = () => {
    const cycle = getSchoolCycle();
    return typeof cycle === 'string' ? cycle : '';
  };

  const isIntersemestral = getCycleSafeStr().toUpperCase().includes("INTER");
  const isPastCycle = isPastSchoolCycle(getSchoolCycle());


  const getAvailableCycles = (currentClave) => {
    const baseClave = "2026-1";
    const cycles = [baseClave];
    let tempClave = baseClave;
    
    let safetyCounter = 0;
    let targetFutureCycles = 2;
    let foundCurrent = (tempClave === currentClave);
    let futureCount = 0;

    while (safetyCounter < 50) {
      if (foundCurrent) {
        futureCount++;
        if (futureCount > targetFutureCycles) {
          break;
        }
      }

      const isInter = tempClave.toUpperCase().includes("INTER");
      const yearMatch = tempClave.match(/\d{4}/);
      const year = yearMatch ? parseInt(yearMatch[0]) : new Date().getFullYear();
      
      if (isInter) {
        if (tempClave.endsWith("-1") || tempClave.endsWith(" 1")) {
          tempClave = `${year}-2`;
        } else {
          tempClave = `${year + 1}-1`;
        }
      } else {
        if (tempClave.endsWith("-1") || tempClave.endsWith(" 1")) {
          tempClave = `Inter ${year}-1`;
        } else {
          tempClave = `Inter ${year}-2`;
        }
      }

      if (!cycles.includes(tempClave)) {
        cycles.push(tempClave);
      }

      if (tempClave === currentClave) {
        foundCurrent = true;
      }
      
      safetyCounter++;
    }

    if (!cycles.includes(currentClave) && currentClave) {
      cycles.unshift(currentClave);
    }

    return cycles;
  };

  const schoolCyclesList = getAvailableCycles(getSchoolCycle());

  // Load intersemestral classes
  const loadIntersemestralData = async () => {
    if (!isIntersemestral) return;
    setLoadingInterData(true);
    try {
      const classes = await api.getIntersemestralClasses();
      setInterClasses(classes);
      
      if (classes.length > 0) {
        setSelectedInterClassId(prev => {
          if (prev && classes.some(c => c.id === prev)) return prev;
          return classes[0].id;
        });
      } else {
        setSelectedInterClassId(null);
      }
    } catch (err) {
      console.error("Error loading intersemestral classes:", err);
    } finally {
      setLoadingInterData(false);
    }
  };

  const refreshDashboardData = async () => {
    try {
      const summaryData = await api.getAdminSummary();
      setAdminData(summaryData);
      if (adminSelectedTeacherId) {
        const details = await api.getTeacherOverview(adminSelectedTeacherId, selectedWeek, getSchoolCycle());
        setAdminTeacherDetail(details);
      }
    } catch (err) {
      console.error("Error refreshing dashboard data:", err);
    }
  };

  // Load classes on cycle/tab change
  useEffect(() => {
    if (isIntersemestral && activeTab === 'resumen') {
      loadIntersemestralData();
      
      // Load all students for the search autocomplete
      api.getAlumnosOverview()
        .then(data => {
          const list = Array.isArray(data) ? data : (data.alumnos || []);
          setAllAlumnosList(list);
        })
        .catch(err => console.error("Error loading all alumnos:", err));
    }
  }, [isIntersemestral, activeTab]);

  // Load students for selected class
  useEffect(() => {
    if (isIntersemestral && selectedInterClassId) {
      api.getIntersemestralStudents(selectedInterClassId)
        .then(data => setInterStudents(data))
        .catch(err => console.error("Error loading class students:", err));
    } else {
      setInterStudents([]);
    }
  }, [selectedInterClassId, isIntersemestral]);

  // Client-side search autocomplete filter
  useEffect(() => {
    if (studentSearchQuery.trim().length > 1) {
      const q = studentSearchQuery.toLowerCase();
      const filtered = allAlumnosList.filter(a => 
        (a.name || '').toLowerCase().includes(q) || 
        (a.email || '').toLowerCase().includes(q) || 
        (a.matricula || '').toLowerCase().includes(q)
      );
      setStudentSearchResults(filtered.slice(0, 5));
    } else {
      setStudentSearchResults([]);
    }
  }, [studentSearchQuery, allAlumnosList]);


  // Enroll student
  const handleEnrollStudent = async (alumno) => {
    if (!selectedInterClassId) return;
    
    const isEnrolled = interStudents.some(s => s.id === alumno.id);
    if (isEnrolled) {
      notify("El alumno ya está inscrito en esta materia.", 'warning');
      return;
    }

    const currentClass = interClasses.find(c => c.id === selectedInterClassId);
    if (currentClass && currentClass.alumnos_inscritos >= currentClass.grupo_cupo) {
      notify(`No se puede inscribir: Cupo límite de ${currentClass.grupo_cupo} alcanzado.`, 'warning');
      return;
    }

    try {
      await api.enrollStudentIntersemestral(alumno.id, selectedInterClassId);
      setStudentSearchQuery('');
      setStudentSearchResults([]);
      await loadIntersemestralData();
      const updatedList = await api.getIntersemestralStudents(selectedInterClassId);
      setInterStudents(updatedList);
    } catch (err) {
      notify(err.message || 'Error al inscribir al alumno', 'error');
    }
  };

  // Deregister student
  const handleDeregisterStudent = async (alumnoId) => {
    if (!selectedInterClassId) return;
    if (!(await confirmAction({ title: 'Desvincular alumno', message: '¿Seguro que deseas desvincular a este alumno de la materia?', confirmLabel: 'Desvincular', danger: true }))) return;

    try {
      await api.deregisterStudentIntersemestral(alumnoId, selectedInterClassId);
      await loadIntersemestralData();
      await refreshDashboardData();
      const updatedList = await api.getIntersemestralStudents(selectedInterClassId);
      setInterStudents(updatedList);
    } catch (err) {
      notify(err.message || 'Error al desvincular al alumno', 'error');
    }
  };

  // Save capacity

  // Save schedule (horario)

  // Delete intersemestral class
  const handleDeleteInterClass = async (classId, materiaNombre) => {
    if (!(await confirmAction({ title: 'Eliminar materia', message: `Se eliminará "${materiaNombre}" de este periodo intersemestral, junto con todas sus inscripciones.`, confirmLabel: 'Eliminar materia', danger: true }))) {
      return;
    }
    try {
      await api.deleteAssignment(classId);
      await loadIntersemestralData();
      await refreshDashboardData();
      if (selectedInterClassId === classId) {
        setSelectedInterClassId(null);
      }
    } catch (err) {
      notify(err.message || 'Error al eliminar la materia', 'error');
    }
  };

  // Clear all intersemestral classes
  const handleClearAllInterClasses = async () => {
    if (!(await confirmAction({ title: 'Vaciar todo el ciclo', message: 'Se eliminarán todos los horarios, materias y asignaciones de este ciclo, y los alumnos quedarán sin clases. Esta acción no se puede deshacer.', confirmLabel: 'Sí, vaciar el ciclo', danger: true }))) {
      return;
    }
    
    try {
      await api.clearIntersemestralClasses();
      setSelectedInterClassId(null);
      await loadIntersemestralData();
      await refreshDashboardData();
      notify("Se han eliminado todos los horarios y asignaciones del ciclo escolar activo con éxito.", 'success');
    } catch (err) {
      notify(err.message || 'Error al vaciar materias del periodo activo', 'error');
    }
  };

  const handleCycleChange = async (cycleClave) => {
    try {
      setLoading(true);
      localStorage.setItem('selected_school_cycle', cycleClave);
      await api.setActivePeriodoByClave(cycleClave);
      window.location.reload();
    } catch (err) {
      notify(err.message || 'Error al cambiar de ciclo escolar', 'error');
      setLoading(false);
    }
  };

  const handleImportHorarios = async (e) => {
    e.preventDefault();
    if (!importFile) {
      setImportError('Por favor selecciona un archivo Excel');
      return;
    }
    if (!selectedImportPeriodoId) {
      setImportError('Por favor selecciona el ciclo escolar destino');
      return;
    }

    setImportingExcel(true);
    setImportError('');
    setImportSuccess(false);
    setImportStats(null);

    try {
      const result = await api.importAssignments(importFile, selectedImportPeriodoId);
      setImportSuccess(true);
      setImportStats(result.stats);
      setImportFile(null);
      
      const fileInput = document.getElementById('excel-file-input-modal');
      if (fileInput) fileInput.value = '';

      const data = await api.getAdminSummary({ search: adminSearch, shift: adminShift, week: selectedWeek });
      setAdminData(data);
    } catch (err) {
      setImportError(err.message || 'Error al procesar la importación');
    } finally {
      setImportingExcel(false);
    }
  };


  const [adminData, setAdminData] = useState(null);
  const [alumnosReloadKey, setAlumnosReloadKey] = useState(0);
  const [assignmentOptions, setAssignmentOptions] = useState({ docentes: [], materias: [], grupos: [] });
  const [loadingAssignmentOptions, setLoadingAssignmentOptions] = useState(false);

  const [adminSearch, setAdminSearch] = useState('');
  const [adminShift, setAdminShift] = useState('all');
  const [adminSelectedTeacherId, setAdminSelectedTeacherId] = useState(null);
  const [adminTeacherDetail, setAdminTeacherDetail] = useState(null);
  const [loadingTeacherDetail, setLoadingTeacherDetail] = useState(false);

  const displayedDocentes = useMemo(() => {
    if (!adminData?.docentes) return [];
    if (!isIntersemestral || showAllTeachersInInter) return adminData.docentes;
    const activeTeacherIds = new Set(interClasses.map(c => c.docente_id));
    return adminData.docentes.filter(d => activeTeacherIds.has(d.docente_id));
  }, [adminData?.docentes, isIntersemestral, interClasses, showAllTeachersInInter]);

  // Adjust selected teacher based on filtered list in Intersemestral
  useEffect(() => {
    if (isIntersemestral && displayedDocentes.length > 0) {
      const isSelectedValid = displayedDocentes.some(d => d.docente_id === adminSelectedTeacherId);
      if (!isSelectedValid) {
        setAdminSelectedTeacherId(displayedDocentes[0].docente_id);
      }
    }
  }, [displayedDocentes, adminSelectedTeacherId, isIntersemestral]);

  const [showRiskModal, setShowRiskModal] = useState(false);
  const [showEditTeacherModal, setShowEditTeacherModal] = useState(false);
  const [editTeacherName, setEditTeacherName] = useState('');
  const [editTeacherEmail, setEditTeacherEmail] = useState('');
  const [editTeacherShift, setEditTeacherShift] = useState('Matutino');
  const [savingEditTeacher, setSavingEditTeacher] = useState(false);

  const [showEditStudentModal, setShowEditStudentModal] = useState(false);
  const [editStudentId, setEditStudentId] = useState(null);
  const [editStudentName, setEditStudentName] = useState('');
  const [editStudentEmail, setEditStudentEmail] = useState('');
  const [editStudentMatricula, setEditStudentMatricula] = useState('');
  const [editStudentGroupId, setEditStudentGroupId] = useState('');
  const [savingEditStudent, setSavingEditStudent] = useState(false);
  const [editStudentError, setEditStudentError] = useState('');

  const [showCreateTeacherModal, setShowCreateTeacherModal] = useState(false);
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newTeacherEmail, setNewTeacherEmail] = useState('');
  const [newTeacherShift, setNewTeacherShift] = useState('Matutino');
  const [savingNewTeacher, setSavingNewTeacher] = useState(false);

  const [showAssignClassModal, setShowAssignClassModal] = useState(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedGroupIdForClass, setSelectedGroupIdForClass] = useState('');
  const [assignedClassSchedule, setAssignedClassSchedule] = useState('');
  const [savingAssignment, setSavingAssignment] = useState(false);


  const [selectedGroupIdForMateria, setSelectedGroupIdForMateria] = useState('');

  const [selectedDocenteIdForGroup, setSelectedDocenteIdForGroup] = useState('');
  const [groupAssignmentSchedule, setGroupAssignmentSchedule] = useState('');


  const [selectedScheduleSlots, setSelectedScheduleSlots] = useState([]);

  // States for interactive schedule editor
  const [isEditingSchedule, setIsEditingSchedule] = useState(false);
  const [draggedClass, setDraggedClass] = useState(null);
  const [selectedSlotForQuickAssign, setSelectedSlotForQuickAssign] = useState(null);
  const [showQuickAssignModal, setShowQuickAssignModal] = useState(false);
  const [quickAssignSubjectId, setQuickAssignSubjectId] = useState('');
  const [quickAssignGroupId, setQuickAssignGroupId] = useState('');
  const [quickAssignDuration, setQuickAssignDuration] = useState(2);
  const [editingClassData, setEditingClassData] = useState(null);
  const [showEditClassModal, setShowEditClassModal] = useState(false);
  const [editClassDay, setEditClassDay] = useState('Lunes');
  const [editClassStartHour, setEditClassStartHour] = useState(7);
  const [editClassDuration, setEditClassDuration] = useState(2);
  const [savingQuickAssignment, setSavingQuickAssignment] = useState(false);
  const [quickAssignmentError, setQuickAssignmentError] = useState('');
  const [savingClassEdit, setSavingClassEdit] = useState(false);
  const [classEditError, setClassEditError] = useState('');

  // Temporary group creation state variables
  const [showCreateTempGroupModal, setShowCreateTempGroupModal] = useState(false);
  const [tempGroupClave, setTempGroupClave] = useState('');
  const [tempGroupTurno, setTempGroupTurno] = useState('Matutino');
  const [tempGroupCupo, setTempGroupCupo] = useState(30);
  const [tempGroupSemestre, setTempGroupSemestre] = useState(1);


  const [savingTempGroup, setSavingTempGroup] = useState(false);
  const [tempGroupError, setTempGroupError] = useState('');
  const [resizingData, setResizingData] = useState(null);

  // Local transaction states for editing session safety
  const [backupGrupos, setBackupGrupos] = useState([]);
  const [editableGrupos, setEditableGrupos] = useState([]);
  const [pendingDeletions, setPendingDeletions] = useState([]);
  const [savingScheduleChanges, setSavingScheduleChanges] = useState(false);


  const formatHorario = (selectedSlots) => {
    if (!selectedSlots || selectedSlots.length === 0) return '';
    const dayMap = {};
    selectedSlots.forEach(slot => {
      if (!dayMap[slot.day]) dayMap[slot.day] = [];
      dayMap[slot.day].push(slot.hour);
    });
    const dayOrder = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa'];
    const formattedSegments = [];
    dayOrder.forEach(day => {
      if (!dayMap[day]) return;
      const hours = dayMap[day].sort((a, b) => a - b);
      const blocks = [];
      let start = hours[0];
      let prev = hours[0];
      for (let i = 1; i < hours.length; i++) {
        if (hours[i] === prev + 1) {
          prev = hours[i];
        } else {
          blocks.push(`${start}-${prev + 1}`);
          start = hours[i];
          prev = hours[i];
        }
      }
      blocks.push(`${start}-${prev + 1}`);
      formattedSegments.push(`${day} ${blocks.join('/')}`);
    });
    return formattedSegments.join(', ');
  };

  // Helper functions and event handlers for interactive schedule editor
  const parseScheduleBlocks = (scheduleStr) => {
    if (!scheduleStr || scheduleStr === 'Sin horario' || scheduleStr === 'Horario no especificado') return [];
    const blocks = [];
    const segments = scheduleStr.split(',').map(s => s.trim());
    segments.forEach(seg => {
      const spaceIndex = seg.indexOf(' ');
      if (spaceIndex === -1) return;
      const dayAbbrev = seg.substring(0, spaceIndex).trim();
      
      let day = 'Lunes';
      if (/lu/i.test(dayAbbrev)) day = 'Lunes';
      else if (/ma/i.test(dayAbbrev)) day = 'Martes';
      else if (/mi/i.test(dayAbbrev)) day = 'Miércoles';
      else if (/ju/i.test(dayAbbrev)) day = 'Jueves';
      else if (/vi/i.test(dayAbbrev)) day = 'Viernes';
      else return;
      
      const timeParts = seg.substring(spaceIndex + 1).split('/');
      timeParts.forEach(tp => {
        const hours = tp.split('-').map(h => parseInt(h));
        if (hours.length === 2 && !isNaN(hours[0]) && !isNaN(hours[1])) {
          const startHour = hours[0];
          const endHour = hours[1];
          blocks.push({
            day,
            startHour,
            endHour,
            duration: endHour - startHour
          });
        }
      });
    });
    return blocks;
  };

  const getTeacherBlocks = (grupos) => {
    const allBlocks = [];
    if (!grupos) return allBlocks;
    grupos.forEach(cls => {
      const blocks = parseScheduleBlocks(cls.schedule);
      blocks.forEach((block, idx) => {
        allBlocks.push({
          ...cls,
          blockId: `${cls.id}-${block.day}-${block.startHour}-${idx}`,
          day: block.day,
          startHour: block.startHour,
          endHour: block.endHour,
          duration: block.duration
        });
      });
    });
    return allBlocks;
  };

  const formatScheduleBlocks = (blocks) => {
    const dayNameMap = {
      'Lunes': 'Lu',
      'Martes': 'Ma',
      'Miércoles': 'Mi',
      'Jueves': 'Ju',
      'Viernes': 'Vi'
    };

    const dayMap = {};
    blocks.forEach(b => {
      const abbrev = dayNameMap[b.day] || b.day;
      if (!dayMap[abbrev]) dayMap[abbrev] = [];
      dayMap[abbrev].push({ start: b.startHour, end: b.startHour + b.duration });
    });

    const dayOrder = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi'];
    const segments = [];
    dayOrder.forEach(dayAbbrev => {
      if (dayMap[dayAbbrev] && dayMap[dayAbbrev].length > 0) {
        const sorted = dayMap[dayAbbrev].sort((a, b) => a.start - b.start);
        const timeParts = sorted.map(b => `${b.start}-${b.end}`);
        segments.push(`${dayAbbrev} ${timeParts.join('/')}`);
      }
    });

    return segments.join(', ');
  };

  const getVisibleHours = (grupos, shift) => {
    let minHour = shift === 'Vespertino' ? 14 : 7;
    let maxHour = shift === 'Vespertino' ? 22 : 15;

    const blocks = getTeacherBlocks(grupos);
    blocks.forEach(b => {
      if (b.startHour < minHour) minHour = b.startHour;
      if (b.endHour > maxHour) maxHour = b.endHour;
    });

    const hours = [];
    for (let h = minHour; h < maxHour; h++) {
      hours.push(h);
    }
    return { hours, minHour, maxHour };
  };

  const ensureAssignmentOptions = async () => {
    if (!assignmentOptions || !assignmentOptions.materias || assignmentOptions.materias.length === 0) {
      setLoadingAssignmentOptions(true);
      try {
        const options = await api.getAssignmentOptions();
        setAssignmentOptions(options);
        return options;
      } catch (err) {
        console.error("Error loading assignment options:", err);
      } finally {
        setLoadingAssignmentOptions(false);
      }
    }
    return assignmentOptions;
  };

  const handleStartEditing = () => {
    const currentList = adminTeacherDetail.data?.grupos || [];
    setBackupGrupos(JSON.parse(JSON.stringify(currentList)));
    setEditableGrupos(JSON.parse(JSON.stringify(currentList)));
    setPendingDeletions([]);
    setIsEditingSchedule(true);
  };

  const handleCancelChanges = () => {
    setEditableGrupos([]);
    setBackupGrupos([]);
    setPendingDeletions([]);
    setIsEditingSchedule(false);
  };

  const handleSaveChanges = async () => {
    setSavingScheduleChanges(true);
    try {
      const promises = [];

      // 1. Process Deletions
      pendingDeletions.forEach(id => {
        if (!id.startsWith('temp-')) {
          promises.push(api.deleteAssignment(id));
        }
      });

      // 2. Process Creations and Updates
      editableGrupos.forEach(item => {
        if (item.id.startsWith('temp-')) {
          promises.push(api.createAssignment({
            docente_id: adminSelectedTeacherId,
            materia_id: item.materia_id,
            grupo_id: item.grupo_id,
            horario: item.schedule
          }));
        } else {
          const original = backupGrupos.find(g => g.id === item.id);
          if (original && original.schedule !== item.schedule) {
            promises.push(api.updateAssignment(item.id, item.schedule));
          }
        }
      });

      await Promise.all(promises);

      const overview = await api.getTeacherOverview(adminSelectedTeacherId, selectedWeek);
      setAdminTeacherDetail(prev => ({
        ...prev,
        data: overview
      }));

      const updatedAdminSummary = await api.getAdminSummary({ search: adminSearch, shift: adminShift, week: selectedWeek });
      setAdminData(updatedAdminSummary);

      setIsEditingSchedule(false);
      setPendingDeletions([]);
      setEditableGrupos([]);
      setBackupGrupos([]);

      notify(`Horario guardado`, 'success');
    } catch (err) {
      console.error("Error saving schedule changes:", err);
      notify(err.message || "Error al guardar los cambios del horario.", 'error');
    } finally {
      setSavingScheduleChanges(false);
    }
  };

  const handleDragStart = (e, cls) => {
    if (!isEditingSchedule) return;
    setDraggedClass(cls);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    if (!isEditingSchedule) return;
    e.preventDefault();
  };

  const handleDrop = (e, targetDay, targetStartHour) => {
    if (!isEditingSchedule || !draggedClass) return;
    e.preventDefault();

    const assignmentId = draggedClass.id;
    const originalDay = draggedClass.day;
    const originalStartHour = draggedClass.startHour;
    
    setEditableGrupos(prev => {
      return prev.map(g => {
        if (g.id === assignmentId) {
          const blocks = parseScheduleBlocks(g.schedule);
          const blockToUpdate = blocks.find(b => b.day === originalDay && b.startHour === originalStartHour);
          if (blockToUpdate) {
            blockToUpdate.day = targetDay;
            blockToUpdate.startHour = targetStartHour;
            blockToUpdate.endHour = targetStartHour + blockToUpdate.duration;
          }
          return {
            ...g,
            schedule: formatScheduleBlocks(blocks)
          };
        }
        return g;
      });
    });
    setDraggedClass(null);
  };

  const handleResizeMouseDown = (e, cls) => {
    if (!isEditingSchedule) return;
    e.preventDefault();
    e.stopPropagation();

    setResizingData({
      classId: cls.id,
      blockId: cls.blockId,
      day: cls.day,
      startHour: cls.startHour,
      initialDuration: cls.duration,
      currentDuration: cls.duration,
      startY: e.clientY
    });
  };

  useEffect(() => {
    if (!resizingData) return;

    const handleMouseMove = (e) => {
      const deltaY = e.clientY - resizingData.startY;
      const rowHeight = 60;
      const deltaHours = Math.round(deltaY / rowHeight);
      const newDuration = Math.max(1, Math.min(4, resizingData.initialDuration + deltaHours));
      
      setResizingData(prev => ({
        ...prev,
        currentDuration: newDuration
      }));
    };

    const handleMouseUp = () => {
      const finalData = resizingData;
      setResizingData(null);

      if (!finalData || finalData.currentDuration === finalData.initialDuration) return;

      setEditableGrupos(prev => {
        return prev.map(g => {
          if (g.id === finalData.classId) {
            const blocks = parseScheduleBlocks(g.schedule);
            const blockToUpdate = blocks.find(b => b.day === finalData.day && b.startHour === finalData.startHour);
            if (blockToUpdate) {
              blockToUpdate.duration = finalData.currentDuration;
              blockToUpdate.endHour = blockToUpdate.startHour + finalData.currentDuration;
            }
            return {
              ...g,
              schedule: formatScheduleBlocks(blocks)
            };
          }
          return g;
        });
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [resizingData]);

  const handleCellDoubleClick = async (day, hour) => {
    if (!isEditingSchedule) return;
    const opts = await ensureAssignmentOptions();
    setSelectedSlotForQuickAssign({ day, hour });
    
    let defaultSubjectId = '';
    let defaultGroupId = '';
    
    if (isIntersemestral && opts) {
      const interSub = opts.materias?.find(m => m.nombre === 'Intersemestral');
      if (interSub) defaultSubjectId = interSub.id || interSub.materia_id;
      const interGrp = opts.grupos?.find(g => g.clave === 'Intersemestral');
      if (interGrp) defaultGroupId = interGrp.id || interGrp.grupo_id;
    }

    setQuickAssignSubjectId(defaultSubjectId);
    setQuickAssignGroupId(defaultGroupId);
    setQuickAssignDuration(2);
    setQuickAssignmentError('');
    setShowQuickAssignModal(true);
  };

  const handleCardDoubleClick = (e, cls) => {
    if (!isEditingSchedule) return;
    e.stopPropagation();

    setEditingClassData({
      id: cls.id,
      blockId: cls.blockId,
      name: cls.name,
      key: cls.key,
      day: cls.day,
      startHour: cls.startHour,
      duration: cls.duration
    });
    setEditClassDay(cls.day);
    setEditClassStartHour(cls.startHour);
    setEditClassDuration(cls.duration);
    setClassEditError('');
    setShowEditClassModal(true);
  };

  const handleSaveQuickAssignment = (e) => {
    e.preventDefault();
    if (!quickAssignSubjectId || !quickAssignGroupId || !selectedSlotForQuickAssign) {
      setQuickAssignmentError('Todos los campos son obligatorios.');
      return;
    }

    const dayNameMap = {
      'Lunes': 'Lu',
      'Martes': 'Ma',
      'Miércoles': 'Mi',
      'Jueves': 'Ju',
      'Viernes': 'Vi'
    };
    const abbrev = dayNameMap[selectedSlotForQuickAssign.day] || 'Lu';
    const scheduleStr = `${abbrev} ${selectedSlotForQuickAssign.hour}-${selectedSlotForQuickAssign.hour + quickAssignDuration}`;

    const selectedMateria = assignmentOptions.materias?.find(m => String(m.id || m.materia_id) === String(quickAssignSubjectId));
    const selectedGrupo = assignmentOptions.grupos?.find(g => String(g.id || g.grupo_id) === String(quickAssignGroupId));

    const tempId = `temp-${Date.now()}`;
    const newAssignment = {
      id: tempId,
      name: selectedMateria ? selectedMateria.nombre : 'Materia',
      key: `${selectedMateria ? selectedMateria.clave : 'M'}-${selectedGrupo ? selectedGrupo.clave : 'G'}`,
      schedule: scheduleStr,
      totalStudents: 0,
      asistencia_promedio: 100,
      materia_id: quickAssignSubjectId,
      grupo_id: quickAssignGroupId
    };

    setEditableGrupos(prev => [...prev, newAssignment]);
    setShowQuickAssignModal(false);
  };

  const handleSaveClassEdit = (e) => {
    e.preventDefault();
    if (!editingClassData) return;

    setEditableGrupos(prev => {
      return prev.map(g => {
        if (g.id === editingClassData.id) {
          const blocks = parseScheduleBlocks(g.schedule);
          const blockToUpdate = blocks.find(b => b.day === editingClassData.day && b.startHour === editingClassData.startHour);
          if (blockToUpdate) {
            blockToUpdate.day = editClassDay;
            blockToUpdate.startHour = editClassStartHour;
            blockToUpdate.endHour = editClassStartHour + editClassDuration;
          }
          return {
            ...g,
            schedule: formatScheduleBlocks(blocks)
          };
        }
        return g;
      });
    });
    setShowEditClassModal(false);
  };

  const handleUnassignFromModal = async () => {
    if (!editingClassData) return;
    if (await confirmAction({ title: 'Desvincular materia', message: `¿Seguro que deseas desvincular la materia "${editingClassData.name}"?`, confirmLabel: 'Desvincular', danger: true })) {
      const assignmentId = editingClassData.id;
      
      if (!assignmentId.startsWith('temp-')) {
        setPendingDeletions(prev => [...prev, assignmentId]);
      }

      setEditableGrupos(prev => prev.filter(g => g.id !== assignmentId));
      setShowEditClassModal(false);
    }
  };


  useEffect(() => {
    const formatted = formatHorario(selectedScheduleSlots);
    setGroupAssignmentSchedule(formatted);
  }, [selectedScheduleSlots]);

  useEffect(() => {
    setSelectedScheduleSlots([]);
  }, [selectedGroupIdForMateria, selectedDocenteIdForGroup]);

  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Confirmar',
    cancelText: 'Cancelar',
    isDanger: false,
    onConfirm: null
  });

  const [selectedClassDetailModal, setSelectedClassDetailModal] = useState({
    isOpen: false,
    classData: null
  });


  const handleAssignClassClick = async () => {
    setLoadingAssignmentOptions(true);
    setSelectedSubjectId('');
    setSelectedGroupIdForClass('');
    setAssignedClassSchedule('Lu-Mi 08:00');
    try {
      const options = await api.getAssignmentOptions();
      setAssignmentOptions(options);
      
      if (isIntersemestral && options) {
        const interSub = options.materias?.find(m => m.nombre === 'Intersemestral');
        if (interSub) setSelectedSubjectId(interSub.id || interSub.materia_id || '');
        const interGrp = options.grupos?.find(g => g.clave === 'Intersemestral');
        if (interGrp) setSelectedGroupIdForClass(interGrp.id || interGrp.grupo_id || '');
      }
      
      setShowAssignClassModal(true);
    } catch (err) {
      console.error("Error loading assignment options:", err);
    } finally {
      setLoadingAssignmentOptions(false);
    }
  };


  const handleSaveAssignment = async (e) => {
    e.preventDefault();
    const docenteId = adminSelectedTeacherId || selectedDocenteIdForGroup;
    if (!docenteId || !selectedSubjectId || !selectedGroupIdForClass) return;
    setSavingAssignment(true);
    try {
      await api.createAssignment({
        docenteId: Number(docenteId),
        materiaId: Number(selectedSubjectId),
        grupoId: Number(selectedGroupIdForClass),
        horario: null
      });
      setShowAssignClassModal(false);
      
      notify(`Clase asignada con éxito`, 'success');
      
      if (adminSelectedTeacherId) {
        const updatedOverview = await api.getTeacherOverview(adminSelectedTeacherId, selectedWeek);
        setAdminTeacherDetail(prev => ({
          ...prev,
          data: updatedOverview
        }));
      } else {
        await loadIntersemestralData();
        await refreshDashboardData();
      }
      
      const updatedAdminSummary = await api.getAdminSummary({ search: adminSearch, shift: adminShift, week: selectedWeek });
      setAdminData(updatedAdminSummary);
    } catch (err) {
      console.error("Error creating assignment:", err);
      notify(err.message || "Error al asignar la clase. Compruebe si ya está asignada.", 'error');
    } finally {
      setSavingAssignment(false);
    }
  };

  const handleUnassignClass = (assignmentId, className) => {
    setConfirmModal({
      isOpen: true,
      title: 'Desvincular Clase',
      message: `¿Estás seguro de que deseas desvincular la asignatura "${className}" de este docente? Esta acción no se puede deshacer.`,
      confirmText: 'Desvincular',
      cancelText: 'Cancelar',
      isDanger: true,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        try {
          await api.deleteAssignment(assignmentId);
          notify(`Clase desvinculada con éxito`, 'success');
          
          const updatedOverview = await api.getTeacherOverview(adminSelectedTeacherId, selectedWeek);
          setAdminTeacherDetail(prev => ({
            ...prev,
            data: updatedOverview
          }));
          
          const updatedAdminSummary = await api.getAdminSummary({ search: adminSearch, shift: adminShift, week: selectedWeek });
          setAdminData(updatedAdminSummary);
        } catch (err) {
          console.error("Error deleting assignment:", err);
          notify(`${err.message || 'No se pudo desvincular'}`, 'error');
        }
      }
    });
  };

  const handleDeleteTeacher = (docenteId, teacherName) => {
    setConfirmModal({
      isOpen: true,
      title: 'Dar de Baja Docente',
      message: `¿Estás seguro de que deseas dar de baja al docente "${teacherName}"? Su acceso al sistema será inhabilitado y sus asignaciones actuales se cancelarán. Su historial se preservará para reportes escolares.`,
      confirmText: 'Confirmar Baja',
      cancelText: 'Cancelar',
      isDanger: true,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        try {
          await api.deleteDocente(docenteId);
          notify(`Docente dado de baja con éxito`, 'success');
          
          setAdminSelectedTeacherId(null);
          setAdminTeacherDetail(null);
          
          const updatedAdminSummary = await api.getAdminSummary({ search: adminSearch, shift: adminShift, week: selectedWeek });
          setAdminData(updatedAdminSummary);
        } catch (err) {
          console.error("Error deleting teacher:", err);
          notify(`${err.message || 'No se pudo desactivar'}`, 'error');
        }
      }
    });
  };

  const handleEditAlumnoClick = (alumno) => {
    setEditStudentId(alumno.id);
    setEditStudentName(alumno.nombre);
    setEditStudentEmail(alumno.correo);
    setEditStudentMatricula(alumno.matricula);
    setEditStudentGroupId(alumno.grupo_id || '');
    setEditStudentError('');
    setShowEditStudentModal(true);
  };

  const handleSaveStudentEdit = async (e) => {
    e.preventDefault();
    setSavingEditStudent(true);
    setEditStudentError('');
    try {
      await api.updateAlumno(editStudentId, {
        nombre: editStudentName,
        correo: editStudentEmail,
        matricula: editStudentMatricula,
        grupoId: editStudentGroupId
      });
      notify(`Alumno actualizado con éxito`, 'success');
      setShowEditStudentModal(false);
      setAlumnosReloadKey((k) => k + 1);
    } catch (err) {
      console.error("Error updating student:", err);
      setEditStudentError(err.message || 'No se pudo actualizar la información');
    } finally {
      setSavingEditStudent(false);
    }
  };


  const handleCreateTeacherClick = () => {
    setNewTeacherName('');
    setNewTeacherEmail('');
    setNewTeacherShift('Matutino');
    setShowCreateTeacherModal(true);
  };

  const handleSaveNewTeacher = async (e) => {
    e.preventDefault();
    setSavingNewTeacher(true);
    try {
      const res = await api.createDocente({
        docente: newTeacherName,
        correo: newTeacherEmail,
        turno: newTeacherShift
      });
      setShowCreateTeacherModal(false);
      
      notify(`Docente ${newTeacherName} registrado con éxito`, 'success');
      
      const updatedAdminSummary = await api.getAdminSummary({ search: adminSearch, shift: adminShift, week: selectedWeek });
      setAdminData(updatedAdminSummary);
      
      if (res && res.docente) {
        setAdminSelectedTeacherId(res.docente.docente_id);
        const overview = await api.getTeacherOverview(res.docente.docente_id, selectedWeek);
        setAdminTeacherDetail({
          name: res.docente.docente,
          data: overview
        });
      }
    } catch (err) {
      console.error("Error creating teacher:", err);
    } finally {
      setSavingNewTeacher(false);
    }
  };

  const handleCreateTempGroup = async (e) => {
    e.preventDefault();
    if (!tempGroupClave || !tempGroupClave.trim()) {
      setTempGroupError('La clave del grupo es obligatoria.');
      return;
    }

    setSavingTempGroup(true);
    setTempGroupError('');
    try {
      await api.createGroup({
        clave: tempGroupClave.trim(),
        turno: tempGroupTurno,
        cupo: tempGroupCupo,
        semestre: tempGroupSemestre
      });
      
      const options = await api.getAssignmentOptions();
      setAssignmentOptions(options);
      
      notify(`Grupo temporal "${tempGroupClave}" creado con éxito.`, 'success');
      setShowCreateTempGroupModal(false);
      setTempGroupClave('');
      setTempGroupTurno('Matutino');
      setTempGroupCupo(30);
      setTempGroupSemestre(1);
    } catch (err) {
      setTempGroupError(err.message || 'Error al crear el grupo temporal.');
    } finally {
      setSavingTempGroup(false);
    }
  };


  const handleEditTeacherClick = () => {
    if (adminTeacherDetail && adminSelectedTeacherId) {
      const currentDocente = adminData?.docentes?.find(d => d.docente_id === adminSelectedTeacherId);
      setEditTeacherName(currentDocente?.docente || adminTeacherDetail.name);
      setEditTeacherEmail(currentDocente?.correo || '');
      setEditTeacherShift(currentDocente?.turno || 'Matutino');
      setShowEditTeacherModal(true);
    }
  };

  const handleSaveTeacherEdit = async (e) => {
    e.preventDefault();
    if (!adminSelectedTeacherId) return;
    setSavingEditTeacher(true);
    try {
      await api.updateDocente(adminSelectedTeacherId, {
        docente: editTeacherName,
        correo: editTeacherEmail,
        turno: editTeacherShift
      });
      setShowEditTeacherModal(false);
      
      notify(`Datos de ${editTeacherName} actualizados`, 'success');
      
      const updatedAdminSummary = await api.getAdminSummary({ search: adminSearch, shift: adminShift, week: selectedWeek });
      setAdminData(updatedAdminSummary);
      
      const updatedOverview = await api.getTeacherOverview(adminSelectedTeacherId, selectedWeek);
      setAdminTeacherDetail({
        name: editTeacherName,
        data: updatedOverview
      });
    } catch (err) {
      console.error("Error editing teacher:", err);
    } finally {
      setSavingEditTeacher(false);
    }
  };


  const handleLogout = () => {
    api.logout();
    navigate('/');
  };

  useEffect(() => {
    const loadInitialData = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [data, periodos, activePeriod] = await Promise.all([
          api.getAdminSummary({ search: adminSearch, shift: adminShift, week: selectedWeek }),
          api.getPeriodos().catch(() => []),
          api.getActivePeriod().catch(() => null)
        ]);
        setAdminData(data);
        setPeriodosList(periodos);
        if (activePeriod) {
          setSelectedImportPeriodoId(activePeriod.periodo_id.toString());
        } else if (periodos.length > 0) {
          setSelectedImportPeriodoId(periodos[0].periodo_id.toString());
        }
        if (data.docentes && data.docentes.length > 0) {
          setAdminSelectedTeacherId(data.docentes[0].docente_id);
        }
      } catch (err) {
        console.error("Error loading admin summary:", err);
        setLoadError(err.message || 'No se pudo cargar el panel de control.');
      } finally {
        setLoading(false);
      }
    };
    loadInitialData();
  }, [reloadKey]);

  useEffect(() => {
    if (!loading) {
      const delayDebounceFn = setTimeout(() => {
        api.getAdminSummary({ search: adminSearch, shift: adminShift, week: selectedWeek })
          .then(data => {
            setAdminData(data);
            if (data.docentes && data.docentes.length > 0) {
              const stillExists = data.docentes.some(d => d.docente_id === adminSelectedTeacherId);
              if (!stillExists) {
                setAdminSelectedTeacherId(data.docentes[0].docente_id);
              }
            } else {
              setAdminSelectedTeacherId(null);
            }
          })
          .catch(err => console.error("Error loading filtered admin summary:", err));
      }, 300);
      return () => clearTimeout(delayDebounceFn);
    }
  }, [adminSearch, adminShift, selectedWeek, loading]);

  useEffect(() => {
    if (!loading && adminSelectedTeacherId) {
      setLoadingTeacherDetail(true);
      api.getTeacherOverview(adminSelectedTeacherId, selectedWeek)
        .then(data => {
          const tName = adminData?.docentes?.find(d => d.docente_id === adminSelectedTeacherId)?.docente || 'Docente';
          setAdminTeacherDetail({
            name: tName,
            data
          });
        })
        .catch(err => console.error("Error loading teacher overview details:", err))
        .finally(() => setLoadingTeacherDetail(false));
    } else {
      setAdminTeacherDetail(null);
    }
  }, [adminSelectedTeacherId, adminData?.docentes, selectedWeek, loading]);

  // Refresca los indicadores sin volver a mostrar la pantalla de carga
  // (la usan Grupos y Asignaciones después de guardar cambios).
  const fetchAdminDashboardData = async () => {
    const data = await api.getAdminSummary({ search: adminSearch, shift: adminShift, week: selectedWeek });
    setAdminData(data);
  };

  const refreshAssignmentOptions = async () => {
    try {
      const options = await api.getAssignmentOptions();
      setAssignmentOptions(options);
      await fetchAdminDashboardData();
    } catch (e) {
      console.error('Error refreshing options:', e);
    }
  };


  useEffect(() => {
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [activeTab]);

  useEffect(() => {
    if (!loading && (activeTab === 'alumnos' || activeTab === 'asignaciones')) {
      api.getAssignmentOptions()
        .then(setAssignmentOptions)
        .catch((err) => console.error('Error loading assignment options:', err));
    }
  }, [activeTab, loading]);


  if (!loading && !adminData) {
    return (
      <DashboardLoadError
        message={loadError}
        onRetry={() => setReloadKey((k) => k + 1)}
        onLogout={handleLogout}
      />
    );
  }

  if (loading || !adminData) {
    return (
      <div className="min-h-screen bg-bg-base text-txt-base flex items-center justify-center flex-col gap-4">
        <RefreshCw className="w-10 h-10 text-brand-primary animate-spin" />
        <span className="font-semibold text-txt-muted">Cargando panel de control...</span>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden bg-bg-base text-txt-base flex flex-col md:flex-row theme-transition">
      
      {/* Barra superior móvil */}
      <div className="md:hidden w-full bg-[#0b1f4d] text-white px-4 h-16 flex justify-between items-center z-30 shrink-0">
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(true)}
          aria-label="Abrir menú"
          className="inline-flex items-center gap-3 cursor-pointer"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
          <span className="font-bold">RinoAsist</span>
        </button>
        <ThemeToggle compact />
      </div>

      <AdminSidebar
        user={user}
        activeTab={activeTab}
        onPrefetch={prefetchTab}
        onNavigate={(tab) => {
          setActiveTab(tab);
          setIsMobileMenuOpen(false);
        }}
        isIntersemestral={isIntersemestral}
        atRiskCount={adminData?.kpis?.atRisk}
        collapsed={isSidebarCollapsed}
        onToggleCollapsed={() => {
          setIsSidebarCollapsed((prev) => {
            try { localStorage.setItem("admin_sidebar_collapsed", prev ? "0" : "1"); } catch { /* sin almacenamiento */ }
            return !prev;
          });
        }}
        mobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <main ref={mainContentRef} className="flex-grow p-6 md:p-10 space-y-8 overflow-y-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-bdr-base theme-transition">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">Panel de Control</h2>
            <p className="text-txt-muted text-sm mt-1">
              Coordinación ISC · <span className="font-semibold text-txt-base">{user.name}</span>
            </p>
          </div>
          
          <div className="flex items-center gap-3.5">
            <div className="hidden md:block">
              <ThemeToggle />
            </div>
            <div className="relative">
              <button 
                onClick={() => setIsCycleDropdownOpen(!isCycleDropdownOpen)}
                className={`flex items-center gap-2.5 border px-4 py-2 rounded-xl text-sm font-semibold theme-transition cursor-pointer ${
                  isPastCycle
                    ? 'bg-amber-500/10 border-amber-500/40 text-amber-400 hover:bg-amber-500/20'
                    : 'bg-bg-surface border-bdr-base text-txt-muted hover:text-brand-primary hover:border-brand-primary/30'
                }`}
              >
                {isPastCycle ? (
                  <Lock className="w-4 h-4 text-amber-400" />
                ) : (
                  <Layers className="w-4 h-4 text-brand-primary" />
                )}
                <span>Ciclo: {getSchoolCycle()}</span>
                {isPastCycle && (
                  <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                    Solo Lectura
                  </span>
                )}
                <ChevronDown className="w-3.5 h-3.5 text-txt-muted" />
              </button>
              
              {isCycleDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setIsCycleDropdownOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 bg-bg-card border border-bdr-base rounded-xl shadow-xl z-20 py-1.5 max-h-60 overflow-y-auto theme-transition text-left">
                    {schoolCyclesList.map((cycle) => {
                      const isPast = isPastSchoolCycle(cycle);
                      const isCurrent = cycle === getRealSchoolCycle();
                      return (
                        <button
                          key={cycle}
                          onClick={() => {
                            handleCycleChange(cycle);
                            setIsCycleDropdownOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2 text-xs font-bold transition-colors flex items-center justify-between gap-2 ${
                            getSchoolCycle() === cycle 
                              ? 'text-brand-primary bg-brand-primary/10' 
                              : 'text-txt-subtle hover:text-txt-base hover:bg-bg-surface'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            {isPast && <Lock className="w-3 h-3 text-amber-400/80 shrink-0" />}
                            {cycle}
                          </span>
                          {isCurrent && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/20">
                              Actual
                            </span>
                          )}
                          {isPast && !isCurrent && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300/90 font-medium border border-amber-500/20">
                              Concluido
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
            <div className="flex items-center gap-2.5 bg-bg-surface border border-bdr-base px-4 py-2 rounded-xl text-sm font-semibold text-txt-muted theme-transition">
              <Calendar className="w-4 h-4 text-brand-primary" />
              <span>Hoy: {new Date().toLocaleDateString('es-MX', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </div>
          </div>
        </div>

        {/* Warning Visual para Ciclos Concluidos (Modo Solo Lectura) */}
        {isPastCycle && (
          <div className="mb-6 p-4.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4 text-amber-200 backdrop-blur-md shadow-lg animate-fade-in text-left">
            <div className="flex items-start md:items-center gap-3.5">
              <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 shrink-0 border border-amber-500/30">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 font-bold text-amber-100 text-sm">
                  <span>Ciclo Escolar Concluido ({getSchoolCycle()})</span>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30">
                    Modo Solo Lectura
                  </span>
                </div>
                <p className="text-xs text-amber-200/80 mt-1 leading-relaxed">
                  Estás consultando un ciclo escolar anterior que ya ha terminado. Los datos se presentan únicamente con fines de consulta histórica. Todas las acciones de edición, asignación y eliminación se encuentran deshabilitadas.
                </p>
              </div>
            </div>
            <button
              onClick={() => handleCycleChange(getRealSchoolCycle())}
              className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 border border-amber-500/40 text-xs font-bold flex items-center justify-center gap-2 transition-all shrink-0 cursor-pointer shadow-sm hover:scale-[1.02]"
            >
              <span>Volver al ciclo actual ({getRealSchoolCycle()})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* RENDER VIEWS */}
        <div className="space-y-8 animate-fadeIn">
          {activeTab === 'resumen' && (
            <Suspense fallback={<TabLoader />}>
              <ResumenTab
                setActiveTab={setActiveTab}
                setSelectedWeek={setSelectedWeek}
                selectedWeek={selectedWeek}
                setIsImportModalOpen={setIsImportModalOpen}
                interClasses={interClasses}
                selectedInterClassId={selectedInterClassId}
                setSelectedInterClassId={setSelectedInterClassId}
                interStudents={interStudents}
                studentSearchQuery={studentSearchQuery}
                setStudentSearchQuery={setStudentSearchQuery}
                studentSearchResults={studentSearchResults}
                isIntersemestral={isIntersemestral}
                isPastCycle={isPastCycle}
                loadIntersemestralData={loadIntersemestralData}
                refreshDashboardData={refreshDashboardData}
                handleEnrollStudent={handleEnrollStudent}
                handleDeregisterStudent={handleDeregisterStudent}
                handleDeleteInterClass={handleDeleteInterClass}
                handleClearAllInterClasses={handleClearAllInterClasses}
                adminData={adminData}
                setAdminShift={setAdminShift}
                adminShift={adminShift}
                setAdminSelectedTeacherId={setAdminSelectedTeacherId}
                setAdminTeacherDetail={setAdminTeacherDetail}
                setSelectedDocenteIdForGroup={setSelectedDocenteIdForGroup}
                setShowCreateTempGroupModal={setShowCreateTempGroupModal}
                setTempGroupClave={setTempGroupClave}
                setTempGroupTurno={setTempGroupTurno}
                setTempGroupCupo={setTempGroupCupo}
                setTempGroupSemestre={setTempGroupSemestre}
                setTempGroupError={setTempGroupError}
                handleAssignClassClick={handleAssignClassClick}
              />
            </Suspense>
          )}

          {activeTab === 'docentes' && (
            <Suspense fallback={<TabLoader />}>
              <DocentesTab
                selectedWeek={selectedWeek}
                setSelectedWeek={setSelectedWeek}
                setIsImportModalOpen={setIsImportModalOpen}
                showAllTeachersInInter={showAllTeachersInInter}
                setShowAllTeachersInInter={setShowAllTeachersInInter}
                isIntersemestral={isIntersemestral}
                isPastCycle={isPastCycle}
                adminData={adminData}
                setAdminSearch={setAdminSearch}
                adminSearch={adminSearch}
                setAdminShift={setAdminShift}
                adminShift={adminShift}
                setAdminSelectedTeacherId={setAdminSelectedTeacherId}
                adminSelectedTeacherId={adminSelectedTeacherId}
                adminTeacherDetail={adminTeacherDetail}
                loadingTeacherDetail={loadingTeacherDetail}
                displayedDocentes={displayedDocentes}
                setShowRiskModal={setShowRiskModal}
                isEditingSchedule={isEditingSchedule}
                resizingData={resizingData}
                editableGrupos={editableGrupos}
                savingScheduleChanges={savingScheduleChanges}
                getTeacherBlocks={getTeacherBlocks}
                getVisibleHours={getVisibleHours}
                handleStartEditing={handleStartEditing}
                handleCancelChanges={handleCancelChanges}
                handleSaveChanges={handleSaveChanges}
                handleDragStart={handleDragStart}
                handleDragOver={handleDragOver}
                handleDrop={handleDrop}
                handleResizeMouseDown={handleResizeMouseDown}
                handleCellDoubleClick={handleCellDoubleClick}
                handleCardDoubleClick={handleCardDoubleClick}
                handleAssignClassClick={handleAssignClassClick}
                handleUnassignClass={handleUnassignClass}
                handleDeleteTeacher={handleDeleteTeacher}
                handleCreateTeacherClick={handleCreateTeacherClick}
                handleEditTeacherClick={handleEditTeacherClick}
              />
            </Suspense>
          )}

          {activeTab === 'alumnos' && (
            <Suspense fallback={<TabLoader />}>
              <AlumnosTab
                assignmentOptions={assignmentOptions}
                isPastCycle={isPastCycle}
                onEditAlumno={handleEditAlumnoClick}
                onDataChanged={fetchAdminDashboardData}
                reloadKey={alumnosReloadKey}
              />
            </Suspense>
          )}

          <Suspense fallback={<TabLoader />}>
            {activeTab === 'grupos' && (
              <GruposTab
                assignmentOptions={assignmentOptions}
                isPastCycle={isPastCycle}
                onRefreshOptions={refreshAssignmentOptions}
              />
            )}

            {activeTab === 'asignaciones' && (
              <AsignacionesTab
                assignmentOptions={assignmentOptions}
                isPastCycle={isPastCycle}
                onRefreshOptions={refreshAssignmentOptions}
                onOpenImportModal={() => setIsImportModalOpen(true)}
              />
            )}

            {activeTab === 'desersion' && (
              <DesersionTab adminData={adminData} selectedWeek={selectedWeek} setSelectedWeek={setSelectedWeek} />
            )}

            {activeTab === 'justificantes' && (
              <JustificantesTab />
            )}
          </Suspense>
        </div>
      </main>

      {/* EXCEL IMPORT MODAL */}
      {isImportModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-modal rounded-2xl max-w-md w-full shadow-2xl p-6 relative theme-transition animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center border-b border-bdr-base pb-3 mb-4">
              <h4 className="font-extrabold text-base text-txt-base flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-brand-primary" />
                Cargar Distribución de Horarios
              </h4>
              <button 
                onClick={() => {
                  setIsImportModalOpen(false);
                  setImportFile(null);
                  setImportError('');
                  setImportSuccess(false);
                  setImportStats(null);
                }} 
                className="text-txt-muted hover:text-txt-base cursor-pointer text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleImportHorarios} className="space-y-4 text-left">
              {/* Target Cycle Selection */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-txt-muted uppercase tracking-widest block">
                  1. Ciclo Escolar Destino
                </label>
                <select
                  value={selectedImportPeriodoId}
                  onChange={(e) => setSelectedImportPeriodoId(e.target.value)}
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-3 py-2.5 outline-none text-xs theme-transition cursor-pointer"
                  required
                >
                  <option value="" disabled>Seleccionar ciclo...</option>
                  {periodosList.map((p) => (
                    <option key={p.periodo_id} value={p.periodo_id}>
                      {p.clave} - {p.nombre} {p.activo ? '(Ciclo Activo)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Drag & Drop File Input */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-txt-muted uppercase tracking-widest block">
                  2. Archivo Excel (.xlsx)
                </label>
                <div className="border-2 border-dashed border-bdr-base hover:border-brand-primary/50 rounded-2xl p-6 transition-all text-center flex flex-col items-center justify-center gap-3 bg-bg-surface/30 group">
                  <UploadCloud className="w-10 h-10 text-txt-subtle group-hover:text-brand-primary transition-colors" />
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-txt-base">
                      {importFile ? importFile.name : 'Selecciona tu distribución horaria'}
                    </p>
                    <p className="text-[10px] text-txt-muted font-medium">
                      {importFile ? `${(importFile.size / 1024).toFixed(1)} KB` : 'Formato compatible: Excel (.xlsx)'}
                    </p>
                  </div>
                  <input
                    id="excel-file-input-modal"
                    type="file"
                    accept=".xlsx"
                    onChange={(e) => {
                      const file = e.target.files[0];
                      if (file) {
                        setImportFile(file);
                        setImportError('');
                        setImportSuccess(false);
                        setImportStats(null);
                      }
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => document.getElementById('excel-file-input-modal').click()}
                    className="bg-bg-card hover:bg-bg-base border border-bdr-base text-txt-base text-xs font-bold py-1.5 px-3 rounded-xl transition-all cursor-pointer shadow-sm mt-1"
                  >
                    Examinar Archivo
                  </button>
                </div>
              </div>

              {/* Notifications */}
              {importError && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-500 text-xs rounded-xl flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              {importSuccess && importStats && (
                <div className="p-4 bg-green-500/10 border border-green-500/20 text-green-600 rounded-xl space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-green-700">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>¡Horarios sincronizados con éxito!</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10px] font-bold text-green-700/80 pt-1.5 border-t border-green-500/10">
                    <div>Filas procesadas: <span className="text-txt-base">{importStats.processedCount}</span></div>
                    <div>Docentes creados: <span className="text-txt-base">{importStats.createdDocentesCount}</span></div>
                    <div>Materias creadas: <span className="text-txt-base">{importStats.createdMateriasCount}</span></div>
                    <div>Grupos creados: <span className="text-txt-base">{importStats.createdGruposCount}</span></div>
                    <div className="col-span-2 font-extrabold">Horarios vinculados: <span className="text-txt-base">{importStats.createdAsignacionesCount}</span></div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsImportModalOpen(false);
                    setImportFile(null);
                    setImportError('');
                    setImportSuccess(false);
                    setImportStats(null);
                  }}
                  disabled={importingExcel}
                  className="bg-bg-surface border border-bdr-base text-txt-base hover:bg-bg-base text-xs font-bold py-2 px-4 rounded-xl cursor-pointer transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={importingExcel || !importFile || !selectedImportPeriodoId}
                  className="bg-brand-primary hover:bg-brand-hover text-white font-bold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-md select-none"
                >
                  {importingExcel ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Sincronizando...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Sincronizar Excel</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT STUDENT MODAL */}
      {showEditStudentModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn p-4">
          <div className="glass-modal rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 theme-transition relative">
            <div className="flex justify-between items-center border-b border-bdr-base pb-3">
              <h3 className="font-extrabold text-lg">Editar Información del Alumno</h3>
              <button onClick={() => setShowEditStudentModal(false)} className="text-txt-muted hover:text-txt-base cursor-pointer text-sm">✕</button>
            </div>
            <form onSubmit={handleSaveStudentEdit} className="space-y-4 text-left">
              {editStudentError && (
                <div className="bg-rose-500/10 border border-rose-500/20 text-rose-500 p-3 rounded-xl text-xs font-semibold">
                  {editStudentError}
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Nombre Completo</label>
                <input 
                  type="text" 
                  value={editStudentName} 
                  onChange={(e) => setEditStudentName(e.target.value)} 
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm theme-transition"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">No. Control (Matrícula)</label>
                <input 
                  type="text" 
                  value={editStudentMatricula} 
                  onChange={(e) => setEditStudentMatricula(e.target.value)} 
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm theme-transition"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Correo Electrónico</label>
                <input 
                  type="email" 
                  value={editStudentEmail} 
                  onChange={(e) => setEditStudentEmail(e.target.value)} 
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm theme-transition"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Grupo Asignado</label>
                <select 
                  value={editStudentGroupId} 
                  onChange={(e) => setEditStudentGroupId(e.target.value)}
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                >
                  <option value="" disabled>Selecciona un grupo</option>
                  {assignmentOptions?.grupos?.map(g => (
                    <option key={g.id || g.grupo_id} value={g.id || g.grupo_id}>
                      {g.clave} - {g.turno || 'N/A'} ({g.semestre}° Sem)
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-txt-muted mt-1 leading-relaxed">
                  ⚠️ Cambiar el grupo desvinculará al alumno de las materias del grupo anterior y eliminará su historial de asistencia en ellas.
                </p>
              </div>
              <div className="flex justify-end gap-3 pt-3 border-t border-bdr-base">
                <button type="button" onClick={() => setShowEditStudentModal(false)} className="px-4 py-2 rounded-xl text-xs font-semibold btn-secondary cursor-pointer interactive-transition hover:scale-[1.02] active:scale-[0.98]">Cancelar</button>
                <button type="submit" disabled={savingEditStudent} className="px-5 py-2 bg-brand-primary hover:bg-brand-hover text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5">
                  {savingEditStudent ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Guardar Cambios</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 1. EDIT TEACHER MODAL */}
      {showEditTeacherModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn p-4">
          <div className="glass-modal rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 theme-transition relative">
            <div className="flex justify-between items-center border-b border-bdr-base pb-3">
              <h3 className="font-extrabold text-lg">Editar Información del Docente</h3>
              <button onClick={() => setShowEditTeacherModal(false)} className="text-txt-muted hover:text-txt-base cursor-pointer text-sm">✕</button>
            </div>
            <form onSubmit={handleSaveTeacherEdit} className="space-y-4 text-left">
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Nombre del Docente</label>
                <input 
                  type="text" 
                  value={editTeacherName} 
                  onChange={(e) => setEditTeacherName(e.target.value)} 
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm theme-transition"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Correo Electrónico</label>
                <input 
                  type="email" 
                  value={editTeacherEmail} 
                  onChange={(e) => setEditTeacherEmail(e.target.value)} 
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm theme-transition"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Turno</label>
                <select 
                  value={editTeacherShift} 
                  onChange={(e) => setEditTeacherShift(e.target.value)}
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                >
                  <option value="Matutino">Matutino</option>
                  <option value="Vespertino">Vespertino</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-3 border-t border-bdr-base">
                <button type="button" onClick={() => setShowEditTeacherModal(false)} className="px-4 py-2 rounded-xl text-xs font-semibold btn-secondary cursor-pointer interactive-transition hover:scale-[1.02] active:scale-[0.98]">Cancelar</button>
                <button type="submit" disabled={savingEditTeacher} className="px-5 py-2 bg-brand-primary hover:bg-brand-hover text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5 font-bold">
                  {savingEditTeacher ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Guardar Cambios</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. CREATE TEACHER MODAL */}
      {showCreateTeacherModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn p-4">
          <div className="glass-modal rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 theme-transition relative">
            <div className="flex justify-between items-center border-b border-bdr-base pb-3">
              <h3 className="font-extrabold text-lg">Registrar Nuevo Docente</h3>
              <button onClick={() => setShowCreateTeacherModal(false)} className="text-txt-muted hover:text-txt-base cursor-pointer text-sm">✕</button>
            </div>
            <form onSubmit={handleSaveNewTeacher} className="space-y-4 text-left">
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Nombre del Docente</label>
                <input 
                  type="text" 
                  value={newTeacherName} 
                  onChange={(e) => setNewTeacherName(e.target.value)} 
                  required
                  placeholder="Ej. Prof. Juan Pérez"
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm theme-transition"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Correo Electrónico</label>
                <input 
                  type="email" 
                  value={newTeacherEmail} 
                  onChange={(e) => setNewTeacherEmail(e.target.value)} 
                  required
                  placeholder="Ej. juan.perez@escuela.com"
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm theme-transition"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Turno</label>
                <select 
                  value={newTeacherShift} 
                  onChange={(e) => setNewTeacherShift(e.target.value)}
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                >
                  <option value="Matutino">Matutino</option>
                  <option value="Vespertino">Vespertino</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-3 border-t border-bdr-base">
                <button type="button" onClick={() => setShowCreateTeacherModal(false)} className="px-4 py-2 rounded-xl text-xs font-semibold btn-secondary cursor-pointer interactive-transition hover:scale-[1.02] active:scale-[0.98]">Cancelar</button>
                <button type="submit" disabled={savingNewTeacher} className="px-5 py-2 bg-brand-primary hover:bg-brand-hover text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5 font-bold animate-pulse-subtle">
                  {savingNewTeacher ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Registrar Docente</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. ASSIGN CLASS MODAL */}
      {showAssignClassModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn p-4">
          <div className="glass-modal rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 theme-transition relative">
            <div className="flex justify-between items-center border-b border-bdr-base pb-3">
              <h3 className="font-extrabold text-lg">Asignar Materia y Grupo</h3>
              <button onClick={() => setShowAssignClassModal(false)} className="text-txt-muted hover:text-txt-base cursor-pointer text-sm">✕</button>
            </div>
            <form onSubmit={handleSaveAssignment} className="space-y-4 text-left">
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Docente</label>
                {adminTeacherDetail?.name ? (
                  <input 
                    type="text" 
                    value={adminTeacherDetail.name} 
                    disabled
                    className="w-full bg-bg-surface/50 border border-bdr-base text-txt-muted rounded-xl px-4 py-2.5 outline-none text-sm theme-transition cursor-not-allowed"
                  />
                ) : (
                  <select
                    value={selectedDocenteIdForGroup}
                    onChange={(e) => setSelectedDocenteIdForGroup(e.target.value)}
                    required
                    className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                  >
                    <option value="">Selecciona un Docente</option>
                    {assignmentOptions.docentes?.map(d => (
                      <option key={d.id || d.docente_id} value={d.id || d.docente_id}>
                        {d.nombre || d.docente || d.nombre_completo}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Materia</label>
                <select 
                  value={selectedSubjectId} 
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                >
                  {assignmentOptions.materias?.map(m => (
                    <option key={m.id || m.materia_id} value={m.id || m.materia_id}>
                      {m.nombre}{isIntersemestral ? ' (Intersemestral)' : ''} ({m.clave})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Grupo</label>
                <select 
                  value={selectedGroupIdForClass} 
                  onChange={(e) => setSelectedGroupIdForClass(e.target.value)}
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                >
                  <option value="">
                    {assignmentOptions.grupos && assignmentOptions.grupos.length > 0 
                      ? "Selecciona un Grupo" 
                      : "No hay grupos disponibles"}
                  </option>
                  {assignmentOptions.grupos?.map(g => (
                    <option key={g.id || g.grupo_id} value={g.id || g.grupo_id}>
                      {g.clave}{isIntersemestral ? ' (Intersemestral)' : ''} - Turno {g.turno || 'N/A'}{g.semestre ? ` (${g.semestre}° Semestre)` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {adminTeacherDetail?.data?.grupos && adminTeacherDetail.data.grupos.length > 0 && (
                <div className="bg-bg-surface/50 border border-bdr-base p-4 rounded-xl space-y-2 mt-2 theme-transition">
                  <span className="text-[10px] font-bold text-rose-500 dark:text-rose-400 uppercase tracking-widest block flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 animate-pulse text-rose-500" />
                    Horarios Reservados de este Docente
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {adminTeacherDetail.data.grupos.map((g) => (
                      <div key={g.id} className="flex justify-between items-center text-[10px] font-semibold text-txt-muted bg-bg-card border border-bdr-base/60 px-2.5 py-1.5 rounded-lg">
                        <span className="font-bold text-txt-base">{g.name} ({g.key})</span>
                        <span className="bg-rose-500/10 text-rose-600 dark:text-rose-455 border border-rose-500/20 px-2 py-0.5 rounded font-mono font-bold">{g.schedule}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-3 pt-3 border-t border-bdr-base">
                <button type="button" onClick={() => setShowAssignClassModal(false)} className="px-4 py-2 rounded-xl text-xs font-semibold btn-secondary cursor-pointer interactive-transition hover:scale-[1.02] active:scale-[0.98]">Cancelar</button>
                <button type="submit" disabled={savingAssignment} className="px-5 py-2 bg-brand-primary hover:bg-brand-hover text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5 font-bold">
                  {savingAssignment ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Asignar Clase</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK ASSIGN MODAL */}
      {showQuickAssignModal && selectedSlotForQuickAssign && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn p-4">
          <div className="glass-modal rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 theme-transition relative">
            <div className="flex justify-between items-center border-b border-bdr-base pb-3">
              <h3 className="font-extrabold text-lg">Asignar Materia Rápida</h3>
              <button onClick={() => setShowQuickAssignModal(false)} className="text-txt-muted hover:text-txt-base cursor-pointer text-sm">✕</button>
            </div>
            <div className="bg-brand-primary/5 border border-brand-primary/20 px-3 py-2 rounded-xl text-xs text-brand-primary font-semibold flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>Slot: {selectedSlotForQuickAssign.day} a las {String(selectedSlotForQuickAssign.hour).padStart(2, '0')}:00</span>
            </div>
            <form onSubmit={handleSaveQuickAssignment} className="space-y-4 text-left">
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Materia</label>
                <select 
                  value={quickAssignSubjectId} 
                  onChange={(e) => setQuickAssignSubjectId(e.target.value)}
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                >
                  <option value="">Selecciona una Materia</option>
                  {assignmentOptions.materias?.map(m => (
                    <option key={m.id || m.materia_id} value={m.id || m.materia_id}>
                      {m.nombre}{isIntersemestral ? ' (Intersemestral)' : ''} ({m.clave})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Grupo</label>
                <select 
                  value={quickAssignGroupId} 
                  onChange={(e) => setQuickAssignGroupId(e.target.value)}
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                >
                  <option value="">Selecciona un Grupo</option>
                  {assignmentOptions.grupos?.map(g => (
                    <option key={g.id || g.grupo_id} value={g.id || g.grupo_id}>
                      {g.clave}{isIntersemestral ? ' (Intersemestral)' : ''} - Turno {g.turno || 'N/A'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Duración (Horas)</label>
                <select 
                  value={quickAssignDuration} 
                  onChange={(e) => setQuickAssignDuration(parseInt(e.target.value, 10))}
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                >
                  <option value={1}>1 hora</option>
                  <option value={2}>2 horas</option>
                  <option value={3}>3 horas</option>
                  <option value={4}>4 horas</option>
                </select>
              </div>

              {quickAssignmentError && (
                <div className="text-xs text-rose-500 font-semibold bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-xl">
                  {quickAssignmentError}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-bdr-base">
                <button type="button" onClick={() => setShowQuickAssignModal(false)} className="px-4 py-2 rounded-xl text-xs font-semibold btn-secondary cursor-pointer interactive-transition hover:scale-[1.02] active:scale-[0.98]">Cancelar</button>
                <button type="submit" disabled={savingQuickAssignment} className="px-5 py-2 bg-brand-primary hover:bg-brand-hover text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5 font-bold">
                  {savingQuickAssignment ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Asignar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE TEMPORARY GROUP MODAL */}
      {showCreateTempGroupModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn p-4">
          <div className="glass-modal rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 theme-transition relative">
            <div className="flex justify-between items-center border-b border-bdr-base pb-3">
              <h3 className="font-extrabold text-lg text-txt-base">Crear Grupo Temporal</h3>
              <button onClick={() => setShowCreateTempGroupModal(false)} className="text-txt-muted hover:text-txt-base cursor-pointer text-sm">✕</button>
            </div>
            <form onSubmit={handleCreateTempGroup} className="space-y-4 text-left">
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Clave del Grupo Temporal</label>
                <input 
                  type="text" 
                  value={tempGroupClave}
                  onChange={(e) => setTempGroupClave(e.target.value)}
                  placeholder="Ej. Redes Inter, Inter-A, etc."
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm theme-transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Turno</label>
                  <select 
                    value={tempGroupTurno} 
                    onChange={(e) => setTempGroupTurno(e.target.value)}
                    required
                    className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                  >
                    <option value="Matutino">Matutino</option>
                    <option value="Vespertino">Vespertino</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Semestre</label>
                  <select 
                    value={tempGroupSemestre} 
                    onChange={(e) => setTempGroupSemestre(parseInt(e.target.value))}
                    required
                    className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map(sem => (
                      <option key={sem} value={sem}>{sem}° Semestre</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Cupo Máximo</label>
                <input 
                  type="number" 
                  value={tempGroupCupo}
                  onChange={(e) => setTempGroupCupo(parseInt(e.target.value))}
                  min="1"
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm theme-transition"
                />
              </div>

              {tempGroupError && (
                <div className="text-xs text-rose-500 font-semibold bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-xl">
                  {tempGroupError}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-bdr-base">
                <button type="button" onClick={() => setShowCreateTempGroupModal(false)} className="px-4 py-2 rounded-xl text-xs font-semibold btn-secondary cursor-pointer interactive-transition hover:scale-[1.02] active:scale-[0.98]">Cancelar</button>
                <button type="submit" disabled={savingTempGroup} className="px-5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5 font-bold">
                  {savingTempGroup ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Crear Grupo</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT CLASS MODAL */}
      {showEditClassModal && editingClassData && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn p-4">
          <div className="glass-modal rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 theme-transition relative">
            <div className="flex justify-between items-center border-b border-bdr-base pb-3">
              <h3 className="font-extrabold text-lg">Gestionar Asignación</h3>
              <button onClick={() => setShowEditClassModal(false)} className="text-txt-muted hover:text-txt-base cursor-pointer text-sm">✕</button>
            </div>
            <div className="bg-brand-primary/5 border border-brand-primary/20 px-3.5 py-2.5 rounded-xl text-xs text-brand-primary flex flex-col gap-1">
              <span className="font-extrabold text-sm">{editingClassData.name}</span>
              <span className="font-medium text-txt-muted">Clave: {editingClassData.key}</span>
            </div>
            <form onSubmit={handleSaveClassEdit} className="space-y-4 text-left">
              <div className="space-y-1">
                <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Día</label>
                <select 
                  value={editClassDay} 
                  onChange={(e) => setEditClassDay(e.target.value)}
                  required
                  className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                >
                  <option value="Lunes">Lunes</option>
                  <option value="Martes">Martes</option>
                  <option value="Miércoles">Miércoles</option>
                  <option value="Jueves">Jueves</option>
                  <option value="Viernes">Viernes</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Hora de Inicio</label>
                  <select 
                    value={editClassStartHour} 
                    onChange={(e) => setEditClassStartHour(parseInt(e.target.value, 10))}
                    required
                    className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                  >
                    {(() => {
                      const teacherShift = adminData?.docentes?.find(d => d.docente_id === adminSelectedTeacherId)?.turno || 'Matutino';
                      const { hours } = getVisibleHours(adminTeacherDetail.data?.grupos, teacherShift);
                      return hours.map(h => (
                        <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>
                      ));
                    })()}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">Duración</label>
                  <select 
                    value={editClassDuration} 
                    onChange={(e) => setEditClassDuration(parseInt(e.target.value, 10))}
                    required
                    className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm cursor-pointer theme-transition"
                  >
                    <option value={1}>1 hora</option>
                    <option value={2}>2 horas</option>
                    <option value={3}>3 horas</option>
                    <option value={4}>4 horas</option>
                  </select>
                </div>
              </div>

              {classEditError && (
                <div className="text-xs text-rose-500 font-semibold bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-xl">
                  {classEditError}
                </div>
              )}

              <div className="flex justify-between items-center pt-3 border-t border-bdr-base">
                <button 
                  type="button" 
                  onClick={handleUnassignFromModal}
                  disabled={savingClassEdit}
                  className="px-4 py-2 border border-rose-500/30 hover:border-rose-500/50 bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Desvincular</span>
                </button>
                <div className="flex gap-3">
                  <button type="button" onClick={() => setShowEditClassModal(false)} className="px-4 py-2 rounded-xl text-xs font-semibold btn-secondary cursor-pointer interactive-transition hover:scale-[1.02] active:scale-[0.98]">Cancelar</button>
                  <button type="submit" disabled={savingClassEdit} className="px-5 py-2 bg-brand-primary hover:bg-brand-hover text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5 font-bold">
                    {savingClassEdit ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>Guardar</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. RISK MODAL */}
      {showRiskModal && adminTeacherDetail && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn p-4">
          <div className="glass-modal rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 theme-transition max-h-[90vh] flex flex-col relative text-left">
            <div className="flex justify-between items-center border-b border-bdr-base pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <AlertTriangle className="text-rose-500 w-5 h-5" />
                <h3 className="font-extrabold text-lg">Alumnos en Riesgo - {adminTeacherDetail.name}</h3>
              </div>
              <button onClick={() => setShowRiskModal(false)} className="text-txt-muted hover:text-txt-base cursor-pointer text-sm">✕</button>
            </div>
            
            <p className="text-xs text-txt-muted shrink-0">
              A continuación se muestran los alumnos inscritos en los grupos del docente que tienen un porcentaje de asistencia menor al 80%.
            </p>

            <div className="overflow-y-auto flex-grow pr-1">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-bdr-base text-txt-muted text-[10px] font-extrabold uppercase tracking-wider sticky top-0 bg-bg-card z-10">
                    <th className="py-2.5 px-3">No. Control</th>
                    <th className="py-2.5 px-3">Nombre Completo</th>
                    <th className="py-2.5 px-3">Grupo (Clave)</th>
                    <th className="py-2.5 px-3 text-right">Asistencia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-bdr-base/40 text-xs">
                  {adminTeacherDetail.data?.alumnosEnRiesgo?.map((s) => (
                    <tr key={s.id} className="hover:bg-bg-surface/30 theme-transition">
                      <td className="py-3 px-3 font-mono font-semibold text-txt-subtle">{s.id}</td>
                      <td className="py-3 px-3 font-bold text-txt-base">{s.name}</td>
                      <td className="py-3 px-3 text-txt-muted">
                        {isIntersemestral ? 'Intersemestral' : `${s.course || s.courseName || ''} (${s.groupKey || s.courseKey || ''})`}
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-rose-500 bg-rose-500/5">{s.attendanceRate}%</td>
                    </tr>
                  ))}
                  {(!adminTeacherDetail.data?.alumnosEnRiesgo || adminTeacherDetail.data?.alumnosEnRiesgo.length === 0) && (
                    <tr>
                      <td colSpan="4" className="py-6 text-center text-txt-subtle italic">No hay alumnos en riesgo actualmente.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end pt-3 border-t border-bdr-base shrink-0">
              <button onClick={() => setShowRiskModal(false)} className="px-5 py-2 bg-brand-primary hover:bg-brand-hover text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition-all active:scale-95">Cerrar Lista</button>
            </div>
          </div>
        </div>
      )}

      {/* 5. CONFIRMATION MODAL */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] animate-fadeIn p-4">
          <div className="glass-modal rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-5 text-center theme-transition">
            <div className="space-y-2 text-left">
              <h3 className="font-extrabold text-lg text-txt-base">{confirmModal.title}</h3>
              <p className="text-xs text-txt-muted leading-relaxed">{confirmModal.message}</p>
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-bdr-base/50">
              <button 
                type="button" 
                onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 rounded-xl text-xs font-semibold btn-secondary cursor-pointer interactive-transition hover:scale-[1.02] active:scale-[0.98] select-none"
              >
                {confirmModal.cancelText}
              </button>
              <button 
                type="button" 
                onClick={confirmModal.onConfirm}
                className={`px-5 py-2 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer select-none transition-all ${
                  confirmModal.isDanger 
                    ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/10' 
                    : 'bg-brand-primary hover:bg-brand-hover shadow-brand-primary/10'
                }`}
              >
                {confirmModal.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. INTERACTIVE CLASS DETAIL MODAL */}
      {selectedClassDetailModal.isOpen && selectedClassDetailModal.classData && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn p-4">
          <div className="glass-modal rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 theme-transition relative text-left">
            <div className="flex justify-between items-center border-b border-bdr-base pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="text-brand-primary w-5 h-5 shrink-0" />
                <h3 className="font-extrabold text-lg text-txt-base">Detalle de Asignatura</h3>
              </div>
              <button onClick={() => setSelectedClassDetailModal(prev => ({ ...prev, isOpen: false }))} className="text-txt-muted hover:text-txt-base cursor-pointer text-sm">✕</button>
            </div>
            
            <div className="space-y-4">
              <div>
                <span className="text-[10px] text-txt-subtle uppercase block font-bold tracking-wider">Asignatura</span>
                <span className="text-base font-extrabold text-txt-base block mt-0.5">{selectedClassDetailModal.classData.name}</span>
                <span className="inline-block text-[10px] font-bold bg-brand-primary/10 text-brand-primary px-2 py-0.5 rounded border border-brand-primary/20 mt-1">{selectedClassDetailModal.classData.key}</span>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-bg-surface border border-bdr-base/40 p-3 rounded-xl">
                  <span className="text-[9px] text-txt-subtle uppercase block font-bold tracking-wider">Horario de Agenda</span>
                  <span className="text-xs font-bold text-txt-base block mt-0.5">{selectedClassDetailModal.classData.schedule || selectedClassDetailModal.classData.time}</span>
                </div>
                
                <div className="bg-bg-surface border border-bdr-base/40 p-3 rounded-xl">
                  <span className="text-[9px] text-txt-subtle uppercase block font-bold tracking-wider">Alumnos En Rol</span>
                  <span className="text-xs font-bold text-txt-base block mt-0.5">{selectedClassDetailModal.classData.totalStudents || 0} inscritos</span>
                </div>
              </div>
              
              <div className="bg-bg-surface border border-bdr-base/40 p-4 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[9px] text-txt-subtle uppercase block font-bold tracking-wider">Rendimiento Promedio</span>
                  <span className="text-xs font-bold text-txt-muted block mt-0.5">Asistencias acumuladas</span>
                </div>
                <div className="text-right">
                  <span className={`text-xl font-extrabold ${selectedClassDetailModal.classData.asistencia_promedio < 80 ? 'text-rose-500' : 'text-emerald-500'}`}>
                    {selectedClassDetailModal.classData.asistencia_promedio || 0}%
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-bdr-base/60">
              <button 
                type="button" 
                onClick={() => setSelectedClassDetailModal(prev => ({ ...prev, isOpen: false }))}
                className="px-5 py-2.5 bg-brand-primary hover:bg-brand-hover text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition-all active:scale-[0.98]"
              >
                Cerrar Detalle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. TOAST NOTIFICATION */}
    </div>
  );
}
