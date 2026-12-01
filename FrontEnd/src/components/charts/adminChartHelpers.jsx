// Tooltip de las gráficas del panel de administración (recharts).
export function CustomTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    return (
      <div className="bg-bg-card/85 backdrop-blur-md border border-bdr-base p-3.5 rounded-2xl shadow-xl text-left theme-transition select-none">
        <p className="text-[9px] font-extrabold text-txt-subtle uppercase tracking-wider">{label}</p>
        <div className="space-y-1.5 mt-1.5">
          {payload.map((item, idx) => {
            const name = item.name === 'asistencias' || item.name === 'Asistencia' || item.name === 'asistencia_promedio' || item.name === 'attendanceRate' ? 'Asistencia' : item.name;
            const isRate = typeof item.value === 'number';
            const valueDisplay = isRate ? `${Math.round(item.value)}%` : item.value;
            
            let valColor = 'text-txt-base';
            if (name.toLowerCase().includes('asist') && isRate) {
              valColor = item.value < 80 ? 'text-rose-500 font-bold' : item.value < 85 ? 'text-amber-500 font-bold' : 'text-emerald-500 font-bold';
            } else if (name.toLowerCase().includes('falta')) {
              valColor = 'text-rose-500 font-bold';
            }
            
            return (
              <div key={idx} className="flex items-center justify-between gap-4 text-xs">
                <span className="text-txt-muted font-medium flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color || item.stroke }}></span>
                  {name}:
                </span>
                <span className={`font-semibold ${valColor}`}>{valueDisplay}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
  return null;
}
