// HTML de gráficas para los reportes imprimibles (PDF) del panel de administración.

export const renderCSSChartHTML = (dailyData, chartTitle) => {
  if (!dailyData || dailyData.length === 0) return '';
  return `
    <div style="margin: 15px 0 25px 0; padding: 15px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #f8fafc; page-break-inside: avoid; font-family: 'Archivo', 'Segoe UI', Arial, sans-serif; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;">
      <div style="font-size: 13px; font-weight: 700; color: #0052cc; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.5px;">${chartTitle}</div>
      <div style="display: flex; align-items: flex-end; justify-content: space-between; height: 120px; border-left: 2px solid #cbd5e1; border-bottom: 2px solid #cbd5e1; padding-left: 10px; padding-bottom: 8px; margin-bottom: 8px;">
        ${dailyData.map(d => {
          const val = d.Asistencia;
          const dayLabel = d.day;
          const barColor = val >= 85 ? 'linear-gradient(to top, #16a34a, #4ade80)' : val >= 80 ? 'linear-gradient(to top, #d97706, #fbbf24)' : 'linear-gradient(to top, #dc2626, #fca5a5)';
          return `
            <div style="display: flex; flex-direction: column; align-items: center; flex: 1; height: 100%;">
              <div style="display: flex; align-items: flex-end; justify-content: center; height: 100%; width: 100%;">
                <div style="width: 32px; height: ${val}%; background: ${barColor} !important; background-image: ${barColor} !important; border-radius: 3px 3px 0 0; display: flex; align-items: flex-start; justify-content: center; position: relative; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;">
                  <span style="font-size: 9px; font-weight: 700; color: #ffffff; margin-top: 3px; font-family: sans-serif;">${val}%</span>
                </div>
              </div>
              <div style="font-size: 11px; color: #475569; font-weight: 600; margin-top: 6px;">${dayLabel}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
};

export const renderCSSSubjectChartHTML = (subjects, chartTitle = "Desglose de Asistencia por Materia") => {
  if (!subjects || subjects.length === 0) return '';
  return `
    <div style="margin: 15px 0 25px 0; padding: 15px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #f8fafc; page-break-inside: avoid; font-family: 'Archivo', 'Segoe UI', Arial, sans-serif; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;">
      <div style="font-size: 13px; font-weight: 700; color: #0052cc; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.5px;">${chartTitle}</div>
      <div style="display: flex; flex-direction: column; gap: 8px;">
        ${subjects.map(sub => {
          const val = sub.attendanceRate;
          const barColor = val >= 85 ? '#16a34a' : val >= 80 ? '#d97706' : '#dc2626';
          return `
            <div style="display: flex; align-items: center; justify-content: space-between; font-size: 11px;">
              <span style="font-weight: 600; color: #475569; width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${sub.name}</span>
              <div style="flex-grow: 1; height: 10px; background-color: #e2e8f0; border-radius: 5px; margin: 0 15px; overflow: hidden; position: relative;">
                <div style="width: ${val}%; height: 100%; background-color: ${barColor} !important; border-radius: 5px; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;"></div>
              </div>
              <span style="font-weight: bold; color: #0052cc; width: 45px; text-align: right;">${val}%</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
};
