/**
 * Avisos y confirmaciones con el estilo de la app, en lugar de alert() y confirm()
 * del navegador. Se usan desde cualquier componente sin hooks:
 *   notify('Guardado', 'success')
 *   if (!(await confirmAction({ message: '¿Eliminar?', danger: true }))) return;
 * <FeedbackHost /> (components/Feedback.jsx) los dibuja; va montado una vez en App.
 */

let state = { toasts: [], dialog: null };
const listeners = new Set();
let nextId = 1;

const setState = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
export const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const dismissToast = (id) => setState({ toasts: state.toasts.filter((t) => t.id !== id) });

export function notify(message, tone = 'info') {
  const id = nextId++;
  setState({ toasts: [...state.toasts.slice(-3), { id, message: String(message), tone }] });
  setTimeout(() => dismissToast(id), tone === 'error' ? 7000 : 4500);
}

export function confirmAction({ title = '¿Continuar?', message, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', danger = false } = {}) {
  return new Promise((resolve) => {
    // Si ya había un diálogo abierto, se cancela
    state.dialog?.resolve(false);
    setState({ dialog: { title, message, confirmLabel, cancelLabel, danger, resolve } });
  });
}

export const closeDialog = (answer) => {
  state.dialog?.resolve(answer);
  setState({ dialog: null });
};

export const getFeedbackState = () => state;
