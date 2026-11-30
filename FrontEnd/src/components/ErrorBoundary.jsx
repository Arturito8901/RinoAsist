import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

// Tras desplegar una versión nueva, los chunks viejos dejan de existir y la
// carga diferida falla; en ese caso basta con recargar la página.
const isChunkLoadError = (error) =>
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
    String(error?.message || '')
  );

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Error no controlado en la interfaz:', error, info?.componentStack);

    if (isChunkLoadError(error)) {
      const key = 'chunk_reload_at';
      const last = Number(sessionStorage.getItem(key) || 0);
      if (Date.now() - last > 10_000) {
        sessionStorage.setItem(key, String(Date.now()));
        window.location.reload();
      }
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="min-h-screen bg-bg-base text-txt-base flex items-center justify-center p-6">
        <div role="alert" className="max-w-md w-full bg-bg-card border border-bdr-base rounded-3xl p-8 shadow-xl text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mb-4">
            <AlertTriangle className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold">Algo salió mal</h1>
          <p className="text-sm text-txt-muted mt-2">
            Ocurrió un error inesperado al mostrar esta pantalla. Tus datos están a salvo; recarga la página para continuar.
          </p>
          {import.meta.env.DEV && (
            <pre className="mt-4 text-left text-[11px] bg-bg-surface border border-bdr-base rounded-xl p-3 overflow-auto max-h-40 text-rose-500">
              {String(error?.stack || error)}
            </pre>
          )}
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 bg-brand-primary hover:bg-brand-hover text-white font-semibold px-5 py-3 rounded-xl cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Recargar
            </button>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="btn-secondary inline-flex items-center justify-center gap-2 font-semibold px-5 py-3 rounded-xl cursor-pointer"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              Ir al inicio
            </button>
          </div>
        </div>
      </div>
    );
  }
}
