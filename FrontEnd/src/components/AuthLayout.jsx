import { useNavigate } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';
import { useTheme } from '../context/ThemeContext';
import { getSchoolCycle } from '../services/api';
import rinoasistBanner from '../assets/rinoasist_banner.png';
import rinoasistBannerDark from '../assets/rinoasist_banner_dark.png';
import rhinoSilhouette from '../assets/rhino_silhouette.png';

/**
 * Pantalla dividida para acceso: panel institucional ISC (escritorio) y el
 * formulario a la derecha. La usan registro por invitación y restablecer contraseña.
 */
export default function AuthLayout({ title, subtitle, asideTitle, asideItems = [], children }) {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const cycle = getSchoolCycle();

  return (
    <div className="min-h-screen bg-bg-base text-txt-base grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:p-4">
      <aside className="hidden lg:flex relative overflow-hidden rounded-[28px] bg-[#0b1f4d] dark:bg-[#10275c] dark:ring-1 dark:ring-white/10 shadow-[0_30px_60px_-30px_rgba(11,31,77,0.55)] text-white flex-col justify-between p-12 xl:p-14">
        <img
          src={rhinoSilhouette}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="absolute -right-24 bottom-0 w-[115%] max-w-none opacity-[0.10] invert pointer-events-none select-none"
        />
        <div className="relative flex items-center gap-4">
          <img src="/isc_logo.jpg" alt="Escudo de Ingeniería en Sistemas Computacionales" className="h-14 w-auto rounded-lg bg-white" />
          <div>
            <p className="font-bold text-lg leading-tight">Ingeniería en Sistemas Computacionales</p>
            <p className="text-sm text-blue-100/80">TESCI · Ciclo {cycle}</p>
          </div>
        </div>

        <div className="relative max-w-md">
          {asideTitle && (
            <p className="text-4xl xl:text-5xl font-extrabold leading-[1.05] tracking-[-0.03em] text-balance">{asideTitle}</p>
          )}
          {asideItems.length > 0 && (
            <dl className="mt-10 space-y-5 text-[15px]">
              {asideItems.map((item) => (
                <div key={item.term}>
                  <dt className="font-semibold">{item.term}</dt>
                  <dd className="text-blue-100/80">{item.text}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate('/')}
          className="relative self-start text-sm font-semibold text-blue-100/80 hover:text-white cursor-pointer"
        >
          ← Volver al inicio
        </button>
      </aside>

      <main className="relative flex flex-col justify-center items-center px-5 py-10 sm:px-10">
        <div className="absolute top-5 right-5">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-[420px]">
          <button type="button" onClick={() => navigate('/')} aria-label="RinoAsist, ir al inicio" className="cursor-pointer">
            <img src={isDark ? rinoasistBannerDark : rinoasistBanner} alt="RinoAsist" className="h-10 w-auto object-contain" />
          </button>
          <h1 className="mt-8 text-3xl font-bold tracking-[-0.025em]">{title}</h1>
          {subtitle && <p className="text-txt-muted mt-2">{subtitle}</p>}

          <div className="mt-8">{children}</div>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="lg:hidden mt-8 text-sm text-txt-muted hover:text-brand-primary font-semibold cursor-pointer"
          >
            ← Volver al inicio
          </button>
        </div>
      </main>
    </div>
  );
}
