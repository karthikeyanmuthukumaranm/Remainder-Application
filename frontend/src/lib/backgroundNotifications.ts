// Background Notification Service using Capacitor Local Notifications
// These fire even when the app is closed / in the background on Android

import { LocalNotifications } from '@capacitor/local-notifications';
import type { ScheduleOn } from '@capacitor/local-notifications';
import { taskStore, type Task } from './taskStore';
import { toast } from './toast';

const NOTIF_CHANNEL_ID = 'lumina-reminders';
const SCHEDULED_KEY = 'lumina-scheduled-notifs';

function getScheduledIds(): number[] {
  try { return JSON.parse(localStorage.getItem(SCHEDULED_KEY) || '[]'); } catch { return []; }
}
function saveScheduledIds(ids: number[]) {
  localStorage.setItem(SCHEDULED_KEY, JSON.stringify(ids));
}

/** Request permission for local notifications */
export async function requestNotificationPermission(): Promise<boolean> {
  try {
    // Create notification channel for Android
    await LocalNotifications.createChannel({
      id: NOTIF_CHANNEL_ID,
      name: 'Nexora Reminders',
      description: 'Task reminders and deadline alerts',
      importance: 5, // IMPORTANCE_HIGH
      visibility: 1, // VISIBILITY_PUBLIC
      vibration: true,
      lights: true,
      lightColor: '#6366f1',
      sound: 'default',
    });

    const result = await LocalNotifications.requestPermissions();
    if (result.display === 'granted') {
      toast.success('🔔 Background notifications enabled!');
      return true;
    } else {
      toast.warning('⚠️ Notification permission denied');
      return false;
    }
  } catch (e) {
    // Fallback to browser Notification API (web/PWA)
    if ('Notification' in window) {
      const result = await Notification.requestPermission();
      return result === 'granted';
    }
    return false;
  }
}

/** Schedule local notifications for all pending tasks */
export async function scheduleAllTaskNotifications() {
  try {
    // Cancel all previous notifications
    const oldIds = getScheduledIds();
    if (oldIds.length > 0) {
      await LocalNotifications.cancel({ notifications: oldIds.map(id => ({ id })) });
    }

    const tasks = taskStore.getAll();
    const now = Date.now();
    const notifications: any[] = [];
    const newIds: number[] = [];
    let notifId = 100;

    for (const task of tasks) {
      if (task.status === 'completed') continue;
      const dueMs = new Date(task.dueDate).getTime();
      if (dueMs < now - 60000) continue; // skip tasks more than 1 min past due

      const intervals = task.reminderIntervals || ['15 min'];
      const reminderMins: number[] = [];
      if (intervals.includes('15 min')) reminderMins.push(15);
      if (intervals.includes('1 hour')) reminderMins.push(60);
      if (intervals.includes('1 day')) reminderMins.push(24 * 60);

      // Schedule at-due-time notification
      if (dueMs > now) {
        notifications.push({
          id: notifId++,
          title: `⏰ Task Due: ${task.title}`,
          body: task.description || `Priority: ${task.priority.toUpperCase()} — Tap to open Nexora`,
          channelId: NOTIF_CHANNEL_ID,
          sound: 'default',
          schedule: { at: new Date(dueMs), allowWhileIdle: true },
          smallIcon: 'ic_stat_icon_config_sample',
          actionTypeId: 'TASK_REMINDER_ACTIONS',
          extra: { taskId: task._id },
        });
        newIds.push(notifId - 1);
      }

      // Schedule reminder notifications before due
      for (const mins of reminderMins) {
        const remindAt = dueMs - mins * 60 * 1000;
        if (remindAt > now + 30000) { // only if more than 30s in the future
          notifications.push({
            id: notifId++,
            title: `🔔 ${mins >= 60 ? `${mins/60}h` : `${mins}min`} before: ${task.title}`,
            body: `Due at ${new Date(dueMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} — Tap to view`,
            channelId: NOTIF_CHANNEL_ID,
            sound: 'default',
            schedule: { at: new Date(remindAt), allowWhileIdle: true },
            smallIcon: 'ic_stat_icon_config_sample',
            actionTypeId: 'TASK_REMINDER_ACTIONS',
            extra: { taskId: task._id },
          });
          newIds.push(notifId - 1);
        }
      }

      // Overdue: fire a notification now if it was due in the last hour and still pending
      if (dueMs < now && dueMs > now - 60 * 60 * 1000) {
        notifications.push({
          id: notifId++,
          title: `🚨 OVERDUE: ${task.title}`,
          body: `This task was due at ${new Date(dueMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Complete it now!`,
          channelId: NOTIF_CHANNEL_ID,
          sound: 'default',
          schedule: { at: new Date(now + 2000), allowWhileIdle: true }, // 2 seconds from now
          smallIcon: 'ic_stat_icon_config_sample',
          actionTypeId: 'TASK_REMINDER_ACTIONS',
          extra: { taskId: task._id },
        });
        newIds.push(notifId - 1);
      }
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
      saveScheduledIds(newIds);
      console.log(`Scheduled ${notifications.length} notifications`);
    }

    return notifications.length;
  } catch (e) {
    console.warn('Capacitor notifications unavailable, using browser notifications:', e);
    // Fallback: use browser Notification API for web
    scheduleBrowserNotifications();
    return 0;
  }
}

