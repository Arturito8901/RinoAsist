import { useState } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, BarChart, Bar, Cell } from 'recharts';
import { ArrowRight, ChevronDown, Download, FileText, Layers, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { notify } from '../services/feedback';
import { renderCSSChartHTML, renderCSSSubjectChartHTML } from '../utils/reportCharts';
import { useTheme } from '../context/ThemeContext';
import { CustomTooltip } from './charts/adminChartHelpers';

/**
 * Pestaña "Resumen" del panel de administración: indicadores, gráficas,
 * desglose por semestre y grupo, exportaciones (PDF/Excel) y, en periodo
 * intersemestral, el control de materias, cupos e inscripciones.
 */
export default function ResumenTab({
  setActiveTab,
  setSelectedWeek,
  selectedWeek,
  setIsImportModalOpen,
  interClasses,
  selectedInterClassId,
  setSelectedInterClassId,
  interStudents,
  studentSearchQuery,
  setStudentSearchQuery,
  studentSearchResults,
  isIntersemestral,
  isPastCycle,
  loadIntersemestralData,
  refreshDashboardData,
  handleEnrollStudent,
  handleDeregisterStudent,
  handleDeleteInterClass,
  handleClearAllInterClasses,
  adminData,
  setAdminShift,
  adminShift,
  setAdminSelectedTeacherId,
  setAdminTeacherDetail,
  setSelectedDocenteIdForGroup,
  setShowCreateTempGroupModal,
  setTempGroupClave,
  setTempGroupTurno,
  setTempGroupCupo,
  setTempGroupSemestre,
  setTempGroupError,
  handleAssignClassClick,
}) {
  const { isDark } = useTheme();
  const [expandedSemesters, setExpandedSemesters] = useState({});
  const [exportingPDF, setExportingPDF] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportSuccessMessage, setExportSuccessMessage] = useState('');
  const [editingCupoId, setEditingCupoId] = useState(null);
  const [editingCupoValue, setEditingCupoValue] = useState(30);
  const [editingHorarioId, setEditingHorarioId] = useState(null);
  const [editingHorarioValue, setEditingHorarioValue] = useState('');

  const gridColor = isDark ? '#1e293b' : '#e2e8f0';
  const primaryChartColor = isDark ? '#3b82f6' : '#0052cc';
  const fontColor = isDark ? '#94a3b8' : '#64748b';

  const toggleSemesterExpand = (semesterName) => {
    setExpandedSemesters(prev => ({
      ...prev,
      [semesterName]: !prev[semesterName]
    }));
  };

  const semesterLabel = (label) => label.replace(/\s+/g, '_').replace(/[()]/g, '');

  const handleSaveCupo = async (classId) => {
    if (editingCupoValue === undefined || editingCupoValue < 1) {
      notify("El cupo mínimo es 1.", 'warning');
      return;
    }
    
    try {
      await api.updateIntersemestralCupo(classId, editingCupoValue);
      setEditingCupoId(null);
      await loadIntersemestralData();
      await refreshDashboardData();
    } catch (err) {
      notify(err.message || 'Error al actualizar cupo', 'error');
    }
  };

  const handleSaveHorario = async (classId) => {
    if (!editingHorarioValue || !editingHorarioValue.trim()) {
      notify("Por favor introduce un horario válido.", 'warning');
      return;
    }
    
    try {
      await api.updateAssignment(classId, editingHorarioValue);
      setEditingHorarioId(null);
      await loadIntersemestralData();
      await refreshDashboardData();
    } catch (err) {
      notify(err.message || 'Error al actualizar el horario', 'error');
    }
  };

  const handleExportPDF = () => {
    setExportingPDF(true);
    setTimeout(() => {
      setExportingPDF(false);
      const weekLabel = adminData.weeks?.find(w => w.id === selectedWeek)?.label || 'Semana';
      
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <html>
          <head>
            <title>Reporte de Asistencia General - ${weekLabel}</title>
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
              .title { font-size: 24px; font-weight: 800; color: #0052cc; letter-spacing: -0.5px; }
              .subtitle { font-size: 13px; color: #64748b; margin-top: 5px; font-weight: 500; }
              .watermark { height: 55px; opacity: 0.95; object-fit: contain; margin-left: 20px; }
              .kpi-container { display: flex; gap: 20px; margin-bottom: 30px; }
              .kpi-card { flex: 1; padding: 15px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #f8fafc; }
              .kpi-val { font-size: 20px; font-weight: 800; color: #0052cc; }
              .kpi-label { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 600; }
              .section-title { font-size: 16px; font-weight: 700; margin-top: 35px; margin-bottom: 15px; color: #0052cc; border-left: 4px solid #0052cc; padding-left: 10px; text-transform: uppercase; page-break-after: avoid; }
              table { width: 100%; border-collapse: collapse; margin-bottom: 15px; page-break-inside: avoid; }
              th { background-color: #0052cc; color: white; text-align: left; padding: 10px; font-size: 11px; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; }
              td { padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #334155; }
              tr:nth-child(even) td { background-color: #f8fafc; }
              .status-badge { display: inline-block; padding: 3px 8px; font-size: 10px; font-weight: 700; border-radius: 9999px; text-transform: uppercase; }
              .status-good { background-color: #dcfce7; color: #15803d; }
              .status-bad { background-color: #fee2e2; color: #b91c1c; }
              .footer { margin-top: 50px; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 15px; text-align: center; font-weight: 500; }
              .semester-block { page-break-inside: avoid; margin-bottom: 40px; }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="title-area">
                <div class="title">REPORTE INSTITUCIONAL DE ASISTENCIA (ISC)</div>
                <div class="subtitle">Semana de consulta: <strong>${weekLabel}</strong> | Generado: ${new Date().toLocaleString()}</div>
              </div>
              <img src="${window.location.origin}/isc_logo.jpg" alt="Logo ISC" class="watermark" />
            </div>
            
            <div class="kpi-container">
              <div class="kpi-card">
                <div class="kpi-val">${adminData.kpis?.avgAttendance || '85%'}</div>
                <div class="kpi-label">Promedio de Asistencia</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-val">${adminData.kpis?.atRisk || '0'}</div>
                <div class="kpi-label">Grupos en Riesgo (<80%)</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-val">80%</div>
                <div class="kpi-label">Meta Mínima Institucional</div>
              </div>
            </div>
            
            ${Object.keys(adminData.semesterDetailedData || {}).map(sem => {
              const semData = adminData.semesterDetailedData[sem];
              return `
                <div class="semester-block">
                  <div class="section-title">${sem} Semestre (Promedio General: ${semData.average}%)</div>
                  
                  ${renderCSSChartHTML(semData.generalDaily, `TENDENCIA DIARIA DE ASISTENCIA - ${sem.toUpperCase()} SEMESTRE`)}
                  
                  <table>
                    <thead>
                      <tr>
                        <th>Grupo</th>
                        <th>Asistencia Promedio Semanal</th>
                        <th>Estado de Meta (80%)</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${semData.groups.map(g => {
                        const statusClass = g.average >= 80 ? 'status-good' : 'status-bad';
                        const statusText = g.average >= 80 ? 'Cumple' : 'Alerta';
                        return `
                          <tr>
                            <td><strong>${g.name}</strong></td>
                            <td>${g.average}%</td>
                            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                          </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                  
                  ${renderCSSSubjectChartHTML(semData.subjects || [], `RENDIMIENTO DE MATERIAS - ${sem.toUpperCase()} SEMESTRE`)}
                </div>
              `;
            }).join('')}
            
            <div class="footer">RinoAsist - Portal Escolar Oficial de Monitoreo de Asistencias de Ingeniería en Sistemas Computacionales</div>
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
      
      setExportSuccessMessage('¡Reporte PDF institucional con gráficas generado!');
      setTimeout(() => setExportSuccessMessage(''), 4000);
    }, 1200);
  };

  const handleExportExcel = () => {
    setExportingExcel(true);
    setTimeout(() => {
      setExportingExcel(false);
      const weekLabel = adminData.weeks?.find(w => w.id === selectedWeek)?.label || 'Semana';
      
      let htmlContent = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="utf-8" />
          <!--[if gte mso 9]>
          <xml>
            <x:ExcelWorkbook>
              <x:ExcelWorksheets>
                <x:ExcelWorksheet>
                  <x:Name>Resumen General</x:Name>
                  <x:WorksheetOptions>
                    <x:DisplayGridlines/>
                  </x:WorksheetOptions>
                </x:ExcelWorksheet>
              </x:ExcelWorksheets>
            </x:ExcelWorkbook>
          </xml>
          <![endif]-->
          <style>
            table { border-collapse: collapse; }
            th { background-color: #0052cc; color: #ffffff; font-family: Arial, sans-serif; font-size: 11pt; font-weight: bold; border: 1px solid #cbd5e1; text-align: center; padding: 8px; }
            td { font-family: Arial, sans-serif; font-size: 10pt; border: 1px solid #cbd5e1; padding: 6px; text-align: left; }
            .title-row { font-size: 14pt; font-weight: bold; color: #0052cc; font-family: Arial, sans-serif; }
            .meta-row { font-size: 9pt; color: #64748b; font-style: italic; font-family: Arial, sans-serif; }
            .section-row { background-color: #e2e8f0; font-weight: bold; font-size: 11pt; color: #0f172a; }
            .val-good { color: #15803d; font-weight: bold; background-color: #dcfce7; text-align: right; }
            .val-warning { color: #b45309; font-weight: bold; background-color: #fef3c7; text-align: right; }
            .val-danger { color: #b91c1c; font-weight: bold; background-color: #fee2e2; text-align: right; }
            .bar-cell { font-family: 'Courier New', monospace; letter-spacing: -1px; text-align: left; font-weight: bold; color: #0052cc; }
          </style>
        </head>
        <body>
          <table>
            <tr>
              <td colspan="10" class="title-row" style="border: none;">REPORTE INSTITUCIONAL DE ASISTENCIA - INGENIERÍA EN SISTEMAS COMPUTACIONALES</td>
            </tr>
            <tr>
              <td colspan="10" class="meta-row" style="border: none;">Semana de consulta: ${weekLabel} | Generado: ${new Date().toLocaleString()}</td>
            </tr>
            <tr>
              <td colspan="10" style="border: none;"><strong>Meta Mínima Requerida:</strong> 80% de asistencia.</td>
            </tr>
            <tr><td colspan="10" style="border: none;"></td></tr>
            
            <thead>
              <tr>
                <th>Semestre</th>
                <th>Grupo / Detalle</th>
                <th>Asistencia Promedio</th>
                <th>Estado Meta</th>
                <th>Gráfico de Barras</th>
                <th>Lunes</th>
                <th>Martes</th>
                <th>Miércoles</th>
                <th>Jueves</th>
                <th>Viernes</th>
              </tr>
            </thead>
            <tbody>
      `;
      
      Object.keys(adminData.semesterDetailedData || {}).forEach(sem => {
        const semData = adminData.semesterDetailedData[sem];
        const semAvg = semData.average;
        const semClass = semAvg >= 85 ? 'val-good' : semAvg >= 80 ? 'val-warning' : 'val-danger';
        const semStatus = semAvg >= 80 ? 'CUMPLE' : 'ALERTA';
        const semBar = '■'.repeat(Math.round(semAvg / 10)) + '□'.repeat(10 - Math.round(semAvg / 10));
        
        const dailyVals = {};
        semData.generalDaily.forEach(d => {
          dailyVals[d.day] = d.Asistencia;
        });
        
        htmlContent += `
          <tr class="section-row">
            <td>${sem}</td>
            <td>Consolidado Semestral</td>
            <td class="${semClass}">${semAvg}%</td>
            <td>${semStatus}</td>
            <td class="bar-cell">${semBar}</td>
            <td style="text-align: right;">${dailyVals['Lun'] || 0}%</td>
            <td style="text-align: right;">${dailyVals['Mar'] || 0}%</td>
            <td style="text-align: right;">${dailyVals['Mie'] || 0}%</td>
            <td style="text-align: right;">${dailyVals['Jue'] || 0}%</td>
            <td style="text-align: right;">${dailyVals['Vie'] || 0}%</td>
          </tr>
        `;

        if (semData.subjects) {
          semData.subjects.forEach(sub => {
            const subAvg = sub.attendanceRate;
            const subClass = subAvg >= 85 ? 'val-good' : subAvg >= 80 ? 'val-warning' : 'val-danger';
            const subBar = '■'.repeat(Math.round(subAvg / 10)) + '□'.repeat(10 - Math.round(subAvg / 10));
            htmlContent += `
              <tr>
                <td style="color: #64748b; font-style: italic; padding-left: 15px;">— ${sem}</td>
                <td style="color: #334155; font-weight: bold; padding-left: 10px;">Consolidado: ${sub.name}</td>
                <td class="${subClass}">${subAvg}%</td>
                <td></td>
                <td class="bar-cell" style="color: #475569;">${subBar}</td>
                <td colspan="5" style="background-color: #f1f5f9; color: #64748b; text-align: center; font-size: 8pt; font-style: italic;">Promedio Semestral Materia</td>
              </tr>
            `;
          });
        }
        
        semData.groups.forEach(g => {
          const gAvg = g.average;
          const gClass = gAvg >= 85 ? 'val-good' : gAvg >= 80 ? 'val-warning' : 'val-danger';
          const gStatus = gAvg >= 80 ? 'CUMPLE' : 'ALERTA';
          const gBar = '■'.repeat(Math.round(gAvg / 10)) + '□'.repeat(10 - Math.round(gAvg / 10));
          
          const gDailyVals = {};
          g.daily.forEach(d => {
            gDailyVals[d.day] = d.Asistencia;
          });
          
          htmlContent += `
            <tr>
              <td style="color: #64748b; font-style: italic; padding-left: 15px;">— ${sem}</td>
              <td><strong>${g.name}</strong></td>
              <td class="${gClass}">${gAvg}%</td>
              <td>${gStatus}</td>
              <td class="bar-cell">${gBar}</td>
              <td style="text-align: right;">${gDailyVals['Lun'] || 0}%</td>
              <td style="text-align: right;">${gDailyVals['Mar'] || 0}%</td>
              <td style="text-align: right;">${gDailyVals['Mie'] || 0}%</td>
              <td style="text-align: right;">${gDailyVals['Jue'] || 0}%</td>
              <td style="text-align: right;">${gDailyVals['Vie'] || 0}%</td>
            </tr>
          `;

          if (g.subjects) {
            g.subjects.forEach(sub => {
              const subAvg = sub.attendanceRate;
              const subClass = subAvg >= 85 ? 'val-good' : subAvg >= 80 ? 'val-warning' : 'val-danger';
              const subBar = '■'.repeat(Math.round(subAvg / 10)) + '□'.repeat(10 - Math.round(subAvg / 10));
              htmlContent += `
                <tr>
                  <td style="color: #94a3b8; font-style: italic; padding-left: 25px;">— — ${sem}</td>
                  <td style="color: #475569; padding-left: 20px;">${sub.name}</td>
                  <td class="${subClass}">${subAvg}%</td>
                  <td></td>
                  <td class="bar-cell" style="color: #64748b;">${subBar}</td>
                  <td colspan="5" style="background-color: #f8fafc; color: #94a3b8; text-align: center; font-size: 8pt; font-style: italic;">Detalle por Asignatura</td>
                </tr>
              `;
            });
          }
        });
      });
      
      htmlContent += `
            </tbody>
          </table>
        </body>
        </html>
      `;
      
      const blob = new Blob([htmlContent], { type: 'application/vnd.ms-excel;charset=utf-8' });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `Reporte_Asistencia_Estilizado_${semesterLabel(weekLabel)}.xls`;
      link.click();
      
      setExportSuccessMessage('¡Reporte Excel estilizado (.xls) descargado!');
      setTimeout(() => setExportSuccessMessage(''), 4000);
    }, 1200);
  };

  const handleExportSemester = (semesterName, format = 'pdf') => {
    const semInfo = adminData.semesterDetailedData[semesterName];
    const weekLabel = adminData.weeks?.find(w => w.id === selectedWeek)?.label || 'Semana';
    
    if (format === 'pdf') {
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <html>
          <head>
            <title>Reporte de Asistencia - ${semesterName} Semestre</title>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&display=swap');
              * {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                color-adjust: exact !important;
              }
              body { font-family: 'Archivo', 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 40px; }
              .header { border-bottom: 2px solid #0052cc; padding-bottom: 15px; margin-bottom: 25px; display: flex; justify-content: space-between; align-items: center; }
              .title-area { flex-grow: 1; }
              .title { font-size: 22px; font-weight: bold; color: #0052cc; }
              .subtitle { font-size: 13px; color: #64748b; margin-top: 5px; }
              .watermark { height: 55px; opacity: 0.95; object-fit: contain; margin-left: 20px; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; page-break-inside: avoid; }
              th { background-color: #0052cc; color: white; text-align: left; padding: 10px; font-size: 11px; text-transform: uppercase; }
              td { padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
              tr:nth-child(even) td { background-color: #f8fafc; }
              .status-badge { display: inline-block; padding: 3px 8px; font-size: 10px; font-weight: 700; border-radius: 9999px; text-transform: uppercase; }
              .status-good { background-color: #dcfce7; color: #15803d; }
              .status-bad { background-color: #fee2e2; color: #b91c1c; }
              .groups-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 25px; page-break-inside: avoid; }
              .group-chart-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; background-color: #ffffff; }
              .footer { margin-top: 40px; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 12px; text-align: center; }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="title-area">
                <div class="title">REPORTE DE ASISTENCIA - ${semesterName.toUpperCase()} SEMESTRE</div>
                <div class="subtitle">Filtro: <strong>${weekLabel}</strong> | Promedio General Semestre: <strong>${semInfo.average}%</strong> | Generado: ${new Date().toLocaleString()}</div>
              </div>
              <img src="${window.location.origin}/isc_logo.jpg" alt="Logo ISC" class="watermark" />
            </div>
            
            ${renderCSSChartHTML(semInfo.generalDaily, `TENDENCIA GENERAL CONSOLIDADA - ${semesterName.toUpperCase()} SEMESTRE`)}
            
            <table>
              <thead>
                <tr>
                  <th>Grupo</th>
                  <th>Asistencia Promedio Semanal</th>
                  <th>Estado de Meta (80%)</th>
                </tr>
              </thead>
              <tbody>
                ${semInfo.groups.map(g => {
                  const statusClass = g.average >= 80 ? 'status-good' : 'status-bad';
                  const statusText = g.average >= 80 ? 'Cumple' : 'Alerta';
                  return `
                    <tr>
                      <td><strong>${g.name}</strong></td>
                      <td>${g.average}%</td>
                      <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>

            ${renderCSSSubjectChartHTML(semInfo.subjects || [], `RENDIMIENTO CONSOLIDADO DE MATERIAS - ${semesterName.toUpperCase()} SEMESTRE`)}

            <div style="font-size: 14px; font-weight: 700; color: #0052cc; margin-top: 30px; border-left: 3px solid #0052cc; padding-left: 8px; text-transform: uppercase;">Detalle de Asistencia Diaria y Materias por Grupo</div>
            <div class="groups-grid">
              ${semInfo.groups.map(g => `
                <div class="group-chart-card">
                  <div style="font-weight: bold; font-size: 13px; color: #334155; margin-bottom: 8px; display: flex; justify-content: space-between;">
                    <span>${g.name}</span>
                    <span style="color: #0052cc;">Promedio: ${g.average}%</span>
                  </div>
                  ${renderCSSChartHTML(g.daily, `Frecuencia Diaria`)}
                  
                  <div style="margin-top: 10px; border-top: 1px solid #e2e8f0; padding-top: 8px;">
                    <div style="font-size: 10px; font-weight: bold; color: #64748b; text-transform: uppercase; margin-bottom: 5px; letter-spacing: 0.3px;">Asistencia por Materia</div>
                    <table style="width: 100%; border: none; margin: 0; page-break-inside: avoid;">
                      <tbody>
                        ${g.subjects.map(sub => {
                          const rateColor = sub.attendanceRate < 80 ? '#b91c1c' : sub.attendanceRate < 85 ? '#b45309' : '#15803d';
                          return `
                            <tr>
                              <td style="padding: 2px 0; font-size: 10px; border: none; background: transparent !important; color: #475569; text-align: left;">${sub.name}</td>
                              <td style="padding: 2px 0; font-size: 10px; border: none; background: transparent !important; text-align: right; font-weight: bold; color: ${rateColor};">${sub.attendanceRate}%</td>
                            </tr>
                          `;
                        }).join('')}
                      </tbody>
                    </table>
                  </div>
                </div>
              `).join('')}
            </div>
            
            <div class="footer">RinoAsist - Sistema de Control de Asistencias Oficial</div>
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
    } else {
      let htmlContent = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="utf-8" />
          <!--[if gte mso 9]>
          <xml>
            <x:ExcelWorkbook>
              <x:ExcelWorksheets>
                <x:ExcelWorksheet>
                  <x:Name>${semesterLabel(semesterName)}</x:Name>
                  <x:WorksheetOptions>
                    <x:DisplayGridlines/>
                  </x:WorksheetOptions>
                </x:ExcelWorksheet>
              </x:ExcelWorksheets>
            </x:ExcelWorkbook>
          </xml>
          <![endif]-->
          <style>
            table { border-collapse: collapse; }
            th { background-color: #0052cc; color: #ffffff; font-family: Arial, sans-serif; font-size: 11pt; font-weight: bold; border: 1px solid #cbd5e1; text-align: center; padding: 8px; }
            td { font-family: Arial, sans-serif; font-size: 10pt; border: 1px solid #cbd5e1; padding: 6px; text-align: left; }
            .title-row { font-size: 14pt; font-weight: bold; color: #0052cc; font-family: Arial, sans-serif; }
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
              <td colspan="9" class="title-row" style="border: none;">REPORTE DE ASISTENCIA DETALLADO - ${semesterName.toUpperCase()} SEMESTRE</td>
            </tr>
            <tr>
              <td colspan="9" class="meta-row" style="border: none;">Filtro: ${weekLabel} | Promedio General del Semestre: ${semInfo.average}% | Generado: ${new Date().toLocaleString()}</td>
            </tr>
            <tr><td colspan="9" style="border: none;"></td></tr>
            
            <thead>
              <tr>
                <th>Grupo</th>
                <th>Asistencia Promedio</th>
                <th>Estado Meta (80%)</th>
                <th>Gráfico de Barras</th>
                <th>Lunes</th>
                <th>Martes</th>
                <th>Miércoles</th>
                <th>Jueves</th>
                <th>Viernes</th>
              </tr>
            </thead>
            <tbody>
      `;
      
      semInfo.groups.forEach(g => {
        const gAvg = g.average;
        const gClass = gAvg >= 85 ? 'val-good' : gAvg >= 80 ? 'val-warning' : 'val-danger';
        const gStatus = gAvg >= 80 ? 'CUMPLE' : 'ALERTA';
        const gBar = '■'.repeat(Math.round(gAvg / 10)) + '□'.repeat(10 - Math.round(gAvg / 10));
        
        const gDailyVals = {};
        g.daily.forEach(d => {
          gDailyVals[d.day] = d.Asistencia;
        });
        
        htmlContent += `
          <tr>
            <td><strong>${g.name}</strong></td>
            <td class="${gClass}">${gAvg}%</td>
            <td>${gStatus}</td>
            <td class="bar-cell">${gBar}</td>
            <td style="text-align: right;">${gDailyVals['Lun'] || 0}%</td>
            <td style="text-align: right;">${gDailyVals['Mar'] || 0}%</td>
            <td style="text-align: right;">${gDailyVals['Mie'] || 0}%</td>
            <td style="text-align: right;">${gDailyVals['Jue'] || 0}%</td>
            <td style="text-align: right;">${gDailyVals['Vie'] || 0}%</td>
          </tr>
        `;

        if (g.subjects) {
          g.subjects.forEach(sub => {
            const subAvg = sub.attendanceRate;
            const subClass = subAvg >= 85 ? 'val-good' : subAvg >= 80 ? 'val-warning' : 'val-danger';
            const subBar = '■'.repeat(Math.round(subAvg / 10)) + '□'.repeat(10 - Math.round(subAvg / 10));
            htmlContent += `
              <tr>
                <td style="color: #64748b; padding-left: 15px; font-style: italic;">— ${sub.name}</td>
                <td class="${subClass}">${subAvg}%</td>
                <td></td>
                <td class="bar-cell" style="color: #64748b;">${subBar}</td>
                <td colspan="5" style="background-color: #f8fafc; color: #94a3b8; text-align: center; font-size: 8pt; font-style: italic;">Asignatura del Grupo</td>
              </tr>
            `;
          });
        }
      });
      
      if (semInfo.subjects) {
        htmlContent += `
              <tr><td colspan="9" style="border: none;"></td></tr>
              <tr style="background-color: #e2e8f0;">
                <td colspan="9" style="font-weight: bold; font-size: 11pt; color: #0052cc; padding: 8px; border: 1px solid #cbd5e1;">RENDIMIENTO CONSOLIDADO POR MATERIA - ${semesterName.toUpperCase()} SEMESTRE</td>
              </tr>
              <tr style="background-color: #0052cc;">
                <th colspan="3" style="color: #ffffff; font-weight: bold; border: 1px solid #cbd5e1; padding: 8px;">Materia</th>
                <th style="color: #ffffff; font-weight: bold; border: 1px solid #cbd5e1; padding: 8px;">Asistencia Promedio</th>
                <th style="color: #ffffff; font-weight: bold; border: 1px solid #cbd5e1; padding: 8px;">Estado Meta (80%)</th>
                <th colspan="4" style="color: #ffffff; font-weight: bold; border: 1px solid #cbd5e1; padding: 8px;">Gráfico de Barras</th>
              </tr>
        `;
        
        semInfo.subjects.forEach(sub => {
          const subAvg = sub.attendanceRate;
          const subClass = subAvg >= 85 ? 'val-good' : subAvg >= 80 ? 'val-warning' : 'val-danger';
          const subStatus = subAvg >= 80 ? 'CUMPLE' : 'ALERTA';
          const subBar = '■'.repeat(Math.round(subAvg / 10)) + '□'.repeat(10 - Math.round(subAvg / 10));
          
          htmlContent += `
            <tr>
              <td colspan="3"><strong>${sub.name}</strong></td>
              <td class="${subClass}">${subAvg}%</td>
              <td>${subStatus}</td>
              <td colspan="4" class="bar-cell">${subBar}</td>
            </tr>
          `;
        });
      }
      
      htmlContent += `
            </tbody>
          </table>
        </body>
        </html>
      `;
      
      const blob = new Blob([htmlContent], { type: 'application/vnd.ms-excel;charset=utf-8' });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `Reporte_Asistencia_${semesterLabel(semesterName)}_${semesterLabel(weekLabel)}.xls`;
      link.click();
    }
    
    setExportSuccessMessage(`¡Reporte de ${semesterName} Semestre exportado con éxito!`);
    setTimeout(() => setExportSuccessMessage(''), 4000);
  };

  const handleExportGroup = (semesterName, group, format = 'pdf') => {
    const weekLabel = adminData.weeks?.find(w => w.id === selectedWeek)?.label || 'Semana';
    
    if (format === 'pdf') {
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <html>
          <head>
            <title>Ficha de Asistencia - ${group.name}</title>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&display=swap');
              * {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                color-adjust: exact !important;
              }
              body { font-family: 'Archivo', 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 40px; }
              .header { border-bottom: 2px solid #0052cc; padding-bottom: 15px; margin-bottom: 25px; display: flex; justify-content: space-between; align-items: center; }
              .title-area { flex-grow: 1; }
              .title { font-size: 20px; font-weight: bold; color: #0052cc; }
              .subtitle { font-size: 13px; color: #64748b; margin-top: 5px; }
              .watermark { height: 55px; opacity: 0.95; object-fit: contain; margin-left: 20px; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; }
              th { background-color: #0052cc; color: white; text-align: left; padding: 10px; font-size: 11px; text-transform: uppercase; }
              td { padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
              tr:nth-child(even) td { background-color: #f8fafc; }
              .footer { margin-top: 40px; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 12px; text-align: center; }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="title-area">
                <div class="title">FICHA DE CONTROL DE ASISTENCIA DIARIA - ${group.name.toUpperCase()}</div>
                <div class="subtitle">Semestre: <strong>${semesterName}</strong> | Semana de consulta: <strong>${weekLabel}</strong> | Asistencia Promedio Semanal: <strong>${group.average}%</strong> | Generado: ${new Date().toLocaleString()}</div>
              </div>
              <img src="${window.location.origin}/isc_logo.jpg" alt="Logo ISC" class="watermark" />
            </div>
            
            ${renderCSSChartHTML(group.daily, `TENDENCIA DE ASISTENCIA DIARIA - ${group.name.toUpperCase()}`)}
            
            <table>
              <thead>
                <tr>
                  <th>Día</th>
                  <th>Tasa de Asistencia</th>
                  <th>Estado Meta (80%)</th>
                </tr>
              </thead>
              <tbody>
                ${group.daily.map(d => {
                  const statusText = d.Asistencia >= 80 ? 'CUMPLE' : 'ALERTA';
                  const statusStyle = d.Asistencia >= 80 ? 'color: #15803d; font-weight: bold;' : 'color: #b91c1c; font-weight: bold;';
                  return `
                    <tr>
                      <td><strong>${d.day}</strong></td>
                      <td>${d.Asistencia}%</td>
                      <td style="${statusStyle}">${statusText}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
            
            ${renderCSSSubjectChartHTML(group.subjects || [], `ASISTENCIA POR MATERIA - ${group.name.toUpperCase()}`)}
            
            <div class="footer">RinoAsist - Sistema de Control de Asistencias Oficial</div>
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
    } else {
      let htmlContent = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="utf-8" />
          <!--[if gte mso 9]>
          <xml>
            <x:ExcelWorkbook>
              <x:ExcelWorksheets>
                <x:ExcelWorksheet>
                  <x:Name>${semesterLabel(group.name)}</x:Name>
                  <x:WorksheetOptions>
                    <x:DisplayGridlines/>
                  </x:WorksheetOptions>
                </x:ExcelWorksheet>
              </x:ExcelWorksheets>
            </x:ExcelWorkbook>
          </xml>
          <![endif]-->
          <style>
            table { border-collapse: collapse; }
            th { background-color: #0052cc; color: #ffffff; font-family: Arial, sans-serif; font-size: 11pt; font-weight: bold; border: 1px solid #cbd5e1; text-align: center; padding: 8px; }
            td { font-family: Arial, sans-serif; font-size: 10pt; border: 1px solid #cbd5e1; padding: 6px; text-align: left; }
            .title-row { font-size: 14pt; font-weight: bold; color: #0052cc; font-family: Arial, sans-serif; }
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
              <td colspan="4" class="title-row" style="border: none;">FICHA DE ASISTENCIA DIARIA - ${group.name.toUpperCase()}</td>
            </tr>
            <tr>
              <td colspan="4" class="meta-row" style="border: none;">Semestre: ${semesterName} | Filtro: ${weekLabel} | Asistencia Promedio: ${group.average}% | Generado: ${new Date().toLocaleString()}</td>
            </tr>
            <tr><td colspan="4" style="border: none;"></td></tr>
            
            <thead>
              <tr>
                <th>Día</th>
                <th>Asistencia</th>
                <th>Estado Meta (80%)</th>
                <th>Gráfico de Barras</th>
              </tr>
            </thead>
            <tbody>
      `;
      
      group.daily.forEach(d => {
        const val = d.Asistencia;
        const dClass = val >= 85 ? 'val-good' : val >= 80 ? 'val-warning' : 'val-danger';
        const dStatus = val >= 80 ? 'CUMPLE' : 'ALERTA';
        const dBar = '■'.repeat(Math.round(val / 10)) + '□'.repeat(10 - Math.round(val / 10));
        
        htmlContent += `
          <tr>
            <td><strong>${d.day}</strong></td>
            <td class="${dClass}">${val}%</td>
            <td>${dStatus}</td>
            <td class="bar-cell">${dBar}</td>
          </tr>
        `;
      });
      
      if (group.subjects) {
        htmlContent += `
              <tr><td colspan="4" style="border: none;"></td></tr>
              <tr style="background-color: #e2e8f0;">
                <td colspan="4" style="font-weight: bold; font-size: 11pt; color: #0052cc; padding: 8px; border: 1px solid #cbd5e1;">RENDIMIENTO POR ASIGNATURA - ${group.name.toUpperCase()}</td>
              </tr>
              <tr style="background-color: #0052cc;">
                <th colspan="2" style="color: #ffffff; font-weight: bold; border: 1px solid #cbd5e1; padding: 8px;">Asignatura</th>
                <th style="color: #ffffff; font-weight: bold; border: 1px solid #cbd5e1; padding: 8px;">Asistencia</th>
                <th style="color: #ffffff; font-weight: bold; border: 1px solid #cbd5e1; padding: 8px;">Gráfico de Barras</th>
              </tr>
        `;
        
        group.subjects.forEach(sub => {
          const val = sub.attendanceRate;
          const dClass = val >= 85 ? 'val-good' : val >= 80 ? 'val-warning' : 'val-danger';
          const dBar = '■'.repeat(Math.round(val / 10)) + '□'.repeat(10 - Math.round(val / 10));
          
          htmlContent += `
            <tr>
              <td colspan="2"><strong>${sub.name}</strong></td>
              <td class="${dClass}">${val}%</td>
              <td class="bar-cell">${dBar}</td>
            </tr>
          `;
        });
      }
      
      htmlContent += `
            </tbody>
          </table>
        </body>
        </html>
      `;
      
      const blob = new Blob([htmlContent], { type: 'application/vnd.ms-excel;charset=utf-8' });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `Ficha_Asistencia_${semesterLabel(group.name)}_${semesterLabel(weekLabel)}.xls`;
      link.click();
    }
    
    setExportSuccessMessage(`¡Reporte del ${group.name} exportado con éxito!`);
    setTimeout(() => setExportSuccessMessage(''), 4000);
  };

  return (
    isIntersemestral ? (
      <div className="space-y-6 text-left">
        {/* KPIs Intersemestral */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-bg-card border border-bdr-base p-5 rounded-2xl shadow-sm theme-transition">
            <span className="text-xs font-bold text-txt-subtle uppercase tracking-wider block mb-2">Materias Ofertadas</span>
            <div className="text-3xl font-extrabold text-txt-base">{interClasses.length}</div>
            <div className="text-[10px] text-txt-muted font-semibold mt-1">Materias de recursamiento en este ciclo</div>
          </div>
          <div className="bg-bg-card border border-bdr-base p-5 rounded-2xl shadow-sm theme-transition">
            <span className="text-xs font-bold text-txt-subtle uppercase tracking-wider block mb-2">Total Alumnos Inscritos</span>
            <div className="text-3xl font-extrabold text-txt-base">
              {interClasses.reduce((acc, c) => acc + c.alumnos_inscritos, 0)}
            </div>
            <div className="text-[10px] text-txt-muted font-semibold mt-1">Alumnos recursando materias actualmente</div>
          </div>
          <div className="bg-bg-card border border-bdr-base p-5 rounded-2xl shadow-sm theme-transition">
            <span className="text-xs font-bold text-txt-subtle uppercase tracking-wider block mb-2">Ocupación Promedio</span>
            <div className="text-3xl font-extrabold text-txt-base">
              {(() => {
                const totalCupos = interClasses.reduce((acc, c) => acc + c.grupo_cupo, 0);
                const totalInscritos = interClasses.reduce((acc, c) => acc + c.alumnos_inscritos, 0);
                return totalCupos > 0 ? `${Math.round((totalInscritos / totalCupos) * 100)}%` : '0%';
              })()}
            </div>
            <div className="text-[10px] text-txt-muted font-semibold mt-1">Eficiencia de cupos ocupados</div>
          </div>
        </div>

        {/* Workspace grid layout */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          
          {/* Left Column: Clases Ofertadas */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex justify-between items-center px-1">
              <h4 className="font-extrabold text-base">Materias Ofertadas</h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTempGroupClave('');
                    setTempGroupTurno('Matutino');
                    setTempGroupCupo(30);
                    setTempGroupSemestre(1);
                    setTempGroupError('');
                    setShowCreateTempGroupModal(true);
                  }}
                  className="text-emerald-500 hover:text-emerald-600 text-[10px] font-bold uppercase bg-emerald-500/10 border border-emerald-500/15 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors flex items-center gap-1 shrink-0"
                  title="Crear un grupo temporal para recursamiento"
                >
                  <span>+ Grupo Temporal</span>
                </button>
                {!isPastCycle && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        setAdminSelectedTeacherId('');
                        setAdminTeacherDetail(null);
                        setSelectedDocenteIdForGroup('');
                        await handleAssignClassClick();
                      }}
                      className="text-brand-primary hover:text-brand-hover text-[10px] font-bold uppercase bg-brand-primary/10 border border-brand-primary/15 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors"
                      title="Asignar una nueva materia y grupo a un docente"
                    >
                      Asignar Clase
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsImportModalOpen(true)}
                      className="text-brand-primary hover:text-brand-hover text-[10px] font-bold uppercase bg-brand-primary/10 border border-brand-primary/15 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors"
                      title="Cargar horarios"
                    >
                      Cargar Excel
                    </button>
                    {interClasses.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAllInterClasses}
                        className="text-rose-500 hover:text-rose-600 text-[10px] font-bold uppercase bg-rose-500/10 border border-rose-500/15 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors"
                        title="Eliminar todos los horarios cargados"
                      >
                        Vaciar Todo
                      </button>
                    )}
                  </>
                )}
                <span className="text-[10px] font-bold text-txt-muted uppercase bg-bg-surface px-2 py-1 rounded-md border border-bdr-base">
                  {interClasses.length} clases
                </span>
              </div>
            </div>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {interClasses.length === 0 ? (
                <div className="bg-bg-card border border-bdr-base rounded-2xl p-8 text-center text-txt-muted font-semibold flex flex-col items-center justify-center gap-3">
                  <span>No hay materias registradas para este periodo intersemestral.</span>
                  <button
                    type="button"
                    onClick={() => setIsImportModalOpen(true)}
                    className="bg-brand-primary hover:bg-brand-hover text-white text-xs font-bold py-2 px-4 rounded-xl cursor-pointer shadow-sm transition-all"
                  >
                    Cargar Horarios desde Excel
                  </button>
                </div>
              ) : (
                interClasses.map((item) => {
                  const isSelected = selectedInterClassId === item.id;
                  const isEditing = editingCupoId === item.id;
                  const percent = (item.grupo_cupo && item.grupo_cupo > 0) ? Math.round((item.alumnos_inscritos / item.grupo_cupo) * 100) : 0;
                  let progressColor = "bg-emerald-500";
                  if (percent >= 90) progressColor = "bg-rose-500";
                  else if (percent >= 75) progressColor = "bg-amber-500";

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (!isEditing) {
                          setSelectedInterClassId(item.id);
                        }
                      }}
                      className={`p-4 rounded-2xl border transition-all duration-200 text-left relative overflow-hidden group cursor-pointer ${
                        isSelected 
                          ? 'bg-brand-primary/5 border-brand-primary shadow-sm' 
                          : 'bg-bg-card border-bdr-base hover:border-brand-primary/45 shadow-sm'
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2 mb-1.5">
                        <div className="space-y-0.5">
                          <h5 className="font-extrabold text-sm text-txt-base line-clamp-1 group-hover:text-brand-primary transition-colors">
                            {isIntersemestral ? 'Intersemestral' : item.materia_nombre}
                          </h5>
                          <p className="text-[10px] font-bold text-txt-muted uppercase">
                            {isIntersemestral ? 'Recursamiento' : `Materia: ${item.materia_clave} | Grupo: ${item.grupo_clave}`}
                          </p>
                        </div>
                        {editingHorarioId === item.id ? (
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="text"
                              value={editingHorarioValue}
                              onChange={(e) => setEditingHorarioValue(e.target.value)}
                              className="w-24 bg-bg-surface border border-brand-primary text-txt-base rounded-md px-1.5 py-0.5 outline-none text-[10px] font-semibold"
                              placeholder="Lu 08:00-10:00"
                              autoFocus
                            />
                            <button 
                              onClick={() => handleSaveHorario(item.id)}
                              className="bg-brand-primary hover:bg-brand-hover text-white px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer"
                            >
                              ✓
                            </button>
                            <button 
                              onClick={() => setEditingHorarioId(null)}
                              className="bg-bg-surface border border-bdr-base text-txt-muted px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-brand-primary/10 text-brand-primary border border-brand-primary/15 whitespace-nowrap">
                              {item.horario}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingHorarioId(item.id);
                                setEditingHorarioValue(item.horario || '');
                              }}
                              className="text-txt-muted hover:text-brand-primary transition-colors cursor-pointer text-xs"
                              title="Editar horario"
                            >
                              ✏️
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="text-xs text-txt-subtle font-medium truncate mb-3">
                        👤 Docente: {item.docente_nombre}
                      </p>

                      {/* Capacity block */}
                      <div className="pt-2 border-t border-bdr-base/50 space-y-1.5">
                        <div className="flex justify-between items-center text-[10px] font-bold">
                          <span className="text-txt-muted uppercase tracking-wider">Cupo y Alumnos</span>
                          {isEditing ? (
                            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="number"
                                value={editingCupoValue}
                                onChange={(e) => setEditingCupoValue(parseInt(e.target.value))}
                                className="w-12 bg-bg-surface border border-brand-primary text-txt-base rounded-md px-1 py-0.5 outline-none text-center text-xs"
                                min="1"
                              />
                              <button 
                                onClick={() => handleSaveCupo(item.id)}
                                className="bg-brand-primary hover:bg-brand-hover text-white px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer"
                              >
                                ✓
                              </button>
                              <button 
                                onClick={() => setEditingCupoId(null)}
                                className="bg-bg-surface border border-bdr-base text-txt-muted px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <span className="text-txt-subtle">
                                Inscritos: <strong className="text-txt-base">{item.alumnos_inscritos} / {item.grupo_cupo}</strong>
                              </span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingCupoId(item.id);
                                  setEditingCupoValue(item.grupo_cupo);
                                }}
                                className="text-txt-muted hover:text-brand-primary p-0.5 cursor-pointer rounded transition-colors hover:bg-bg-surface"
                                title="Editar cupo límite"
                              >
                                ✏️
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteInterClass(item.id, item.materia_nombre);
                                }}
                                className="text-txt-subtle hover:text-rose-500 p-0.5 cursor-pointer rounded transition-colors hover:bg-rose-500/10 text-xs shrink-0 flex items-center justify-center"
                                title="Eliminar materia de intersemestral"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="w-full bg-bg-surface h-1.5 rounded-full overflow-hidden">
                          <div 
                            className={`h-full ${progressColor} transition-all duration-300`} 
                            style={{ width: `${Math.min(percent, 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Students Enrollment */}
          <div className="lg:col-span-3 space-y-4">
            {selectedInterClassId ? (
              (() => {
                const currentClass = interClasses.find(c => c.id === selectedInterClassId);
                if (!currentClass) return null;

                const isFull = currentClass.alumnos_inscritos >= currentClass.grupo_cupo;

                return (
                  <>
                    <div className="flex justify-between items-center px-1">
                      <h4 className="font-extrabold text-base">Alumnos Inscritos</h4>
                      <span className="text-[10px] font-bold text-txt-muted uppercase bg-bg-surface px-2 py-1 rounded-md border border-bdr-base">
                        {isIntersemestral ? 'Intersemestral' : `${currentClass.materia_nombre} (${currentClass.grupo_clave})`}
                      </span>
                    </div>

                    <div className="bg-bg-card border border-bdr-base rounded-2xl p-6 shadow-sm space-y-5 text-left theme-transition">
                      
                      {/* Quick Enrollment search */}
                      <div className="space-y-1.5 relative">
                        <label className="text-[10px] font-bold text-txt-muted uppercase tracking-widest block">
                          Inscribir Nuevo Alumno
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder={isFull ? "La clase está llena. Aumenta el cupo para inscribir." : "Buscar alumno por nombre, matrícula o correo..."}
                            value={studentSearchQuery}
                            onChange={(e) => setStudentSearchQuery(e.target.value)}
                            disabled={isFull}
                            className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary disabled:opacity-50 text-txt-base rounded-xl px-4 py-2.5 outline-none text-sm theme-transition"
                          />
                        </div>

                        {/* Autocomplete Results */}
                        {studentSearchResults.length > 0 && (
                          <div className="absolute left-0 right-0 mt-1 bg-bg-card border border-bdr-base rounded-xl shadow-xl z-30 py-1.5 max-h-48 overflow-y-auto theme-transition">
                            {studentSearchResults.map((alumno) => (
                              <button
                                key={alumno.id}
                                type="button"
                                onClick={() => handleEnrollStudent(alumno)}
                                className="w-full text-left px-4 py-2 text-xs hover:bg-bg-surface flex justify-between items-center transition-colors cursor-pointer"
                              >
                                <div className="space-y-0.5">
                                  <p className="font-bold text-txt-base">{alumno.name}</p>
                                  <p className="text-[10px] text-txt-muted">Matrícula: {alumno.matricula} | Correo: {alumno.email}</p>
                                </div>
                                <span className="text-[10px] text-brand-primary font-bold hover:underline">
                                  Inscribir
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Enrolled Students list */}
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-txt-muted uppercase tracking-widest block">
                          Lista de Clase ({interStudents.length} alumnos)
                        </label>

                        {interStudents.length === 0 ? (
                          <div className="border border-dashed border-bdr-base rounded-2xl p-8 text-center text-txt-muted font-medium text-xs">
                            No hay alumnos inscritos en este recursamiento todavía.
                          </div>
                        ) : (
                          <div className="border border-bdr-base rounded-2xl overflow-hidden bg-bg-surface/10">
                            <div className="overflow-x-auto">
                              <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                  <tr className="border-b border-bdr-base bg-bg-surface/30">
                                    <th className="p-3 font-bold text-txt-muted uppercase tracking-wider text-[10px]">Matrícula</th>
                                    <th className="p-3 font-bold text-txt-muted uppercase tracking-wider text-[10px]">Nombre</th>
                                    <th className="p-3 font-bold text-txt-muted uppercase tracking-wider text-[10px]">Correo</th>
                                    <th className="p-3 font-bold text-txt-muted uppercase tracking-wider text-[10px] text-center">Acciones</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-bdr-base/40">
                                  {interStudents.map((student) => (
                                    <tr key={student.id} className="hover:bg-bg-surface/20 transition-colors">
                                      <td className="p-3 font-semibold text-txt-base"><code>{student.matricula}</code></td>
                                      <td className="p-3 font-bold text-txt-base">{student.nombre}</td>
                                      <td className="p-3 font-medium text-txt-subtle">{student.correo}</td>
                                      <td className="p-3 text-center">
                                        <button
                                          type="button"
                                          onClick={() => handleDeregisterStudent(student.id)}
                                          className="text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 p-1.5 rounded-lg cursor-pointer transition-colors"
                                          title="Desvincular alumno"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>

                    </div>
                  </>
                );
              })()
            ) : (
              <div className="bg-bg-card border border-bdr-base rounded-2xl p-12 text-center text-txt-muted font-semibold flex flex-col items-center justify-center gap-3">
                <Layers className="w-10 h-10 text-txt-subtle" />
                <span>Selecciona una materia ofertada de la izquierda para ver su lista de estudiantes e inscribir alumnos.</span>
              </div>
            )}
          </div>

        </div>
      </div>
    ) : (
      <>
        {/* KPIs: una banda continua (no cuatro tarjetas iguales con ícono) */}
      <section aria-label="Indicadores del ciclo" className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-bdr-base border border-bdr-base rounded-2xl overflow-hidden">
        <div className="bg-bg-card px-6 py-5">
          <p className="text-sm font-semibold text-txt-muted">Asistencia promedio</p>
          <p className="mt-2 text-4xl font-bold tracking-[-0.02em] tabular-nums text-txt-base">{adminData.kpis.avgAttendance}</p>
          <p className="mt-1 text-xs text-txt-muted">Semana seleccionada</p>
        </div>
        <div className="bg-bg-card px-6 py-5">
          <p className="text-sm font-semibold text-txt-muted">Alumnos bajo el 80 %</p>
          <p className={`mt-2 text-4xl font-bold tracking-[-0.02em] tabular-nums ${Number(adminData.kpis.atRisk) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-txt-base'}`}>{adminData.kpis.atRisk}</p>
          <p className="mt-1 text-xs text-txt-muted">{Number(adminData.kpis.atRisk) > 0 ? 'Requieren seguimiento' : 'Sin casos en riesgo'}</p>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('grupos')}
          className="bg-bg-card hover:bg-bg-surface px-6 py-5 text-left cursor-pointer group"
        >
          <p className="text-sm font-semibold text-txt-muted">Grupos activos</p>
          <p className="mt-2 text-4xl font-bold tracking-[-0.02em] tabular-nums text-txt-base">{adminData.kpis.activeGroups}</p>
          <p className="mt-1 text-xs font-semibold text-brand-primary inline-flex items-center gap-1">
            Gestionar grupos <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </p>
        </button>
        <div className="bg-bg-card px-6 py-5">
          <p className="text-sm font-semibold text-txt-muted">Alumnos inscritos</p>
          <p className="mt-2 text-4xl font-bold tracking-[-0.02em] tabular-nums text-txt-base">{adminData.kpis.totalStudents}</p>
          <p className="mt-1 text-xs text-txt-muted">En el ciclo actual</p>
        </div>
      </section>

      {/* Filters & Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm theme-transition">
        <div>
          <h3 className="text-lg font-bold">Monitoreo Detallado por Semestre (ISC)</h3>
          <p className="text-txt-muted text-xs mt-0.5">Reporte consolidado de pases de lista por materias de cada grupo y semestre.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3.5 w-full sm:w-auto">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <label className="text-xs font-bold text-txt-muted whitespace-nowrap">Turno:</label>
            <div className="flex bg-bg-surface border border-bdr-base rounded-xl p-1 theme-transition">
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

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <label className="text-xs font-bold text-txt-muted whitespace-nowrap">Semana:</label>
            <select 
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(e.target.value)}
              className="bg-bg-surface border border-bdr-base focus:border-brand-primary text-txt-base rounded-xl px-3 py-1.5 outline-none text-xs font-semibold cursor-pointer theme-transition w-full sm:w-44"
            >
              {adminData.weeks?.map((w) => (
                <option key={w.id} value={w.id}>{w.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Semester Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Object.keys(adminData.semesterDetailedData || {}).map((semesterName) => {
          const semInfo = adminData.semesterDetailedData[semesterName];
          const isExpanded = !!expandedSemesters[semesterName];
          
          return (
            <div 
              key={semesterName} 
              className={`bg-bg-card border border-bdr-base p-6 rounded-2xl shadow-sm flex flex-col justify-between space-y-5 theme-transition ${
                isExpanded ? 'lg:col-span-2' : ''
              }`}
            >
              <div className="flex justify-between items-center flex-wrap gap-3">
                <div>
                  <h4 className="font-extrabold text-base text-txt-base">{semesterName} Semestre</h4>
                  <span className="text-[10px] text-txt-subtle font-bold uppercase tracking-wider block mt-0.5">
                    ISC - Promedio General: <span className="text-brand-primary">{semInfo.average}%</span>
                  </span>
                </div>
                
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center border border-bdr-base rounded-xl bg-bg-surface overflow-hidden shrink-0 theme-transition">
                    <button
                      onClick={() => handleExportSemester(semesterName, 'pdf')}
                      className="p-1.5 px-2 hover:bg-brand-primary/10 text-[9px] font-bold text-brand-primary border-r border-bdr-base cursor-pointer hover:scale-[1.03] active:scale-[0.98] transition-all"
                    >
                      PDF
                    </button>
                    <button
                      onClick={() => handleExportSemester(semesterName, 'excel')}
                      className="p-1.5 px-2 hover:bg-emerald-600/10 text-[9px] font-bold text-emerald-650 dark:text-emerald-500 cursor-pointer hover:scale-[1.03] active:scale-[0.98] transition-all"
                    >
                      EXCEL
                    </button>
                  </div>
                  
                  <button
                    onClick={() => toggleSemesterExpand(semesterName)}
                    className="p-1.5 px-3 border border-bdr-base bg-bg-surface hover:border-brand-primary/45 hover:text-brand-primary rounded-xl text-txt-muted flex items-center gap-1.5 text-xs font-semibold cursor-pointer active:scale-95 transition-all select-none"
                  >
                    <span>{isExpanded ? 'Ocultar' : 'Ver Grupos'}</span>
                    <ChevronDown className={`w-4 h-4 text-txt-subtle transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                <div className="md:col-span-2 h-48 w-full text-[10px]">
                  <span className="text-[10px] font-bold text-txt-subtle uppercase tracking-wider block mb-1">
                    Historial Diario del Semestre
                  </span>
                  <ResponsiveContainer width="100%" height="100%" debounce={150}>
                    <AreaChart data={semInfo.generalDaily} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <defs>
                        <linearGradient id={`colorSemester-${semesterName.replace(' ', '')}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={primaryChartColor} stopOpacity={0.3}/>
                          <stop offset="95%" stopColor={primaryChartColor} stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="2 2" stroke={gridColor} />
                      <XAxis dataKey="day" stroke={fontColor} tickLine={false} />
                      <YAxis domain={[0, 100]} stroke={fontColor} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Area type="monotone" dataKey="Asistencia" stroke={primaryChartColor} strokeWidth={2} fillOpacity={1} fill={`url(#colorSemester-${semesterName.replace(' ', '')})`} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-3 bg-bg-surface/50 border border-bdr-base/40 p-4 rounded-xl theme-transition">
                  <span className="text-[10px] font-bold text-txt-subtle uppercase tracking-wider block">
                    Promedios de Grupo
                  </span>
                  <div className="space-y-2">
                    {semInfo.groups.map((g) => (
                      <div key={g.name} className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-txt-muted">{g.name}</span>
                        <span className={`font-bold ${g.average < 80 ? 'text-rose-500' : 'text-emerald-500'}`}>
                          {g.average}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Collapsible breakdown */}
              <div className={`transition-all duration-500 ease-in-out overflow-hidden ${
                isExpanded 
                  ? 'max-h-[1400px] opacity-100 mt-4 pt-4 border-t border-bdr-base/60' 
                  : 'max-h-0 opacity-0 pointer-events-none'
              }`}>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-2">
                      <h5 className="font-bold text-sm text-txt-base">Gráficas de Asistencia por Grupo</h5>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {semInfo.groups.map((group) => (
                        <div key={group.name} className="bg-bg-surface border border-bdr-base/50 p-4 rounded-xl flex flex-col justify-between space-y-3 theme-transition text-left">
                          <div className="flex justify-between items-start">
                            <div className="flex flex-col">
                              <span className="font-extrabold text-xs text-txt-base">{group.name}</span>
                              <div className="flex items-center gap-1.5 mt-1">
                                <button 
                                  onClick={() => handleExportGroup(semesterName, group, 'pdf')}
                                  className="text-[9px] font-semibold text-brand-primary hover:underline cursor-pointer"
                                >
                                  PDF
                                </button>
                                <span className="text-[9px] text-txt-subtle">•</span>
                                <button 
                                  onClick={() => handleExportGroup(semesterName, group, 'excel')}
                                  className="text-[9px] font-semibold text-emerald-650 dark:text-emerald-500 hover:underline cursor-pointer"
                                >
                                  Excel
                                </button>
                              </div>
                            </div>
                            <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${
                              group.average < 80 
                                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-455 border-rose-500/20' 
                                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-450 border-emerald-500/20'
                            }`}>
                              {group.average}%
                            </span>
                          </div>

                          <div className="h-28 w-full text-[9px]">
                            <ResponsiveContainer width="100%" height="100%" debounce={150}>
                              <BarChart data={group.daily} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="1 1" stroke={gridColor} />
                                <XAxis dataKey="day" stroke={fontColor} tickLine={false} />
                                <YAxis domain={[0, 100]} stroke={fontColor} tickLine={false} />
                                <Tooltip content={<CustomTooltip />} />
                                <Bar dataKey="Asistencia" radius={[3, 3, 0, 0]}>
                                  {group.daily.map((entry, index) => {
                                    const val = entry.Asistencia;
                                    const color = val >= 85 ? '#10b981' : val >= 80 ? '#f59e0b' : '#ef4444';
                                    return <Cell key={`bcell-${index}`} fill={color} />;
                                  })}
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Subject Breakdown */}
                  <div className="bg-bg-card border border-bdr-base p-5 rounded-2xl flex flex-col justify-between space-y-4 shadow-sm theme-transition">
                    <div>
                      <h5 className="font-extrabold text-sm text-txt-base">Rendimiento por Materia</h5>
                      <p className="text-[10px] text-txt-muted mt-0.5">Consolidado general del semestre ordenado de mayor a menor asistencia.</p>
                    </div>

                    <div className="h-44 w-full text-[9px]">
                      <ResponsiveContainer width="100%" height="100%" debounce={150}>
                        <BarChart 
                          data={[...(semInfo.subjects || [])].sort((a, b) => b.attendanceRate - a.attendanceRate)} 
                          layout="vertical"
                          margin={{ top: 5, right: 10, left: -20, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="1 1" stroke={gridColor} />
                          <XAxis type="number" domain={[0, 100]} stroke={fontColor} tickLine={false} />
                          <YAxis type="category" dataKey="name" stroke={fontColor} width={40} tickFormatter={(name) => name.substring(0, 5) + '...'} tickLine={false} />
                          <Tooltip content={<CustomTooltip />} />
                          <Bar dataKey="attendanceRate" fill={primaryChartColor} radius={[0, 3, 3, 0]} barSize={10}>
                            {(semInfo.subjects || []).map((entry, index) => {
                              const rate = entry.attendanceRate;
                              const color = rate < 80 ? '#f43f5e' : rate < 85 ? '#f59e0b' : '#10b981';
                              return <Cell key={`mcell-${index}`} fill={color} />;
                            })}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="space-y-2 flex-grow max-h-60 overflow-y-auto pr-1">
                      {[...(semInfo.subjects || [])]
                        .sort((a, b) => b.attendanceRate - a.attendanceRate)
                        .map((sub, sIdx) => (
                          <div key={sIdx} className="flex justify-between items-center text-xs border-b border-bdr-base/40 pb-1.5">
                            <span className="font-medium text-txt-muted truncate max-w-[180px]" title={sub.name}>{sub.name}</span>
                            <span className={`font-bold px-1.5 py-0.2 rounded text-[10px] ${
                              sub.attendanceRate < 80 
                                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-455' 
                                : sub.attendanceRate < 85 
                                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-450' 
                                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-450'
                            }`}>
                              {sub.attendanceRate}%
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Consolidated Section */}
      <div className="grid lg:grid-cols-3 gap-6 mt-8">
        <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl lg:col-span-2 space-y-4 shadow-sm theme-transition text-left">
          <div>
            <h3 className="text-lg font-bold">Histórico de Asistencia Diaria</h3>
            <p className="text-txt-muted text-xs mt-0.5">Reporte del comportamiento de asistencia durante la última semana escolar.</p>
          </div>
          <div className="h-72 w-full text-xs">
            <ResponsiveContainer width="100%" height="100%" debounce={150}>
              <AreaChart data={adminData.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorAsistencia" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={primaryChartColor} stopOpacity={0.4}/>
                    <stop offset="95%" stopColor={primaryChartColor} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="name" stroke={fontColor} />
                <YAxis stroke={fontColor} />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Area type="monotone" dataKey="Asistencia" stroke={primaryChartColor} strokeWidth={2} fillOpacity={1} fill="url(#colorAsistencia)" />
                <Area type="monotone" dataKey="Faltas" stroke="#f43f5e" strokeWidth={1} fill="none" strokeDasharray="4 4" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-bg-card border border-bdr-base p-6 rounded-2xl flex flex-col justify-between shadow-sm theme-transition text-left">
          <div>
            <h3 className="text-lg font-bold mb-1">Porcentaje por Grupo</h3>
            <p className="text-txt-muted text-xs mb-6">Comparativa de los grupos en el semestre en curso.</p>
          </div>
          <div className="space-y-4 flex-grow">
            {adminData.attendanceByGroup.map((item, index) => (
              <div key={index} className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-txt-muted">{item.grupo}</span>
                  <span className="font-bold text-brand-primary">{item.rate}%</span>
                </div>
                <div className="w-full bg-bg-surface border border-bdr-base/50 rounded-full h-2 theme-transition">
                  <div 
                    className="bg-gradient-to-r from-brand-primary to-blue-500 h-2 rounded-full" 
                    style={{ width: `${item.rate}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
          
          <div className="border-t border-bdr-base/60 mt-5 pt-5 space-y-3.5">
            <div>
              <h4 className="text-xs font-bold text-txt-base uppercase tracking-wider">Reportes Administrativos</h4>
              <p className="text-txt-subtle text-[10px] mt-0.5 leading-normal">Exporta el resumen escolar consolidado de la semana elegida en formato oficial.</p>
            </div>
            
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={handleExportPDF}
                disabled={exportingPDF || exportingExcel}
                className="py-2 px-2.5 border border-brand-primary hover:bg-brand-primary/5 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:scale-100 rounded-xl text-[11px] font-bold cursor-pointer transition-all flex items-center justify-center gap-1.5 text-brand-primary theme-transition"
              >
                {exportingPDF ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                <span>{exportingPDF ? 'Generando...' : 'Ficha PDF'}</span>
              </button>
              <button
                onClick={handleExportExcel}
                disabled={exportingPDF || exportingExcel}
                className="py-2 px-2.5 border border-emerald-600 hover:bg-emerald-600/5 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:scale-100 rounded-xl text-[11px] font-bold cursor-pointer transition-all flex items-center justify-center gap-1.5 text-emerald-650 dark:text-emerald-500 theme-transition"
              >
                {exportingExcel ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{exportingExcel ? 'Generando...' : 'Hoja Excel'}</span>
              </button>
            </div>

            {exportSuccessMessage && (
              <div className="bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-450 p-2.5 rounded-xl text-[10px] font-bold text-center animate-fadeIn theme-transition">
                {exportSuccessMessage}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
  );
}
