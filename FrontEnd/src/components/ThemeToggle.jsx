import { useTheme } from '../context/ThemeContext';
import { Sun, Moon, Laptop } from 'lucide-react';

export default function ThemeToggle({ compact = false }) {
  const { theme, setTheme } = useTheme();

  const cycleTheme = () => {
    if (theme === 'light') {
      setTheme('dark');
    } else if (theme === 'dark') {
      setTheme('system');
    } else {
      setTheme('light');
    }
  };

  const label = theme === 'light' ? 'Claro' : theme === 'dark' ? 'Oscuro' : 'Sistema';
  const nextLabel = theme === 'light' ? 'oscuro' : theme === 'dark' ? 'del sistema' : 'claro';

  return (
    <button
      onClick={cycleTheme}
      type="button"
      title={`Tema actual: ${label}. Clic para cambiar.`}
      aria-label={`Tema actual: ${label}. Cambiar a tema ${nextLabel}`}
      className={`p-2 rounded-xl bg-bg-surface dark:bg-bg-card border border-bdr-base hover:border-brand-primary/40 text-txt-muted hover:text-brand-primary flex items-center justify-center cursor-pointer shadow-sm hover:shadow-md transition-all duration-300 relative group overflow-hidden shrink-0 ${compact ? '' : 'sm:px-3'}`}
    >
      <span className="flex items-center gap-2">
        {theme === 'light' && <Sun className="w-4 h-4 text-amber-500" aria-hidden="true" />}
        {theme === 'dark' && <Moon className="w-4 h-4 text-blue-400" aria-hidden="true" />}
        {theme === 'system' && <Laptop className="w-4 h-4 text-txt-subtle" aria-hidden="true" />}

        {/* En pantallas pequeñas sólo el ícono, para no apretar los encabezados */}
        <span className={`text-xs font-semibold select-none capitalize leading-none pt-0.5 ${compact ? 'sr-only' : 'hidden sm:inline'}`}>
          {label}
        </span>
      </span>
    </button>
  );
}
