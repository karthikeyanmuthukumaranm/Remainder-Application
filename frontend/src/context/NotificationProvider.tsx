import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { playAlarmSound, speakText, getEscalatedVolume, sendEmailReminder, sendWhatsAppReminder } from '../lib/utils';
import { taskStore } from '../lib/taskStore';

export interface ToastNotification {
  id: string;
  title: string;
  body: string;
  type: 'info' | 'warning' | 'urgent' | 'success';
  taskId?: string;
  timestamp: Date;
}

export interface AlertTask {
  _id: string;
  title: string;
  dueDate: string;
  priority: 'low' | 'medium' | 'high';
}

interface NotificationContextType {
  requestPermission: () => void;
  permission: NotificationPermission;
  toasts: ToastNotification[];
  removeToast: (id: string) => void;
  alertTask: AlertTask | null;
  dismissAlert: () => void;
  closeAlert: () => void;
  snoozeAlert: (minutes: number) => void;
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  emailEnabled: boolean;
  setEmailEnabled: (v: boolean) => void;
  emailAddress: string;
  setEmailAddress: (v: string) => void;
  whatsappEnabled: boolean;
  setWhatsappEnabled: (v: boolean) => void;
  whatsappPhone: string;
  setWhatsappPhone: (v: string) => void;
  addToast: (toast: Omit<ToastNotification, 'id' | 'timestamp'>) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [permission, setPermission] = useState<NotificationPermission>(
    'Notification' in window ? Notification.permission : 'default'
  );
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [alertTask, setAlertTask] = useState<AlertTask | null>(null);

