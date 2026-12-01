import { useEffect, useRef, useSyncExternalStore } from 'react';
import { subscribe, getFeedbackState, dismissToast, closeDialog } from '../services/feedback';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

/** Dibuja los avisos y el diálogo de confirmación de services/feedback.js. */

const TONES = {
  success: { Icon: CheckCircle2, icon: 'text-emerald-500' },
  error: { Icon: XCircle, icon: 'text-rose-500' },
  warning: { Icon: AlertTriangle, icon: 'text-amber-500' },
  info: { Icon: Info, icon: 'text-brand-primary' },
};

function ConfirmDialog({ dialog }) {
  const confirmRef = useRef(null);
  const cancelRef = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    // En acciones destructivas el foco inicial queda en "Cancelar"
    (dialog.danger ? cancelRef : confirmRef).current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') closeDialog(false);
      if (e.key === 'Tab') {
        const items = [cancelRef.current, confirmRef.current];
        const i = items.indexOf(document.activeElement);
        e.preventDefault();
        // Sólo hay dos botones: Tab y Shift+Tab alternan entre ellos
        items[(i + 1) % 2]?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [dialog]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/50" onClick={() => closeDialog(false)} aria-hidden="true" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="feedback-dialog-title"
        aria-describedby="feedback-dialog-message"
        className="relative w-full max-w-md rounded-2xl bg-bg-card text-txt-base border border-bdr-base shadow-2xl p-6 animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex gap-4">
          <span
            className={`shrink-0 w-10 h-10 rounded-full grid place-items-center ${dialog.danger ? 'bg-rose-500/10 text-rose-600' : 'bg-brand-primary/10 text-brand-primary'}`}
            aria-hidden="true"
          >
            {dialog.danger ? <AlertTriangle className="w-5 h-5" /> : <Info className="w-5 h-5" />}
          </span>
          <div className="min-w-0">
            <h2 id="feedback-dialog-title" className="font-bold text-lg leading-snug">{dialog.title}</h2>
            <p id="feedback-dialog-message" className="mt-1.5 text-sm text-txt-muted leading-relaxed">{dialog.message}</p>
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => closeDialog(false)}
            className="h-10 px-4 rounded-xl text-sm font-semibold border border-bdr-base hover:bg-bg-surface cursor-pointer"
          >
            {dialog.cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={() => closeDialog(true)}
            className={`h-10 px-4 rounded-xl text-sm font-semibold text-white cursor-pointer ${dialog.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-primary hover:opacity-90'}`}
          >
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function FeedbackHost() {
  const { toasts, dialog } = useSyncExternalStore(subscribe, getFeedbackState);

  return (
    <>
      <div
        aria-live="polite"
        className="fixed z-[110] bottom-4 inset-x-4 sm:inset-x-auto sm:right-4 sm:w-96 flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((t) => {
          const { Icon, icon } = TONES[t.tone] || TONES.info;
          return (
            <div
              key={t.id}
              role={t.tone === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto flex items-start gap-3 rounded-xl bg-bg-card text-txt-base border border-bdr-base shadow-lg pl-3.5 pr-2 py-3 animate-in fade-in slide-in-from-bottom-2 duration-200"
            >
              <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${icon}`} aria-hidden="true" />
              <p className="flex-1 text-sm leading-snug">{t.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Cerrar aviso"
                className="p-1 rounded-lg text-txt-muted hover:text-txt-base hover:bg-bg-surface cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
      {dialog && <ConfirmDialog dialog={dialog} />}
    </>
  );
}
