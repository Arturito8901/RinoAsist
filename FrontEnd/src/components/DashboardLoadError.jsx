import { CloudOff, RefreshCw, LogOut } from 'lucide-react';

/** Pantalla cuando el panel no pudo cargar sus datos (antes se quedaba en "Cargando..." indefinidamente). */
export default function DashboardLoadError({ message, onRetry, onLogout }) {
  return (
    <div className="min-h-screen bg-bg-base text-txt-base flex items-center justify-center p-6">
      <div role="alert" className="max-w-md w-full bg-bg-card border border-bdr-base rounded-3xl p-8 shadow-xl text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mb-4">
          <CloudOff className="w-7 h-7" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold">No pudimos cargar tu panel</h1>
        <p className="text-sm text-txt-muted mt-2">
          {message || 'No se pudo conectar con el servidor.'}
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-2 bg-brand-primary hover:bg-brand-hover text-white font-semibold px-5 py-3 rounded-xl cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Reintentar
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="btn-secondary inline-flex items-center justify-center gap-2 font-semibold px-5 py-3 rounded-xl cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Cerrar sesión
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