  // Sound
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('soundEnabled') !== 'false');
  useEffect(() => { localStorage.setItem('soundEnabled', String(soundEnabled)); }, [soundEnabled]);

  // Email
  const [emailEnabled, setEmailEnabled] = useState(() => localStorage.getItem('emailEnabled') === 'true');
  const [emailAddress, setEmailAddress] = useState(() => localStorage.getItem('emailAddress') || '');
  useEffect(() => { localStorage.setItem('emailEnabled', String(emailEnabled)); }, [emailEnabled]);
  useEffect(() => { localStorage.setItem('emailAddress', emailAddress); }, [emailAddress]);

  // WhatsApp
  const [whatsappEnabled, setWhatsappEnabled] = useState(() => localStorage.getItem('whatsappEnabled') === 'true');
  const [whatsappPhone, setWhatsappPhone] = useState(() => localStorage.getItem('whatsappPhone') || '');
  useEffect(() => { localStorage.setItem('whatsappEnabled', String(whatsappEnabled)); }, [whatsappEnabled]);
  useEffect(() => { localStorage.setItem('whatsappPhone', whatsappPhone); }, [whatsappPhone]);

  const [snoozedTasks, setSnoozedTasks] = useState<Record<string, number>>({});
  const [notifiedTasks, setNotifiedTasks] = useState<Set<string>>(new Set());
  const escalationCountRef = useRef<Record<string, number>>({});
  const foregroundEscalationRef = useRef<Record<string, number>>({});

  const requestPermission = async () => {
    if (!('Notification' in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
  };

  useEffect(() => { if (permission === 'default') requestPermission(); }, []);

  const addToast = useCallback((toast: Omit<ToastNotification, 'id' | 'timestamp'>) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    const newToast: ToastNotification = { ...toast, id, timestamp: new Date() };
    setToasts(prev => [newToast, ...prev.slice(0, 4)]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 8000);
  }, []);

  const removeToast = useCallback((id: string) => setToasts(prev => prev.filter(t => t.id !== id)), []);
  
  const dismissAlert = useCallback(() => {
    if (alertTask) {
      taskStore.update(alertTask._id, { status: 'completed' });
      addToast({ title: 'Completed ✓', body: `"${alertTask.title}" marked as completed.`, type: 'success' });
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setAlertTask(null);
  }, [alertTask, addToast]);

  const closeAlert = useCallback(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setAlertTask(null);
  }, []);

  const snoozeAlert = useCallback(async (minutes: number) => {
    if (!alertTask) return;
    const snoozeUntil = Date.now() + minutes * 60 * 1000;
    setSnoozedTasks(prev => ({ ...prev, [alertTask._id]: snoozeUntil }));
    escalationCountRef.current[alertTask._id] = 0;
    // Update due date in local store
    const newDue = new Date(Date.now() + minutes * 60 * 1000).toISOString();
    taskStore.update(alertTask._id, { dueDate: newDue });
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setAlertTask(null);
    const snoozeLabel = minutes >= 60 ? `${minutes / 60} hour` : `${minutes} minutes`;
    addToast({ title: 'Snoozed ✓', body: `Reminder for "${alertTask.title}" snoozed for ${snoozeLabel}.`, type: 'info' });
  }, [alertTask, addToast]);

  const triggerBrowserNotification = useCallback((title: string, body: string, requireInteraction = false) => {
    if (permission === 'granted') {
      try {
        new Notification(title, { body, icon: '/favicon.ico', requireInteraction, silent: true });
        if ('vibrate' in navigator) navigator.vibrate([200, 100, 200]);
      } catch {}
    }
  }, [permission]);

  // ── Main Polling ────────────────────────────────────────────────────────────
  useEffect(() => {
    const checkReminders = async () => {
      // Sleep Mode: skip all alerts during user's configured sleep hours
      const sleepModeEnabled = localStorage.getItem('sleepModeEnabled') === 'true';
      if (sleepModeEnabled) {
        const sleepStart = parseInt(localStorage.getItem('sleepStart') || '23');
        const sleepEnd = parseInt(localStorage.getItem('sleepEnd') || '7');
        const currentHour = new Date().getHours();
        const isSleeping = sleepStart > sleepEnd
          ? (currentHour >= sleepStart || currentHour < sleepEnd)  // crosses midnight
          : (currentHour >= sleepStart && currentHour < sleepEnd);
        if (isSleeping) return; // Silent — no reminders
      }
      try {
        const tasks = taskStore.getAll();
        const now = new Date();

        for (const task of tasks) {
          if (task.status === 'completed') continue;

          const dueDate = new Date(task.dueDate);
          const timeDiff = dueDate.getTime() - now.getTime();
          const minutesLeft = Math.floor(timeDiff / (1000 * 60));

          const snoozeUntil = snoozedTasks[task._id];
          if (snoozeUntil && Date.now() < snoozeUntil) continue;

          const notifyKey = (key: string) => `${task._id}:${key}`;

          // ── 1 day before ────────────────────────────────────────────────────
          if (minutesLeft >= 1435 && minutesLeft <= 1445) {
            if (!notifiedTasks.has(notifyKey('1day'))) {
              addToast({ title: `📅 Tomorrow: ${task.title}`, body: 'Due in 1 day. Time to prepare!', type: 'info', taskId: task._id });
              triggerBrowserNotification(`📅 Tomorrow: ${task.title}`, 'Due in 1 day.');
              if (emailEnabled && emailAddress) sendEmailReminder(emailAddress, task.title, task.dueDate, 1440);
              if (whatsappEnabled && whatsappPhone) sendWhatsAppReminder(whatsappPhone, task.title, task.dueDate, 1440);
              setNotifiedTasks(prev => new Set([...prev, notifyKey('1day')]));
            }
          }
          // ── 1 hour before ───────────────────────────────────────────────────
          else if (minutesLeft >= 58 && minutesLeft <= 62) {
            if (!notifiedTasks.has(notifyKey('1hour'))) {
              addToast({ title: `⏰ 1 hour: ${task.title}`, body: 'Your task is due in 1 hour!', type: 'warning', taskId: task._id });
              triggerBrowserNotification(`⏰ 1 hour: ${task.title}`, 'Due in 1 hour!');
              if (emailEnabled && emailAddress) sendEmailReminder(emailAddress, task.title, task.dueDate, 60);
              if (whatsappEnabled && whatsappPhone) sendWhatsAppReminder(whatsappPhone, task.title, task.dueDate, 60);
              setNotifiedTasks(prev => new Set([...prev, notifyKey('1hour')]));
            }
          }
          // ── 15 minutes before ───────────────────────────────────────────────
          else if (minutesLeft >= 13 && minutesLeft <= 17) {
            if (!notifiedTasks.has(notifyKey('15min'))) {
              addToast({ title: `🔔 15 min: ${task.title}`, body: 'Almost time! Complete soon.', type: 'warning', taskId: task._id });
              triggerBrowserNotification(`🔔 15 min: ${task.title}`, 'Almost time!', true);
              if (emailEnabled && emailAddress) sendEmailReminder(emailAddress, task.title, task.dueDate, 15);
              if (whatsappEnabled && whatsappPhone) sendWhatsAppReminder(whatsappPhone, task.title, task.dueDate, 15);
              setNotifiedTasks(prev => new Set([...prev, notifyKey('15min')]));
            }
          }
          // ── Overdue: escalating every 5 min ─────────────────────────────────
          else if (minutesLeft <= 0 && task.priority !== 'low') {
            const overdueMins = Math.abs(minutesLeft);
            const escalationLevel = Math.floor(overdueMins / 5);
            const lastEscalation = escalationCountRef.current[task._id] ?? -1;

            // Background / system notifications (email, whatsapp, browser popup)
            if (escalationLevel > lastEscalation) {
              escalationCountRef.current[task._id] = escalationLevel;

              triggerBrowserNotification(`🚨 OVERDUE: ${task.title}`, 'This task is overdue!', true);

              if (emailEnabled && emailAddress) sendEmailReminder(emailAddress, task.title, task.dueDate, 0);
              if (whatsappEnabled && whatsappPhone) sendWhatsAppReminder(whatsappPhone, task.title, task.dueDate, 0);
            }

            // Foreground UI notifications (full-screen alert, audio synthesis, audio alarm, in-app toast)
            if (document.visibilityState === 'visible') {
              const lastForegroundEscalation = foregroundEscalationRef.current[task._id] ?? -1;
              if (escalationLevel > lastForegroundEscalation) {
                foregroundEscalationRef.current[task._id] = escalationLevel;

                setAlertTask(task);
                addToast({ title: `🚨 OVERDUE: ${task.title}`, body: `${overdueMins} minutes overdue!`, type: 'urgent', taskId: task._id });

                if (soundEnabled) {
                  const vol = getEscalatedVolume(escalationLevel);
                  playAlarmSound(task.priority === 'high' ? 'urgent' : 'gentle', vol);
                  try {
                    speakText(`Attention! The task: ${task.title} is overdue!`, 1.0, vol);
                  } catch (e) {
                    console.warn('Speech synthesis failed:', e);
                  }
                }
              }
            }
          }
        }
      } catch { /* Backend unavailable */ }
    };

    const interval = setInterval(checkReminders, 60000);
    checkReminders();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkReminders();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [permission, soundEnabled, snoozedTasks, notifiedTasks, emailEnabled, emailAddress, whatsappEnabled, whatsappPhone, addToast, triggerBrowserNotification]);

  // Handle notification tap to display the full screen overlay alert
  useEffect(() => {
    const checkTappedTask = () => {
      const tappedId = localStorage.getItem('lumina-tapped-task-id');
      if (tappedId) {
        localStorage.removeItem('lumina-tapped-task-id');
        const task = taskStore.getById(tappedId);
        if (task && task.status !== 'completed') {
          setAlertTask(task);
        }
      }
    };

    const handleTapEvent = (e: Event) => {
      const taskId = (e as CustomEvent).detail?.taskId;
      if (taskId) {
        const task = taskStore.getById(taskId);
        if (task && task.status !== 'completed') {
          setAlertTask(task);
        }
      }
    };

    window.addEventListener('notification-tapped', handleTapEvent);
    
    // Check on startup
    checkTappedTask();

    // Check on visibility changes (when app is opened from notification in background)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkTappedTask();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('notification-tapped', handleTapEvent);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return (
    <NotificationContext.Provider value={{
      requestPermission, permission, toasts, removeToast,
      alertTask, dismissAlert, closeAlert, snoozeAlert,
      soundEnabled, setSoundEnabled,
      emailEnabled, setEmailEnabled, emailAddress, setEmailAddress,
      whatsappEnabled, setWhatsappEnabled, whatsappPhone, setWhatsappPhone,
      addToast,
    }}>
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotification must be used within NotificationProvider');
  return context;
};
