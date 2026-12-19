export type ToastTone = 'info' | 'success' | 'warn';

export function showToast(msg: string, tone: ToastTone = 'info', containerId = 'toast-container'): void {
  let box = document.getElementById(containerId);
  if (!box) {
    box = document.createElement('div');
    box.id = containerId;
    box.className =
      'fixed bottom-5 left-1/2 -translate-x-1/2 z-[120] flex flex-col-reverse items-center gap-2 w-[92%] max-w-md pointer-events-none';
    document.body.appendChild(box);
  }
  const el = document.createElement('div');
  const color =
    tone === 'success'
      ? 'border-emerald-400/60 text-emerald-200'
      : tone === 'warn'
        ? 'border-rose-400/60 text-rose-200'
        : 'border-amber-400/60 text-amber-100';
  el.className = `toast-enter px-4 py-2.5 rounded-2xl bg-slate-900/95 border ${color} shadow-xl text-xs font-bold text-center`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}
