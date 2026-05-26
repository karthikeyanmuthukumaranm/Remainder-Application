import { AnimatePresence, motion } from 'framer-motion';
import { X, Bell, AlertTriangle, CheckCircle2, Info, Mail, MessageCircle, Phone } from 'lucide-react';
import { useNotification } from '../../context/NotificationProvider';
import type { ToastNotification } from '../../context/NotificationProvider';
import { cn } from '../../lib/utils';
import { taskStore } from '../../lib/taskStore';

const toastConfig = {
  info: { 
    icon: Info, 
    bg: 'bg-white dark:bg-slate-900', 
    border: 'border-indigo-200 dark:border-indigo-800', 
    iconColor: 'text-indigo-500',
    iconBg: 'bg-indigo-50 dark:bg-indigo-500/10',
  },
  warning: { 
    icon: Bell, 
    bg: 'bg-white dark:bg-slate-900', 
    border: 'border-amber-200 dark:border-amber-800', 
    iconColor: 'text-amber-500',
    iconBg: 'bg-amber-50 dark:bg-amber-500/10',
  },
  urgent: { 
    icon: AlertTriangle, 
    bg: 'bg-white dark:bg-slate-900', 
    border: 'border-rose-200 dark:border-rose-800', 
    iconColor: 'text-rose-500',
    iconBg: 'bg-rose-50 dark:bg-rose-500/10',
  },
  success: { 
    icon: CheckCircle2, 
    bg: 'bg-white dark:bg-slate-900', 
    border: 'border-emerald-200 dark:border-emerald-800', 
    iconColor: 'text-emerald-500',
    iconBg: 'bg-emerald-50 dark:bg-emerald-500/10',
  },
};

function ToastItem({ toast, onRemove }: { toast: ToastNotification; onRemove: () => void }) {
  const config = toastConfig[toast.type];
  const Icon = config.icon;

  const task = toast.taskId ? taskStore.getById(toast.taskId) : null;
  const emailEnabled = localStorage.getItem('emailEnabled') === 'true';
  const whatsappEnabled = localStorage.getItem('whatsappEnabled') === 'true';
  const smsEnabled = localStorage.getItem('smsEnabled') === 'true';

  const handleAction = (type: 'whatsapp' | 'sms' | 'email') => {
    if (!task) return;
    const title = task.title;
    const description = task.description || '';
    if (type === 'whatsapp') {
      const phone = localStorage.getItem('whatsappPhone') || '';
      const cleanPhone = phone.replace(/\D/g, '');
      if (cleanPhone) {
        const msg = encodeURIComponent(`Lumina Task Alert:\n📌 Task: ${title}\n📝 Details: ${description}`);
        window.open(`https://wa.me/${cleanPhone}?text=${msg}`, '_blank');
      }
    } else if (type === 'sms') {
      const phone = localStorage.getItem('smsPhone') || '';
      if (phone) {
        const msg = encodeURIComponent(`Lumina Task Alert:\n📌 Task: ${title}\n📝 Details: ${description}`);
        window.open(`sms:${phone}?body=${msg}`, '_blank');
      }
    } else if (type === 'email') {
      const email = localStorage.getItem('emailAddress') || '';
      if (email) {
        const subject = encodeURIComponent(`Lumina Task Alert: ${title}`);
        const body = encodeURIComponent(`📌 Task: ${title}\n📝 Details: ${description}\n\nSent from Lumina App.`);
        window.open(`mailto:${email}?subject=${subject}&body=${body}`, '_blank');
      }
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 60, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 60, scale: 0.95 }}
      className={cn(
        'flex items-start gap-3 p-4 rounded-2xl border shadow-xl shadow-black/10 max-w-sm w-full',
        config.bg,
        config.border,
      )}
    >
      <div className={cn('p-2 rounded-xl flex-shrink-0', config.iconBg)}>
        <Icon className={cn('w-4 h-4', config.iconColor)} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">{toast.title}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{toast.body}</p>
        {task && (emailEnabled || whatsappEnabled || smsEnabled) && (
          <div className="flex gap-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {whatsappEnabled && (
              <button onClick={() => handleAction('whatsapp')} className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-1 rounded-lg hover:bg-emerald-100 transition-colors">
                <MessageCircle className="w-3 h-3" /> WhatsApp
              </button>
            )}
            {smsEnabled && (
              <button onClick={() => handleAction('sms')} className="flex items-center gap-1 text-[10px] font-semibold text-sky-600 bg-sky-50 dark:bg-sky-500/10 px-2 py-1 rounded-lg hover:bg-sky-100 transition-colors">
                <Phone className="w-3 h-3" /> SMS
              </button>
            )}
            {emailEnabled && (
              <button onClick={() => handleAction('email')} className="flex items-center gap-1 text-[10px] font-semibold text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 px-2 py-1 rounded-lg hover:bg-indigo-100 transition-colors">
                <Mail className="w-3 h-3" /> Email
              </button>
            )}
          </div>
        )}
      </div>
      <button
        onClick={onRemove}
        className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors flex-shrink-0 -mt-0.5"
      >
        <X className="w-4 h-4" />
      </button>
    </motion.div>
  );
}

export function NotificationToastStack() {
  const { toasts, removeToast } = useNotification();

  return (
    <div className="fixed top-4 right-4 z-[90] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence mode="popLayout">
        {toasts.map(toast => (
          <div key={toast.id} className="pointer-events-auto">
            <ToastItem toast={toast} onRemove={() => removeToast(toast.id)} />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}
