// El indicador aparece con un pequeño retraso (ver .page-loader-delayed en
// index.css): si la vista llega rápido, nunca se ve el destello del spinner.
export default function PageLoader({ label = 'Cargando...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen bg-bg-base text-txt-base flex items-center justify-center"
    >
      <div className="page-loader-delayed flex items-center justify-center flex-col gap-4">
        <span className="relative flex w-12 h-12" aria-hidden="true">
          <span className="absolute inset-0 rounded-full border-4 border-brand-primary/15" />
          <span className="absolute inset-0 rounded-full border-4 border-transparent border-t-brand-primary animate-spin" />
        </span>
        <span className="font-semibold text-sm text-txt-muted">{label}</span>
      </div>
    </div>
  );
}
