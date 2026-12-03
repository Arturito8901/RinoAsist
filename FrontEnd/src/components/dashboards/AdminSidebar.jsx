import {
  LayoutDashboard, Users, UserCheck, Layers, CalendarRange, ShieldAlert, FileText,
  LogOut, PanelLeftClose, PanelLeftOpen, X,
} from 'lucide-react';

/**
 * Menú lateral del administrador.
 * Riel azul institucional (mismo color que el panel del login), secciones por
 * tarea y el número de alumnos en riesgo junto a "Deserción".
 */
const buildSections = ({ isIntersemestral, atRiskCount }) => [
  {
    title: 'General',
    items: [
      { id: 'resumen', label: isIntersemestral ? 'Control intersemestral' : 'Resumen', Icon: LayoutDashboard },
    ],
  },
  {
    title: 'Comunidad escolar',
    items: [
      { id: 'docentes', label: 'Docentes', Icon: Users },
      { id: 'alumnos', label: 'Alumnos', Icon: UserCheck, hidden: isIntersemestral },
      { id: 'grupos', label: 'Grupos', Icon: Layers, hidden: isIntersemestral },
    ],
  },
  {
    title: 'Plan académico',
    items: [
      { id: 'asignaciones', label: 'Asignar materias', Icon: CalendarRange, hidden: isIntersemestral },
    ],
  },
  {
    title: 'Seguimiento',
    items: [
      {
        id: 'desersion',
        label: 'Deserción',
        Icon: ShieldAlert,
        hidden: isIntersemestral,
        badge: atRiskCount > 0 ? atRiskCount : null,
        badgeLabel: `${atRiskCount} alumnos bajo el 80 %`,
      },
      { id: 'justificantes', label: 'Justificantes', Icon: FileText },
    ],
  },
].map((s) => ({ ...s, items: s.items.filter((i) => !i.hidden) })).filter((s) => s.items.length);

const initials = (name = '') =>
  name.split(' ').filter(Boolean).map((n) => n[0]).join('').slice(0, 2).toUpperCase() || 'AD';

export default function AdminSidebar({
  user,
  activeTab,
  onNavigate,
  onPrefetch,
  isIntersemestral = false,
  atRiskCount = 0,
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
  onLogout,
}) {
  const sections = buildSections({ isIntersemestral, atRiskCount: Number(atRiskCount) || 0 });
  // En el cajón móvil siempre se muestran las etiquetas
  const compact = collapsed && !mobileOpen;

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-slate-950/50 md:hidden"
        />
      )}

      <aside
        aria-label="Menú de administración"
        className={`fixed inset-y-0 left-0 z-50 md:relative md:z-auto md:translate-x-0 h-screen shrink-0
          flex flex-col bg-[#0b1f4d] dark:bg-[#0d2152] text-blue-100 dark:border-r dark:border-white/5
          transition-[width,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]
          ${mobileOpen ? 'translate-x-0 w-72' : '-translate-x-full w-72'}
          ${compact ? 'md:w-[76px]' : 'md:w-64'}`}
      >
        {/* Identidad */}
        <div className={`flex items-center gap-3 h-20 shrink-0 ${compact ? 'justify-center px-2' : 'px-5'}`}>
          <img
            src="/isc_logo.jpg"
            alt="Escudo de Ingeniería en Sistemas Computacionales"
            className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain"
          />
          {!compact && (
            <div className="min-w-0">
              <p className="font-bold text-white text-[17px] leading-tight tracking-[-0.01em]">RinoAsist</p>
              <p className="text-xs text-blue-200/80 truncate">Coordinación ISC · TESCI</p>
            </div>
          )}
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Cerrar menú"
            className="md:hidden ml-auto p-2 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Navegación */}
        <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Secciones">
          {sections.map((section) => (
            <div key={section.title} className="mt-4 first:mt-1">
              {compact ? (
                <div className="mx-3 mb-2 border-t border-white/10" aria-hidden="true" />
              ) : (
                <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-blue-200/60">
                  {section.title}
                </p>
              )}
              <ul className="space-y-0.5">
                {section.items.map(({ id, label, Icon, badge, badgeLabel }) => {
                  const active = activeTab === id;
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => onNavigate(id)}
                        onPointerEnter={() => onPrefetch?.(id)}
                        onFocus={() => onPrefetch?.(id)}
                        aria-current={active ? 'page' : undefined}
                        title={compact ? label : undefined}
                        aria-label={compact ? (badge ? `${label}, ${badgeLabel}` : label) : undefined}
                        className={`relative w-full flex items-center gap-3 h-10 rounded-xl text-sm font-semibold cursor-pointer
                          ${compact ? 'justify-center px-0' : 'px-3'}
                          ${active
                            ? 'bg-white text-[#0b1f4d] shadow-[0_1px_2px_rgba(0,0,0,0.25)]'
                            : 'text-blue-100/85 hover:text-white hover:bg-white/[0.08]'}`}
                      >
                        <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                        {!compact && <span className="truncate">{label}</span>}
                        {badge != null && (
                          compact ? (
                            <span
                              className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-[#0b1f4d]"
                              aria-hidden="true"
                            />
                          ) : (
                            <span
                              className={`ml-auto min-w-6 h-6 px-1.5 rounded-full text-xs font-bold grid place-items-center tabular-nums
                                ${active ? 'bg-rose-600 text-white' : 'bg-rose-500/90 text-white'}`}
                              title={badgeLabel}
                            >
                              {badge}
                            </span>
                          )
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Usuario y sesión */}
        <div className="shrink-0 border-t border-white/10 p-3 space-y-1">
          <div className={`flex items-center gap-3 rounded-xl p-2 ${compact ? 'justify-center' : ''}`}>
            <span
              className="w-9 h-9 shrink-0 rounded-full bg-white/15 text-white grid place-items-center text-sm font-bold"
              title={compact ? user?.name : undefined}
            >
              {initials(user?.name)}
            </span>
            {!compact && (
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
                <p className="text-xs text-blue-200/70">Administrador</p>
              </div>
            )}
            {!compact && (
              <button
                type="button"
                onClick={onLogout}
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
                className="p-2 rounded-lg text-blue-200/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <LogOut className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            )}
          </div>

          {compact && (
            <button
              type="button"
              onClick={onLogout}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="w-full h-10 grid place-items-center rounded-xl text-blue-200/80 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <LogOut className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}
            title={collapsed ? 'Expandir menú' : 'Contraer menú'}
            className={`hidden md:flex w-full h-10 items-center gap-3 rounded-xl text-sm font-medium text-blue-200/70 hover:text-white hover:bg-white/10 cursor-pointer
              ${compact ? 'justify-center' : 'px-3'}`}
          >
            {collapsed
              ? <PanelLeftOpen className="w-[18px] h-[18px]" aria-hidden="true" />
              : <PanelLeftClose className="w-[18px] h-[18px]" aria-hidden="true" />}
            {!compact && 'Contraer menú'}
          </button>
        </div>
      </aside>
    </>
  );
}
