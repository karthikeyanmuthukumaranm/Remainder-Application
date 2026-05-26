// ─── Offline-First Local Task Store ──────────────────────────────────────────
// Replaces all backend /api/tasks calls with localStorage persistence.
// Works perfectly in APK, browser, or PWA — no server needed.

export interface Task {
  _id: string;
  title: string;
  description?: string;
  dueDate: string;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'completed' | 'missed';
  notes?: string;
  subtasks: { title: string; completed: boolean }[];
  repeat: string;
  repeatInterval?: number;
  category?: string;
  attachments?: any[];
  reminderIntervals?: string[];
  createdAt: string;
  updatedAt: string;
}

type Listener = () => void;
const listeners: Listener[] = [];

function notifyListeners() {
  listeners.forEach(fn => {
    try {
      fn();
    } catch (err) {
      console.error('Error in taskStore listener:', err);
    }
  });
}

const STORE_KEY = 'lumina-tasks';

function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function load(): Task[] {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
  } catch { return []; }
}

function save(tasks: Task[]) {
  localStorage.setItem(STORE_KEY, JSON.stringify(tasks));
}

export const taskStore = {
  subscribe(fn: Listener) {
    listeners.push(fn);
    return () => {
      const idx = listeners.indexOf(fn);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  },

  getAll(): Task[] {
    return load().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  getById(id: string): Task | undefined {
    return load().find(t => t._id === id);
  },

  create(data: Omit<Task, '_id' | 'createdAt' | 'updatedAt'>): Task {
    const tasks = load();
    const now = new Date().toISOString();

    // Stagger due dates if there's an overlap with an existing pending task (minute resolution)
    let finalDueDate = data.dueDate;
    const getMinuteTime = (dStr: string) => {
      const d = new Date(dStr);
      return Math.floor(d.getTime() / (60 * 1000));
    };

    let date = new Date(finalDueDate);
    while (tasks.some(t => t.status === 'pending' && getMinuteTime(t.dueDate) === Math.floor(date.getTime() / (60 * 1000)))) {
      date.setMinutes(date.getMinutes() + 30);
    }
    finalDueDate = date.toISOString();

    const task: Task = {
      ...data,
      dueDate: finalDueDate,
      _id: genId(),
      status: data.status || 'pending',
      subtasks: data.subtasks || [],
      repeat: data.repeat || 'none',
      reminderIntervals: data.reminderIntervals || ['15 min'],
      createdAt: now,
      updatedAt: now,
    };
    tasks.unshift(task);
    save(tasks);
    notifyListeners();
    return task;
  },

  update(id: string, data: Partial<Task>): Task | null {
    const tasks = load();
    const idx = tasks.findIndex(t => t._id === id);
    if (idx === -1) return null;
    tasks[idx] = { ...tasks[idx], ...data, updatedAt: new Date().toISOString() };
    save(tasks);
    notifyListeners();
    return tasks[idx];
  },

  delete(id: string): boolean {
    const tasks = load();
    const filtered = tasks.filter(t => t._id !== id);
    if (filtered.length === tasks.length) return false;
    save(filtered);
    notifyListeners();
    return true;
  },

  markMissed() {
    const tasks = load();
    const now = new Date();
    let changed = false;
    tasks.forEach(t => {
      if (t.status === 'pending' && new Date(t.dueDate) < now) {
        t.status = 'missed';
        t.updatedAt = now.toISOString();
        changed = true;
      }
    });
    if (changed) {
      save(tasks);
      notifyListeners();
    }
  },

  getSummary() {
    const tasks = load();
    const now = new Date();
    const total = tasks.length;
    const completed = tasks.filter(t => t.status === 'completed').length;
    const missed = tasks.filter(t => t.status === 'missed' || (t.status === 'pending' && new Date(t.dueDate) < now)).length;
    const pending = tasks.filter(t => t.status === 'pending' && new Date(t.dueDate) >= now).length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    const categories: Record<string, number> = {};
    const categoryCompleted: Record<string, number> = {};
    tasks.forEach(t => {
      const cat = t.category || 'Other';
      categories[cat] = (categories[cat] || 0) + 1;
      if (t.status === 'completed') categoryCompleted[cat] = (categoryCompleted[cat] || 0) + 1;
    });

    const priorityDist = {
      high: tasks.filter(t => t.priority === 'high').length,
      medium: tasks.filter(t => t.priority === 'medium').length,
      low: tasks.filter(t => t.priority === 'low').length,
    };

    const last7 = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(); d.setDate(d.getDate() - (6 - i)); d.setHours(0,0,0,0);
      const next = new Date(d); next.setDate(next.getDate() + 1);
      const dayTasks = tasks.filter(t => { const td = new Date(t.createdAt); return td >= d && td < next; });
      return {
        date: d.toISOString(),
        created: dayTasks.length,
        completed: dayTasks.filter(t => t.status === 'completed').length,
        missed: dayTasks.filter(t => t.status === 'missed').length,
      };
    });

    const dayStats: Record<number, { created: number; completed: number }> = {};
    tasks.forEach(t => {
      const day = new Date(t.createdAt).getDay();
      if (!dayStats[day]) dayStats[day] = { created: 0, completed: 0 };
      dayStats[day].created++;
      if (t.status === 'completed') dayStats[day].completed++;
    });

    return { total, completed, missed, pending, completionRate, categories, categoryCompleted, priorityDist, weeklyData: last7, dayStats };
  }
};
