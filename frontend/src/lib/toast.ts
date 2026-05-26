// Global toast system — works anywhere in the app
// Usage: toast.success('Task created!') / toast.error('...') / toast.info('...')

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
}

const CONTAINER_ID = 'lumina-toast-container';

function getContainer(): HTMLElement {
  let el = document.getElementById(CONTAINER_ID);
  if (!el) {
    el = document.createElement('div');
    el.id = CONTAINER_ID;
    el.style.cssText = `
      position: fixed; top: 16px; left: 50%; transform: translateX(-50%);
      z-index: 99999; display: flex; flex-direction: column; align-items: center;
      gap: 8px; pointer-events: none; width: calc(100vw - 32px); max-width: 380px;
    `;
    document.body.appendChild(el);
  }
  return el;
}

function show(type: ToastType, message: string, duration = 3000) {
  const container = getContainer();
  const id = Date.now().toString();

  const colors: Record<ToastType, string> = {
    success: 'linear-gradient(135deg, #10b981, #059669)',
    error:   'linear-gradient(135deg, #ef4444, #dc2626)',
    info:    'linear-gradient(135deg, #6366f1, #4f46e5)',
    warning: 'linear-gradient(135deg, #f59e0b, #d97706)',
  };

  const icons: Record<ToastType, string> = {
    success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️',
  };

  const el = document.createElement('div');
  el.id = `toast-${id}`;
  el.style.cssText = `
    background: ${colors[type]};
    color: white;
    padding: 12px 18px;
    border-radius: 16px;
    font-size: 14px;
    font-weight: 600;
    font-family: -apple-system, BlinkMacSystemFont, 'Inter', sans-serif;
    box-shadow: 0 8px 32px rgba(0,0,0,0.25);
    display: flex;
    align-items: center;
    gap: 8px;
    pointer-events: auto;
    cursor: pointer;
    width: 100%;
    animation: toastIn 0.3s cubic-bezier(0.34,1.56,0.64,1);
    transform-origin: top center;
  `;
  el.innerHTML = `<span style="font-size:18px">${icons[type]}</span><span style="flex:1">${message}</span>`;
  el.onclick = () => remove(id);

  // Inject keyframe if not present
  if (!document.getElementById('toast-styles')) {
    const style = document.createElement('style');
    style.id = 'toast-styles';
    style.textContent = `
      @keyframes toastIn { from { opacity:0; transform:translateY(-20px) scale(0.9); } to { opacity:1; transform:translateY(0) scale(1); } }
      @keyframes toastOut { from { opacity:1; transform:translateY(0) scale(1); } to { opacity:0; transform:translateY(-10px) scale(0.95); } }
    `;
    document.head.appendChild(style);
  }

  container.appendChild(el);

  const timer = setTimeout(() => remove(id), duration);
  el.dataset.timer = String(timer);
}

function remove(id: string) {
  const el = document.getElementById(`toast-${id}`);
  if (!el) return;
  clearTimeout(Number(el.dataset.timer));
  el.style.animation = 'toastOut 0.25s ease forwards';
  setTimeout(() => el.remove(), 250);
}

export const toast = {
  success: (msg: string, duration?: number) => show('success', msg, duration),
  error:   (msg: string, duration?: number) => show('error',   msg, duration),
  info:    (msg: string, duration?: number) => show('info',    msg, duration),
  warning: (msg: string, duration?: number) => show('warning', msg, duration),
};