/** Fallback: schedule via setTimeout for web/browser */
function scheduleBrowserNotifications() {
  if (Notification.permission !== 'granted') return;
  const tasks = taskStore.getAll();
  const now = Date.now();

  for (const task of tasks) {
    if (task.status === 'completed') continue;
    const dueMs = new Date(task.dueDate).getTime();
    const intervals = task.reminderIntervals || ['15 min'];

    // 15-minute reminder
    if (intervals.includes('15 min')) {
      const remindAt = dueMs - 15 * 60 * 1000;
      if (remindAt > now) {
        setTimeout(() => {
          new Notification(`🔔 15 min: ${task.title}`, {
            body: `Due at ${new Date(dueMs).toLocaleTimeString()}`,
            icon: '/icon-192x192.png',
            requireInteraction: true,
          });
        }, remindAt - now);
      }
    }

    // At due time
    if (dueMs > now && dueMs - now < 24 * 60 * 60 * 1000) {
      setTimeout(() => {
        new Notification(`⏰ Due NOW: ${task.title}`, {
          body: task.description || 'Task is due! Open Nexora to complete it.',
          icon: '/icon-192x192.png',
          requireInteraction: true,
        });
      }, dueMs - now);
    }
  }
}

/** Call this every time tasks change to re-schedule notifications */
export async function rescheduleNotifications() {
  await scheduleAllTaskNotifications();
}

// ─── Native Notification Actions Setup ───────────────────────────────────────
try {
  LocalNotifications.registerActionTypes({
    types: [
      {
        id: 'TASK_REMINDER_ACTIONS',
        actions: [
          {
            id: 'dismiss',
            title: '✓ Complete',
            foreground: true,
          },
          {
            id: 'snooze_15',
            title: '⏰ Snooze 15m',
            foreground: false,
          },
          {
            id: 'snooze_60',
            title: '⏰ Snooze 1h',
            foreground: false,
          },
        ],
      },
    ],
  });
} catch (e) {
  console.warn('Could not register local notification actions:', e);
}

try {
  LocalNotifications.addListener('localNotificationActionPerformed', (notificationAction) => {
    const actionId = notificationAction.actionId;
    const taskId = notificationAction.notification.extra?.taskId;
    if (!taskId) return;

    if (actionId === 'dismiss') {
      taskStore.update(taskId, { status: 'completed' });
      toast.success('Task marked as completed! ✓');
      return;
    } else if (actionId === 'snooze_15') {
      const newDue = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      taskStore.update(taskId, { dueDate: newDue });
      toast.info('Snoozed for 15 minutes.');
      return;
    } else if (actionId === 'snooze_60') {
      const newDue = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      taskStore.update(taskId, { dueDate: newDue });
      toast.info('Snoozed for 1 hour.');
      return;
    }

    // Default action (tap on the notification body)
    if (!actionId || actionId === 'tap' || actionId === 'default') {
      // Save tapped task ID to localStorage for overlay display
      localStorage.setItem('lumina-tapped-task-id', taskId);
      window.dispatchEvent(new CustomEvent('notification-tapped', { detail: { taskId } }));
    }
  });
} catch (e) {
  console.warn('Could not add localNotificationActionPerformed listener:', e);
}

// ─── Task Store Subscription ──────────────────────────────────────────────────
try {
  taskStore.subscribe(() => {
    rescheduleNotifications();
  });
} catch (e) {
  console.warn('Could not auto-subscribe backgroundNotifications to taskStore:', e);
}

