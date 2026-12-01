import React from 'react';
import { AlertTriangle, BookOpen, Calendar, CheckCircle, Clock, Edit, FileSpreadsheet, Lock, Mail, RefreshCw, Trash2, Users } from 'lucide-react';
import { notify } from '../services/feedback';
import { renderCSSChartHTML, renderCSSSubjectChartHTML } from '../utils/reportCharts';

/**
 * Pestaña "Docentes" del panel de administración: lista de docentes,
 * ficha del docente seleccionado, horario semanal editable y reportes.
 * El editor de horario y los modales siguen en AdminDashboard (llegan por props).
 */
export default function DocentesTab({
  selectedWeek,
  setSelectedWeek,
  setIsImportModalOpen,
  showAllTeachersInInter,
  setShowAllTeachersInInter,
  isIntersemestral,
  isPastCycle,
  adminData,
  setAdminSearch,
  adminSearch,
  setAdminShift,
  adminShift,
  setAdminSelectedTeacherId,
  adminSelectedTeacherId,
  adminTeacherDetail,
  loadingTeacherDetail,
  displayedDocentes,
  setShowRiskModal,
  isEditingSchedule,
  resizingData,
  editableGrupos,
  savingScheduleChanges,
  getTeacherBlocks,
  getVisibleHours,
  handleStartEditing,
  handleCancelChanges,
  handleSaveChanges,
  handleDragStart,
  handleDragOver,
  handleDrop,
  handleResizeMouseDown,
  handleCellDoubleClick,
  handleCardDoubleClick,
  handleAssignClassClick,
  handleUnassignClass,
  handleDeleteTeacher,
  handleCreateTeacherClick,
  handleEditTeacherClick,
}) {
  const getTeacherAvatar = (name, size = 'md') => {
    if (!name) return null;
    const initials = name.split(' ')
                         .filter(n => n.length > 0)
                         .slice(0, 2)
                         .map(n => n[0].toUpperCase())
                         .join('');
    
    const colors = [
      // Tonos sólidos y sobrios para las iniciales (antes degradados de colores neón)
      'from-[#1f4fa8] to-[#1f4fa8]',
      'from-[#0f766e] to-[#0f766e]',
      'from-[#5b4b8a] to-[#5b4b8a]',
      'from-[#9a5b13] to-[#9a5b13]',
      'from-[#a3343a] to-[#a3343a]',
      'from-[#2f5d7c] to-[#2f5d7c]'
    ];
    const code = name.charCodeAt(0) + (name.charCodeAt(1) || 0);
    const gradient = colors[code % colors.length];

    const sizeClasses = {
      sm: 'w-8 h-8 text-xs',
      md: 'w-10 h-10 text-sm',
      lg: 'w-16 h-16 text-xl'
    };

    return (
      <div className={`rounded-xl bg-gradient-to-br ${gradient} text-white font-extrabold flex items-center justify-center shadow-md shrink-0 select-none ${sizeClasses[size]}`}>
        {initials}
      </div>
    );
  };

  const getLiveClass = (grupos) => {
    if (!grupos || grupos.length === 0) return null;
    const now = new Date();
    const day = now.getDay();
    const hour = now.getHours();
    const min = now.getMinutes();
    const currentMinutes = hour * 60 + min;

    for (let g of grupos) {
      const sched = g.schedule.toLowerCase();
      let days = [];
      let startMin = 0;
      let endMin = 0;

      if (sched.includes('lunes')) days.push(1);
      if (sched.includes('martes')) days.push(2);
      if (sched.includes('miércoles')) days.push(3);
      if (sched.includes('jueves')) days.push(4);
      if (sched.includes('viernes')) days.push(5);

      const match = sched.match(/(\d{2}):(\d{2})\s*-\s*(\d{2}):(\d{2})/);
      if (match) {
        startMin = parseInt(match[1]) * 60 + parseInt(match[2]);
        endMin = parseInt(match[3]) * 60 + parseInt(match[4]);
      }

      if (days.includes(day) && currentMinutes >= startMin && currentMinutes <= endMin) {
        return g;
      }
    }
    return null;
  };

  const handleSendReminder = (teacherName) => {
    notify(`Recordatorio enviado a ${teacherName}.`, 'success');
  };

  const handleExportTeacherPDF = (teacherDetail) => {
    if (!teacherDetail || !teacherDetail.data) return;
    const tData = teacherDetail.data;
    const tName = teacherDetail.name;
    const tEmail = adminData?.docentes?.find(d => d.docente_id === adminSelectedTeacherId)?.correo || 'N/A';
    const tShift = adminData?.docentes?.find(d => d.docente_id === adminSelectedTeacherId)?.turno || 'N/A';
    const tAvg = tData.grupos.length > 0 
      ? Math.round(tData.grupos.reduce((acc, g) => acc + g.asistencia_promedio, 0) / tData.grupos.length)
      : 85;
    const riskCount = tData.alumnosEnRiesgo?.length || 0;

    const printWindow = window.open('', '_blank');
    
    const dailyChartData = (tData.series || []).map(s => ({
      day: s.label,
      Asistencia: s.asistencias
    }));

    const breakdownSubjects = [
      { name: 'Asistencias Puntuales', attendanceRate: tData.asistencia_desglose?.asistieron || 0 },
      { name: 'Retardos (Tolerancia)', attendanceRate: tData.asistencia_desglose?.retardos || 0 },
      { name: 'Inasistencias (Faltas)', attendanceRate: tData.asistencia_desglose?.faltas || 0 },
      { name: 'Faltas Justificadas', attendanceRate: tData.asistencia_desglose?.justificados || 0 }
    ];

    printWindow.document.write(`
      <html>
        <head>
          <title>Reporte de Docente - ${tName}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&display=swap');
            * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              color-adjust: exact !important;
            }
            body { font-family: 'Archivo', 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 40px; background-color: #ffffff; }
            .header { border-bottom: 3px double #0052cc; padding-bottom: 15px; margin-bottom: 25px; display: flex; justify-content: space-between; align-items: center; }
            .title-area { flex-grow: 1; }
            .title { font-size: 22px; font-weight: 800; color: #0052cc; letter-spacing: -0.5px; }
            .subtitle { font-size: 13px; color: #64748b; margin-top: 5px; font-weight: 500; }
            .watermark { height: 55px; opacity: 0.95; object-fit: contain; margin-left: 20px; }
            .kpi-container { display: flex; gap: 20px; margin-bottom: 30px; }
            .kpi-card { flex: 1; padding: 15px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #f8fafc; }
            .kpi-val { font-size: 20px; font-weight: 800; color: #0052cc; }
            .kpi-label { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 600; }
            .section-title { font-size: 15px; font-weight: 700; margin-top: 30px; margin-bottom: 15px; color: #0052cc; border-left: 4px solid #0052cc; padding-left: 10px; text-transform: uppercase; page-break-after: avoid; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 15px; page-break-inside: avoid; }
            th { background-color: #0052cc; color: white; text-align: left; padding: 10px; font-size: 11px; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; }
            td { padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #334155; }
            tr:nth-child(even) td { background-color: #f8fafc; }
            .val-good { color: #15803d; font-weight: bold; }
            .val-warning { color: #b45309; font-weight: bold; }
            .val-danger { color: #b91c1c; font-weight: bold; }
            .footer { margin-top: 50px; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 15px; text-align: center; font-weight: 500; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="title-area">
              <div class="title">REPORTE INDIVIDUAL DE ASISTENCIA (DOCENTE)</div>
              <div class="subtitle">Docente: <strong>${tName}</strong> | Correo: <strong>${tEmail}</strong> | Turno: <strong>${tShift}</strong> | Generado: ${new Date().toLocaleString()}</div>
            </div>
            <img src="${window.location.origin}/isc_logo.jpg" alt="Logo ISC" class="watermark" />
          </div>

          <div class="kpi-container">
            <div class="kpi-card">
              <div class="kpi-val">${tAvg}%</div>
              <div class="kpi-label">Asistencia Promedio</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-val">${tData.grupos?.length || 0}</div>
              <div class="kpi-label">Grupos Activos</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-val" style="${riskCount > 0 ? 'color: #ef4444;' : 'color: #10b981;'}">${riskCount}</div>
              <div class="kpi-label">Alumnos en Riesgo</div>
            </div>
          </div>

          ${renderCSSChartHTML(dailyChartData, "HISTORIAL DE ASISTENCIA (TENDENCIA TEMPORAL)")}

          <div class="section-title">Grupos Asignados y Rendimiento</div>
          <table>
            <thead>
              <tr>
                <th>Clave</th>
                <th>Nombre del Grupo</th>
                <th>Horario de Clase</th>
                <th>Alumnos Inscritos</th>
                <th>Asistencia</th>
              </tr>
            </thead>
            <tbody>
              ${tData.grupos?.map(g => {
                const gRate = g.asistencia_promedio;
                const gClass = gRate >= 85 ? 'val-good' : gRate >= 80 ? 'val-warning' : 'val-danger';
                return `
                  <tr>
                    <td><strong>${g.key}</strong></td>
                    <td>${g.name}</td>
                    <td>${g.schedule}</td>
                    <td>${g.totalStudents}</td>
                    <td class="${gClass}">${gRate}%</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>

          <div style="page-break-inside: avoid; margin-top: 35px;">
            ${renderCSSSubjectChartHTML(breakdownSubjects, "DISTRIBUCIÓN PORCENTUAL DE REGISTROS DE ASISTENCIA")}
          </div>

          ${riskCount > 0 ? `
            <div class="section-title" style="color: #b91c1c; border-left-color: #b91c1c; margin-top: 35px;">Alumnos en Riesgo de Reprobar (< 80% Asistencia)</div>
            <table>
              <thead>
                <tr style="background-color: #b91c1c;">
                  <th style="background-color: #b91c1c;">Matrícula</th>
                  <th style="background-color: #b91c1c;">Nombre del Alumno</th>
                  <th style="background-color: #b91c1c;">Materia</th>
                  <th style="background-color: #b91c1c; text-align: right;">Asistencia</th>
                </tr>
              </thead>
              <tbody>
                ${tData.alumnosEnRiesgo.map(s => `
                  <tr>
                    <td><code>${s.id}</code></td>
                    <td><strong>${s.name}</strong></td>
                    <td>${s.courseName} (${s.courseKey})</td>
                    <td class="val-danger" style="text-align: right;">${s.attendanceRate}%</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : `
            <div style="margin-top: 35px; padding: 15px; border: 1px solid #dcfce7; border-radius: 8px; background-color: #f0fdf4; color: #16a34a; font-weight: 600; font-size: 13px; text-align: center; page-break-inside: avoid;">
              ✔ No se reportan alumnos en riesgo en las asignaturas asignadas a este docente.
            </div>
          `}

          <div class="footer">RinoAsist - Reporte Oficial de Dirección de Carrera</div>
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
              }, 300);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleExportTeacherReport = (teacherDetail) => {
    if (!teacherDetail || !teacherDetail.data) return;
    const tData = teacherDetail.data;
    const tName = teacherDetail.name;
    const tEmail = adminData?.docentes?.find(d => d.docente_id === adminSelectedTeacherId)?.correo || 'N/A';
    const tShift = adminData?.docentes?.find(d => d.docente_id === adminSelectedTeacherId)?.turno || 'N/A';
    const tAvg = tData.grupos.length > 0 
      ? Math.round(tData.grupos.reduce((acc, g) => acc + g.asistencia_promedio, 0) / tData.grupos.length)
      : 85;

    let htmlContent = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <!--[if gte mso 9]>
        <xml>
          <x:ExcelWorkbook>
            <x:ExcelWorksheets>
              <x:ExcelWorksheet>
                <x:Name>Reporte Docente</x:Name>
                <x:WorksheetOptions>
                  <x:DisplayGridlines/>
                </x:WorksheetOptions>
              </x:ExcelWorksheet>
            </x:ExcelWorkbook>
          </xml>
          <![endif]-->
          <style>
            table { border-collapse: collapse; }
            th { background-color: #0052cc; color: #ffffff; font-family: Arial, sans-serif; font-size: 11pt; font-weight: bold; border: 1px solid #cbd5e1; text-align: center; padding: 8px; }
            td { font-family: Arial, sans-serif; font-size: 10pt; border: 1px solid #cbd5e1; padding: 6px; text-align: left; }
            .title-row { font-size: 14pt; font-weight: bold; color: #0052cc; font-family: Arial, sans-serif; }
            .section-title { font-size: 12pt; font-weight: bold; color: #0052cc; background-color: #f1f5f9; padding: 8px; border: 1px solid #cbd5e1; }
            .meta-row { font-size: 9pt; color: #64748b; font-style: italic; font-family: Arial, sans-serif; }
            .val-good { color: #15803d; font-weight: bold; background-color: #dcfce7; text-align: right; }
            .val-warning { color: #b45309; font-weight: bold; background-color: #fef3c7; text-align: right; }
            .val-danger { color: #b91c1c; font-weight: bold; background-color: #fee2e2; text-align: right; }
            .bar-cell { font-family: 'Courier New', monospace; letter-spacing: -1px; text-align: left; font-weight: bold; color: #0052cc; }
          </style>
        </head>
        <body>
          <table>
            <tr>
              <td colspan="6" class="title-row" style="border: none;">REPORTE INDIVIDUAL DEL DOCENTE</td>
            </tr>
            <tr>
              <td colspan="6" class="meta-row" style="border: none;">Docente: ${tName} | Correo: ${tEmail} | Turno: ${tShift} | Asistencia General: ${tAvg}% | Generado: ${new Date().toLocaleString()}</td>
            </tr>
            <tr><td colspan="6" style="border: none;"></td></tr>
            
            <tr>
              <td colspan="6" class="section-title">GRUPOS ASIGNADOS Y RENDIMIENTO</td>
            </tr>
            <thead>
              <tr>
                <th>Grupo / Clave</th>
                <th>Materia</th>
                <th>Horario</th>
                <th>Alumnos Inscritos</th>
                <th>Tasa Asistencia</th>
                <th>Gráfico de Barras</th>
              </tr>
            </thead>
            <tbody>
      `;

    tData.grupos.forEach(g => {
      const val = g.asistencia_promedio;
      const gClass = val >= 85 ? 'val-good' : val >= 80 ? 'val-warning' : 'val-danger';
      const gBar = '■'.repeat(Math.round(val / 10)) + '□'.repeat(10 - Math.round(val / 10));
      htmlContent += `
        <tr>
          <td><strong>${g.key}</strong></td>
          <td>${g.name}</td>
          <td>${g.schedule}</td>
          <td style="text-align: right;">${g.totalStudents}</td>
          <td class="${gClass}">${val}%</td>
          <td class="bar-cell">${gBar}</td>
        </tr>
      `;
    });

    if (tData.asistencia_desglose) {
      htmlContent += `
        <tr><td colspan="6" style="border: none;"></td></tr>
        <tr>
          <td colspan="6" class="section-title">DISTRIBUCIÓN DE REGISTROS DE ASISTENCIA</td>
        </tr>
        <tr style="background-color: #0052cc; color: white;">
          <th colspan="2">Estatus</th>
          <th colspan="2">Porcentaje</th>
          <th colspan="2">Gráfico de Barras</th>
        </tr>
        <tr>
          <td colspan="2">Asistencias Puntuales</td>
          <td colspan="2" class="val-good">${tData.asistencia_desglose.asistieron}%</td>
          <td colspan="2" class="bar-cell" style="color: #16a34a;">${'■'.repeat(Math.round(tData.asistencia_desglose.asistieron / 10)) + '□'.repeat(10 - Math.round(tData.asistencia_desglose.asistieron / 10))}</td>
        </tr>
        <tr>
          <td colspan="2">Retardos (Tolerancia)</td>
          <td colspan="2" class="val-warning">${tData.asistencia_desglose.retardos}%</td>
          <td colspan="2" class="bar-cell" style="color: #d97706;">${'■'.repeat(Math.round(tData.asistencia_desglose.retardos / 10)) + '□'.repeat(10 - Math.round(tData.asistencia_desglose.retardos / 10))}</td>
        </tr>
        <tr>
          <td colspan="2">Inasistencias (Faltas)</td>
          <td colspan="2" class="val-danger">${tData.asistencia_desglose.faltas}%</td>
          <td colspan="2" class="bar-cell" style="color: #dc2626;">${'■'.repeat(Math.round(tData.asistencia_desglose.faltas / 10)) + '□'.repeat(10 - Math.round(tData.asistencia_desglose.faltas / 10))}</td>
        </tr>
        <tr>
          <td colspan="2">Faltas Justificadas</td>
          <td colspan="2" style="background-color: #e0f2fe; color: #0369a1; font-weight: bold; text-align: right;">${tData.asistencia_desglose.justificados}%</td>
          <td colspan="2" class="bar-cell" style="color: #0284c7;">${'■'.repeat(Math.round(tData.asistencia_desglose.justificados / 10)) + '□'.repeat(10 - Math.round(tData.asistencia_desglose.justificados / 10))}</td>
        </tr>
      `;
    }

    if (tData.alumnosEnRiesgo && tData.alumnosEnRiesgo.length > 0) {
      htmlContent += `
        <tr><td colspan="6" style="border: none;"></td></tr>
        <tr>
          <td colspan="6" class="section-title" style="color: #b91c1c;">ALUMNOS EN RIESGO DE REPROBAR (ASISTENCIA < 80%)</td>
        </tr>
        <tr style="background-color: #fee2e2;">
          <th>Matrícula</th>
          <th colspan="2">Nombre Completo</th>
          <th colspan="2">Materia</th>
          <th>Asistencia</th>
        </tr>
      `;
      tData.alumnosEnRiesgo.forEach(s => {
        htmlContent += `
          <tr>
            <td><code>${s.id}</code></td>
            <td colspan="2">${s.name}</td>
            <td colspan="2">${isIntersemestral ? 'Intersemestral' : `${s.course || s.courseName || ''} (${s.groupKey || s.courseKey || ''})`}</td>
            <td class="val-danger" style="text-align: right;">${s.attendanceRate || s.rate || 0}%</td>
          </tr>
        `;
      });
    } else {
      htmlContent += `
        <tr><td colspan="6" style="border: none;"></td></tr>
        <tr>
          <td colspan="6" style="font-style: italic; color: #16a34a; font-weight: bold; border: 1px solid #cbd5e1; padding: 10px;">✔ No se registran alumnos en riesgo en los grupos de este docente.</td>
        </tr>
      `;
    }

    htmlContent += `
          </tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([htmlContent], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const link = document.createElement("a");
    const safeName = tName.replace(/\s+/g, '_');
    link.href = URL.createObjectURL(blob);
    link.download = `Reporte_Docente_${safeName}.xls`;
    link.click();
  };

  return (
    <>
      {/* Teacher Search */}
      <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center theme-transition text-left">
        <div className="flex-grow space-y-1">
          <label className="text-[10px] font-bold text-txt-muted uppercase tracking-widest block">Buscar Docente (ISC)</label>
          <input 
            type="text"
            value={adminSearch}
            onChange={(e) => setAdminSearch(e.target.value)}
            placeholder="Buscar docente por nombre o correo..."
            className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm theme-transition"
          />
        </div>
        <div className="flex flex-wrap items-center gap-4 w-full sm:w-auto shrink-0">
          <div className="space-y-1 flex flex-col justify-end">
            <label className="text-[10px] font-bold text-txt-muted uppercase tracking-widest block mb-1">Filtrar por Turno</label>
            <div className="flex bg-bg-surface border border-bdr-base rounded-xl p-1 theme-transition w-full sm:w-auto self-start">
              {[
                { id: 'all', label: 'Todos' },
                { id: 'Matutino', label: 'Matutino' },
                { id: 'Vespertino', label: 'Vespertino' }
              ].map((shift) => (
                <button
                  key={shift.id}
                  type="button"
                  onClick={() => setAdminShift(shift.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer select-none ${
                    adminShift === shift.id
                      ? 'bg-brand-primary text-white shadow-sm'
                      : 'text-txt-muted hover:text-brand-primary'
                  }`}
                >
                  {shift.label}
                </button>
              ))}
            </div>
          </div>

          {isIntersemestral && (
            <div 
              className="flex items-center gap-2 select-none cursor-pointer self-end pb-2 h-10" 
              onClick={() => setShowAllTeachersInInter(!showAllTeachersInInter)}
            >
              <input 
                type="checkbox" 
                checked={showAllTeachersInInter} 
                onChange={() => {}} // Handled by parent div
                className="rounded border-bdr-base text-brand-primary focus:ring-brand-primary w-4 h-4 cursor-pointer"
              />
              <span className="text-xs font-bold text-txt-muted hover:text-txt-base transition-colors">Ver plantilla completa</span>
            </div>
          )}
        </div>
      </div>

      {/* Docentes Grid */}
      <div className="space-y-4 text-left">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h3 className="font-extrabold text-xl">Docentes Registrados</h3>
            <span className="text-xs font-semibold text-txt-muted">{displayedDocentes.length || 0} profesores en carrera</span>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            {!isPastCycle ? (
              <>
                <button 
                  onClick={() => setIsImportModalOpen(true)}
                  className="bg-bg-surface border border-bdr-base hover:border-brand-primary/30 text-txt-base hover:text-brand-primary font-bold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 shadow-sm hover:scale-[1.02] transition-all cursor-pointer theme-transition"
                >
                  <FileSpreadsheet className="w-4 h-4 text-brand-primary" />
                  <span>Cargar Horarios</span>
                </button>
                <button 
                  onClick={handleCreateTeacherClick} 
                  className="bg-brand-primary hover:bg-brand-hover text-white font-bold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 shadow-md hover:scale-[1.02] transition-all cursor-pointer theme-transition"
                >
                  <Users className="w-4 h-4" />
                  <span>Registrar Docente</span>
                </button>
              </>
            ) : (
              <span className="text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/25 px-3 py-2 rounded-xl flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>Solo Lectura</span>
              </span>
            )}
          </div>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayedDocentes.map((docente) => {
            const isSelected = adminSelectedTeacherId === docente.docente_id;
            return (
              <div 
                key={docente.docente_id}
                onClick={() => setAdminSelectedTeacherId(docente.docente_id)}
                className={`p-5 rounded-2xl border transition-all duration-300 cursor-pointer text-left relative overflow-hidden group hover:scale-[1.01] ${
                  isSelected 
                    ? 'bg-brand-primary/5 border-brand-primary shadow-md' 
                    : 'bg-bg-card border-bdr-base hover:border-brand-primary/45 shadow-sm'
                }`}
              >
                {isSelected && (
                  <div className="absolute top-0 right-0 w-8 h-8 bg-brand-primary text-white flex items-center justify-center rounded-bl-xl font-bold">
                    ✓
                  </div>
                )}
                <div className="flex items-center gap-3">
                  {getTeacherAvatar(docente.docente, 'md')}
                  <div className="min-w-0 flex-1">
                    <h4 className="font-extrabold text-base truncate pr-2 text-txt-base">{docente.docente}</h4>
                    <p className="text-xs text-txt-subtle mt-0.5 truncate">{docente.correo}</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-bdr-base/60">
                  <div>
                    <span className="text-[10px] text-txt-subtle uppercase block font-semibold">Grupos</span>
                    <span className="text-sm font-bold text-txt-base">{docente.grupos}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-txt-subtle uppercase block font-semibold">Turno</span>
                    <span className="text-sm font-bold text-brand-primary">{docente.turno}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-txt-subtle uppercase block font-semibold">Asistencia</span>
                    <span className="text-sm font-bold text-emerald-500">{docente.asistencia_promedio}%</span>
                  </div>
                </div>
              </div>
            );
          })}
          {(!displayedDocentes || displayedDocentes.length === 0) && (
            <p className="text-txt-subtle text-sm col-span-full">No se encontraron docentes con los criterios ingresados.</p>
          )}
        </div>
      </div>

      {/* Selected Teacher Details */}
      {adminSelectedTeacherId && adminTeacherDetail && (
        <div className="border-t border-bdr-base pt-8 space-y-8 animate-fadeIn text-left">
          <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm flex flex-col md:flex-row gap-5 items-center justify-between theme-transition text-left w-full">
            <div className="flex items-center gap-4 w-full md:w-auto">
              {getTeacherAvatar(adminTeacherDetail.name, 'lg')}
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold text-brand-primary uppercase tracking-widest bg-brand-primary/10 border border-brand-primary/20 px-2.5 py-0.5 rounded-md">Docente ISC</span>
                <h3 className="text-2xl font-extrabold tracking-tight mt-0.5 text-txt-base">{adminTeacherDetail.name}</h3>
                <p className="text-xs text-txt-muted font-semibold">{adminData?.docentes?.find(d => d.docente_id === adminSelectedTeacherId)?.correo}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto shrink-0 justify-end">
              <label className="text-xs font-bold text-txt-muted whitespace-nowrap">Semana:</label>
              <select 
                value={selectedWeek}
                onChange={(e) => setSelectedWeek(e.target.value)}
                className="bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-3 py-1.5 outline-none text-xs font-semibold cursor-pointer theme-transition w-36"
              >
                {adminData.weeks?.map((w) => (
                  <option key={w.id} value={w.id}>{w.label}</option>
                ))}
              </select>
            </div>
          </div>

          {loadingTeacherDetail ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map(i => (
                  <div key={i} className="bg-bg-card border border-bdr-base p-5 rounded-2xl shadow-sm theme-transition animate-pulse flex items-center gap-4">
                    <div className="h-12 w-12 bg-bg-surface rounded-xl"></div>
                    <div className="space-y-2 flex-grow">
                      <div className="h-3 w-16 bg-bg-surface rounded-md"></div>
                      <div className="h-5 w-24 bg-bg-surface rounded-md"></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-bg-card border border-bdr-base p-5 rounded-2xl shadow-sm flex items-center gap-4 theme-transition">
                  <div className="p-3.5 bg-brand-primary/10 text-brand-primary rounded-xl shrink-0">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-txt-subtle uppercase block font-bold tracking-wider">Estatus Actual</span>
                    {(() => {
                      const liveClass = getLiveClass(adminTeacherDetail.data?.grupos);
                      const hasPending = adminTeacherDetail.data?.cumplimiento?.some(c => c.estado === 'Pendiente');
                      if (liveClass) {
                        return (
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping"></span>
                            <span className="text-xs font-bold text-emerald-500">En Clase Ahora</span>
                          </div>
                        );
                      } else if (hasPending) {
                        return (
                          <div className="flex items-center gap-1 text-rose-500">
                            <AlertTriangle className="w-3.5 h-3.5 animate-pulse shrink-0" />
                            <span className="text-xs font-bold">Falta Pase de Lista</span>
                          </div>
                        );
                      } else {
                        return <span className="text-xs font-bold text-txt-muted block">Sin clase en curso</span>;
                      }
                    })()}
                    <span className="text-xs font-semibold text-txt-subtle block">
                      Turno: {adminData?.docentes?.find(d => d.docente_id === adminSelectedTeacherId)?.turno || 'Matutino'}
                    </span>
                  </div>
                </div>

                <div className="bg-bg-card border border-bdr-base p-5 rounded-2xl shadow-sm flex items-center gap-4 theme-transition">
                  <div className="p-3.5 bg-indigo-500/10 text-indigo-500 rounded-xl shrink-0">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-txt-subtle uppercase block font-bold tracking-wider">Cumplimiento Pases Lista</span>
                    {(() => {
                      const totalListTakes = adminTeacherDetail.data?.cumplimiento?.length || 8;
                      const completedListTakes = adminTeacherDetail.data?.cumplimiento?.filter(c => c.estado === 'Completado').length || 8;
                      const compliancePct = Math.round((completedListTakes / totalListTakes) * 100);
                      return (
                        <>
                          <div className="text-lg font-extrabold text-txt-base">{compliancePct}%</div>
                          <span className="text-xs font-semibold text-txt-muted block">
                            {completedListTakes} de {totalListTakes} clases registradas
                          </span>
                        </>
                      );
                    })()}
                  </div>
                </div>

                <div 
                  onClick={() => {
                    const riskCount = adminTeacherDetail.data?.alumnosEnRiesgo?.length || 0;
                    if (riskCount > 0) setShowRiskModal(true);
                  }}
                  className={`p-5 rounded-2xl border flex items-center gap-4 shadow-sm transition-all duration-300 theme-transition ${
                    (adminTeacherDetail.data?.alumnosEnRiesgo?.length || 0) > 0 
                      ? 'bg-rose-500/5 border-rose-500/35 hover:bg-rose-500/10 cursor-pointer hover:scale-[1.01]' 
                      : 'bg-bg-card border-bdr-base'
                  }`}
                >
                  <div className={`p-3.5 rounded-xl shrink-0 ${
                    (adminTeacherDetail.data?.alumnosEnRiesgo?.length || 0) > 0 ? 'bg-rose-500/15 text-rose-500' : 'bg-emerald-500/10 text-emerald-500'
                  }`}>
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div className="space-y-1 flex-1">
                    <span className="text-[10px] text-txt-subtle uppercase block font-bold tracking-wider">Alumnos en Riesgo</span>
                    {(() => {
                      const riskCount = adminTeacherDetail.data?.alumnosEnRiesgo?.length || 0;
                      return (
                        <>
                          <div className={`text-lg font-extrabold ${riskCount > 0 ? 'text-rose-500 animate-pulse' : 'text-emerald-500'}`}>
                            {riskCount} Alumnos
                          </div>
                          {riskCount > 0 ? (
                            <span className="text-[11px] font-bold text-rose-600 dark:text-rose-455 hover:underline flex items-center gap-1 cursor-pointer">
                              Ver alumnos en riesgo ➔
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-txt-muted block">Todos arriba del 80%</span>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Live Banner */}
              {(() => {
                const activeGrp = getLiveClass(adminTeacherDetail.data?.grupos);
                if (activeGrp) {
                  return (
                    <div className="bg-emerald-500/10 border border-emerald-500/25 p-4 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 animate-pulse theme-transition text-left">
                      <div className="flex items-center gap-2.5">
                        <span className="w-3.5 h-3.5 bg-emerald-500 rounded-full shrink-0 flex items-center justify-center">
                          <span className="w-2 h-2 bg-white rounded-full"></span>
                        </span>
                        <div className="text-xs">
                          <span className="font-bold text-emerald-600 dark:text-emerald-450 block sm:inline mr-1">EN CURSO AHORA:</span>
                          <span className="font-semibold text-txt-base">{activeGrp.name} ({activeGrp.key})</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-txt-muted uppercase tracking-wider bg-bg-surface px-2.5 py-1 rounded-xl border border-bdr-base theme-transition shrink-0">
                        Horario: {activeGrp.schedule}
                      </span>
                    </div>
                  );
                }
                return null;
              })()}

              {/* Teacher detailed lists & panels */}
              <div className="grid lg:grid-cols-3 gap-6 items-start text-left">
                <div className="lg:col-span-2 space-y-6">
                  <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm space-y-4 theme-transition">
                    <div className="flex justify-between items-center pb-2 border-b border-bdr-base/50">
                      <h4 className="font-extrabold text-lg">Grupos Asignados y Rendimiento</h4>
                      <span className="text-xs font-bold text-brand-primary bg-brand-primary/10 border border-brand-primary/20 px-2 py-0.5 rounded-lg">
                        {adminTeacherDetail.data?.grupos?.length || 0} Grupos
                      </span>
                    </div>
                    
                    <div className="space-y-4">
                      {adminTeacherDetail.data?.grupos?.map((grupo) => (
                        <div key={grupo.id} className="p-4 rounded-xl border border-bdr-base bg-bg-surface flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 theme-transition">
                          <div className="space-y-1 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-txt-base">
                                {isIntersemestral ? 'Intersemestral' : grupo.name}
                              </span>
                              {!isIntersemestral && (
                                <span className="text-[10px] font-bold bg-brand-primary/10 text-brand-primary px-1.5 py-0.2 rounded border border-brand-primary/20">
                                  {grupo.key}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-x-4 text-xs text-txt-muted">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-txt-subtle" />
                                Horario: {grupo.schedule}
                              </span>
                              <span className="flex items-center gap-1">
                                <Users className="w-3.5 h-3.5 text-txt-subtle" />
                                Inscritos: {grupo.totalStudents} alumnos
                              </span>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-4 w-full sm:w-auto self-stretch sm:self-auto justify-between sm:justify-end">
                            <div className="text-right space-y-1">
                              <span className="text-xs text-txt-subtle block font-semibold">Tasa Asistencia</span>
                              <span className="text-base font-extrabold text-emerald-500 block leading-none">{grupo.asistencia_promedio}%</span>
                            </div>
                            
                            {!isPastCycle && (
                              <button 
                                onClick={() => handleUnassignClass(grupo.id, grupo.name)}
                                className="p-2 border border-bdr-base text-txt-subtle hover:text-rose-500 hover:border-rose-500/30 hover:bg-rose-500/5 rounded-xl transition-all duration-200 cursor-pointer flex items-center justify-center shadow-sm hover:scale-105"
                                title="Desvincular materia"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                      {(!adminTeacherDetail.data?.grupos || adminTeacherDetail.data?.grupos.length === 0) && (
                        <p className="text-txt-subtle text-sm">Este docente no tiene grupos activos.</p>
                      )}
                    </div>
                  </div>

                  {/* Weekly Timetable Grid */}
                  <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm space-y-4 theme-transition">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div>
                        <h4 className="font-extrabold text-lg">Distribución de Horario Semanal</h4>
                        <p className="text-xs text-txt-muted mt-0.5">Visualización y edición interactiva de la agenda de clases del docente.</p>
                      </div>
                      {isPastCycle ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 select-none">
                          <Lock className="w-3.5 h-3.5" />
                          Solo Lectura (Ciclo Cerrado)
                        </span>
                      ) : isEditingSchedule ? (
                        <div className="flex items-center gap-2 select-none">
                          <button
                            type="button"
                            onClick={handleCancelChanges}
                            className="px-4 py-2 border border-bdr-base hover:bg-bg-surface text-txt-subtle rounded-xl text-xs font-semibold cursor-pointer transition-all select-none"
                          >
                            Cancelar Cambios
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveChanges}
                            disabled={savingScheduleChanges}
                            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5 transition-all select-none"
                          >
                            {savingScheduleChanges ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle className="w-3.5 h-3.5" />
                            )}
                            <span>Guardar Cambios</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={handleStartEditing}
                          className="px-4 py-2 bg-brand-primary hover:bg-brand-hover text-white rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5 transition-all select-none"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Editar Horario</span>
                        </button>
                      )}
                    </div>

                    {isEditingSchedule && (
                      <div className="bg-brand-primary/5 border border-brand-primary/20 p-4 rounded-xl flex items-start gap-2.5 text-xs text-brand-primary font-medium theme-transition">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <p className="font-bold">Modo Edición Activado (Cambios sin guardar)</p>
                          <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-txt-muted">
                            <li>Haz <strong>doble clic en una celda vacía</strong> para asignar una materia rápido.</li>
                            <li>Haz <strong>doble clic en una materia</strong> para editar su horario o desvincularla.</li>
                            <li><strong>Arrastra una materia</strong> a otra celda para reubicarla.</li>
                            <li>Mantén presionado y <strong>arrastra la línea inferior</strong> de una materia para ajustar su duración.</li>
                          </ul>
                        </div>
                      </div>
                    )}

                    {/* Calendar CSS Grid */}
                    {(() => {
                      const teacherShift = adminData?.docentes?.find(d => d.docente_id === adminSelectedTeacherId)?.turno || 'Matutino';
                      const currentGrupos = isEditingSchedule ? editableGrupos : (adminTeacherDetail.data?.grupos || []);
                      const { hours: visibleHours, minHour } = getVisibleHours(currentGrupos, teacherShift);
                      const DAYS_OF_WEEK = [
                        { key: 'Lunes', label: 'Lunes', colIndex: 2 },
                        { key: 'Martes', label: 'Martes', colIndex: 3 },
                        { key: 'Miércoles', label: 'Miércoles', colIndex: 4 },
                        { key: 'Jueves', label: 'Jueves', colIndex: 5 },
                        { key: 'Viernes', label: 'Viernes', colIndex: 6 }
                      ];

                      return (
                        <div className="border border-bdr-base rounded-2xl overflow-hidden bg-bg-surface/30 theme-transition select-none">
                          {/* Grid Container */}
                          <div 
                            className="grid grid-cols-6"
                            style={{
                              gridTemplateColumns: '70px repeat(5, minmax(0, 1fr))'
                            }}
                          >
                            {/* Header Row */}
                            <div className="text-[10px] font-bold text-txt-muted text-center py-2.5 bg-bg-surface border-b border-r border-bdr-base uppercase tracking-wider flex items-center justify-center">
                              Hora
                            </div>
                            {DAYS_OF_WEEK.map(d => (
                              <div 
                                key={d.key} 
                                className="text-[10px] font-bold text-txt-muted text-center py-2.5 bg-bg-surface border-b border-r border-bdr-base last:border-r-0 uppercase tracking-wider flex items-center justify-center"
                              >
                                {d.label}
                              </div>
                            ))}

                            {/* Background Grid Cells */}
                            {visibleHours.map((h) => {
                              const startRow = h - minHour + 2;
                              const timeLabel = `${String(h).padStart(2, '0')}:00`;
                              
                              return (
                                <React.Fragment key={h}>
                                  {/* Time Label Column */}
                                  <div 
                                    className="text-[10px] font-bold text-txt-muted flex items-center justify-center border-b border-r border-bdr-base bg-bg-surface/20 h-[68px]"
                                    style={{ gridRow: startRow, gridColumn: 1 }}
                                  >
                                    {timeLabel}
                                  </div>
                                  
                                  {/* Days Columns */}
                                  {DAYS_OF_WEEK.map(d => (
                                    <div 
                                      key={d.key}
                                      className={`border-b border-r border-bdr-base last:border-r-0 h-[68px] transition-colors ${
                                        isEditingSchedule ? 'hover:bg-brand-primary/5 cursor-pointer' : ''
                                      }`}
                                      style={{ gridRow: startRow, gridColumn: d.colIndex }}
                                      onDragOver={handleDragOver}
                                      onDrop={(e) => handleDrop(e, d.key, h)}
                                      onDoubleClick={() => handleCellDoubleClick(d.key, h)}
                                    />
                                  ))}
                                </React.Fragment>
                              );
                            })}

                            {/* Foreground Class Cards */}
                            {getTeacherBlocks(currentGrupos).map((cls) => {
                              const dayObj = DAYS_OF_WEEK.find(d => d.key === cls.day);
                              if (!dayObj) return null;

                              const startRow = cls.startHour - minHour + 2;
                              const isResizingThis = resizingData && resizingData.blockId === cls.blockId;
                              const duration = isResizingThis ? resizingData.currentDuration : cls.duration;

                              // Skip drawing if outside our calculated rows
                              if (cls.startHour < minHour) return null;

                              return (
                                <div
                                  key={cls.blockId}
                                  className={`group relative m-1 p-2 rounded-xl border flex flex-col justify-between shadow-sm transition-all overflow-hidden ${
                                    isEditingSchedule 
                                      ? 'border-brand-primary/30 bg-brand-primary/10 hover:border-brand-primary/50 cursor-grab active:cursor-grabbing' 
                                      : 'border-brand-primary/20 bg-brand-primary/5'
                                  }`}
                                  style={{
                                    gridColumn: dayObj.colIndex,
                                    gridRow: `${startRow} / span ${duration}`,
                                    zIndex: 10,
                                    minHeight: `${duration * 68 - 8}px`
                                  }}
                                  draggable={isEditingSchedule}
                                  onDragStart={(e) => handleDragStart(e, cls)}
                                  onDoubleClick={(e) => handleCardDoubleClick(e, cls)}
                                >
                                  <div className="flex flex-col gap-1 select-none">
                                    <div className="flex items-start justify-between gap-1">
                                      <span className="text-[11px] font-extrabold leading-tight block break-words line-clamp-3 text-left text-txt-base group-hover:text-brand-primary transition-colors" title={isIntersemestral ? 'Intersemestral' : cls.name}>
                                        {isIntersemestral ? 'Intersemestral' : cls.name}
                                      </span>
                                      
                                      {isEditingSchedule && (
                                        <button
                                          type="button"
                                          onClick={(e) => handleCardDoubleClick(e, cls)}
                                          className="p-0.5 bg-bg-card border border-bdr-base rounded hover:text-brand-primary cursor-pointer transition-all opacity-0 group-hover:opacity-100 flex items-center justify-center shrink-0"
                                        >
                                          <Edit className="w-2.5 h-2.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-1 text-[9px] select-none shrink-0 border-t border-brand-primary/10 pt-1.5 mt-1.5">
                                    {!isIntersemestral && (
                                      <span className="font-bold bg-brand-primary/15 text-brand-primary px-1.5 py-0.5 rounded border border-brand-primary/25 shrink-0 w-max">{cls.key}</span>
                                    )}
                                    <span className="text-txt-muted font-bold whitespace-nowrap">
                                      {cls.startHour}:00 - {cls.startHour + duration}:00
                                    </span>
                                  </div>

                                  {/* Resize Handle */}
                                  {isEditingSchedule && (
                                    <div 
                                      className="absolute bottom-0 left-0 right-0 h-2 bg-transparent hover:bg-brand-primary/30 cursor-ns-resize transition-all flex items-center justify-center"
                                      onMouseDown={(e) => handleResizeMouseDown(e, cls)}
                                      title="Arrastra para cambiar la duración"
                                    >
                                      <div className="w-6 h-0.5 bg-brand-primary/30 rounded-full hover:bg-brand-primary/70" />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Compliance timeline */}
                  <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm space-y-4 theme-transition">
                    <div>
                      <h4 className="font-extrabold text-lg">Calendario de Cumplimiento</h4>
                      <p className="text-xs text-txt-muted mt-0.5">Seguimiento en tiempo real de los pases de lista registrados en las últimas clases programadas.</p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
                      {adminTeacherDetail.data?.cumplimiento?.map((classSession) => {
                        const isCompleted = classSession.estado === 'Completado';
                        const dateFormatted = new Date(classSession.fecha + 'T12:00:00').toLocaleDateString('es-MX', {
                          day: 'numeric',
                          month: 'short'
                        });
                        return (
                          <div 
                            key={classSession.id} 
                            className={`p-3 rounded-xl border flex flex-col justify-between h-20 transition-all duration-300 theme-transition ${
                              isCompleted 
                                ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-600 dark:text-emerald-450' 
                                : 'bg-amber-500/5 border-amber-500/35 text-amber-600 dark:text-amber-550'
                            }`}
                          >
                            <div className="flex justify-between items-start text-[10px] font-bold">
                              <span className="text-txt-muted">{dateFormatted}</span>
                              <span className={`w-2 h-2 rounded-full ${isCompleted ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`}></span>
                            </div>
                            <div className="space-y-0.5">
                              <span className="text-xs font-bold text-txt-base block truncate" title={classSession.materia}>{classSession.materia}</span>
                              <div className="flex justify-between items-center text-[9px] text-txt-muted">
                                <span>Grupo {classSession.grupo}</span>
                                <span className={`font-extrabold uppercase ${isCompleted ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-550'}`}>
                                  {isCompleted ? 'Registró' : 'Faltante'}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {(!adminTeacherDetail.data?.cumplimiento || adminTeacherDetail.data?.cumplimiento.length === 0) && (
                        <p className="text-txt-subtle text-xs col-span-full">No se registran clases calendarizadas recientemente.</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Column details */}
                <div className="space-y-6">
                  {adminTeacherDetail.data?.asistencia_desglose && (
                    <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm space-y-4 theme-transition text-left">
                      <div>
                        <h4 className="font-extrabold text-lg">Distribución de Registros</h4>
                        <p className="text-xs text-txt-muted mt-0.5">Desglose porcentual de los estados marcados en lista.</p>
                      </div>

                      <div className="space-y-3 pt-2">
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-txt-muted">Asistencias Puntuales</span>
                            <span className="text-emerald-500 font-bold">{adminTeacherDetail.data.asistencia_desglose.asistieron}%</span>
                          </div>
                          <div className="w-full bg-bg-surface border border-bdr-base/40 rounded-full h-1.5 theme-transition">
                            <div className="bg-emerald-500 h-1.5 rounded-full" style={{ width: `${adminTeacherDetail.data.asistencia_desglose.asistieron}%` }}></div>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-txt-muted">Retardos (Tolerancia)</span>
                            <span className="text-amber-500 font-bold">{adminTeacherDetail.data.asistencia_desglose.retardos}%</span>
                          </div>
                          <div className="w-full bg-bg-surface border border-bdr-base/40 rounded-full h-1.5 theme-transition">
                            <div className="bg-amber-500 h-1.5 rounded-full" style={{ width: `${adminTeacherDetail.data.asistencia_desglose.retardos}%` }}></div>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-txt-muted">Inasistencias (Faltas)</span>
                            <span className="text-rose-500 font-bold">{adminTeacherDetail.data.asistencia_desglose.faltas}%</span>
                          </div>
                          <div className="w-full bg-bg-surface border border-bdr-base/40 rounded-full h-1.5 theme-transition">
                            <div className="bg-rose-500 h-1.5 rounded-full" style={{ width: `${adminTeacherDetail.data.asistencia_desglose.faltas}%` }}></div>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-txt-muted">Faltas Justificadas</span>
                            <span className="text-brand-primary font-bold">{adminTeacherDetail.data.asistencia_desglose.justificados}%</span>
                          </div>
                          <div className="w-full bg-bg-surface border border-bdr-base/40 rounded-full h-1.5 theme-transition">
                            <div className="bg-brand-primary h-1.5 rounded-full" style={{ width: `${adminTeacherDetail.data.asistencia_desglose.justificados}%` }}></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Quick Actions Panel */}
                  <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm space-y-4 theme-transition text-left">
                    <h4 className="font-extrabold text-lg">Acciones Rápidas de Control</h4>
                    <div className="flex flex-col gap-2.5">
                      {!isPastCycle ? (
                        <button
                          onClick={handleAssignClassClick}
                          className="w-full py-2.5 px-4 bg-brand-primary hover:bg-brand-hover text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
                        >
                          <BookOpen className="w-4 h-4" />
                          Asignar Nueva Asignatura
                        </button>
                      ) : (
                        <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-600 dark:text-amber-400 text-xs font-semibold flex items-center gap-2">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>Ciclo en modo solo lectura</span>
                        </div>
                      )}
                      <button 
                        onClick={handleEditTeacherClick}
                        className="w-full py-2.5 px-4 bg-bg-surface border border-bdr-base hover:border-brand-primary/45 text-txt-base hover:text-brand-primary text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Users className="w-4 h-4 text-txt-subtle" />
                        Editar Datos Personales
                      </button>
                      <button 
                        onClick={() => handleSendReminder(adminTeacherDetail.name)}
                        className="w-full py-2.5 px-4 bg-bg-surface border border-bdr-base hover:border-brand-primary/45 text-txt-base hover:text-brand-primary text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Mail className="w-4 h-4 text-txt-subtle" />
                        Enviar Alerta de Pase Lista
                      </button>
                      <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-bdr-base/60">
                        <button
                          onClick={() => handleExportTeacherPDF(adminTeacherDetail)}
                          className="py-2 px-3 border border-bdr-base hover:bg-brand-primary/5 rounded-xl text-[10px] font-bold cursor-pointer text-brand-primary flex items-center justify-center gap-1 transition-all"
                        >
                          Ficha PDF
                        </button>
                        <button
                          onClick={() => handleExportTeacherReport(adminTeacherDetail)}
                          className="py-2 px-3 border border-bdr-base hover:bg-emerald-600/5 rounded-xl text-[10px] font-bold cursor-pointer text-emerald-650 dark:text-emerald-500 flex items-center justify-center gap-1 transition-all"
                        >
                          Excel XLS
                        </button>
                      </div>
                      {!isPastCycle && (
                        <button 
                          onClick={() => handleDeleteTeacher(adminSelectedTeacherId, adminTeacherDetail.name)}
                          className="w-full py-2.5 px-4 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 hover:text-rose-700 border border-rose-500/20 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 mt-2"
                        >
                          <Trash2 className="w-4 h-4" />
                          Dar de Baja Docente
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
