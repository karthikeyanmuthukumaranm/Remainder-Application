import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, isSameDay, addHours, differenceInDays } from 'date-fns';
import { Brain, AlertTriangle, Clock, RefreshCw, GripVertical, Zap, Coffee, CheckCircle2 } from 'lucide-react';
import { cn, API_URL } from '../../lib/utils';
import { taskStore } from '../../lib/taskStore';

interface Task {
  _id: string;
  title: string;
  dueDate: string;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'completed' | 'missed';
  category?: string;
  subtasks?: { title: string; completed: boolean }[];
}

interface PlanTask extends Task { estimatedMinutes: number; suggestedTime?: string; }

// Auto-estimate duration from title keywords
function estimateDuration(title: string): number {
  const l = title.toLowerCase();
  if (l.includes('meeting') || l.includes('call') || l.includes('interview')) return 60;
  if (l.includes('presentation') || l.includes('demo')) return 120;
  if (l.includes('report') || l.includes('essay') || l.includes('write')) return 180;
  if (l.includes('review') || l.includes('check') || l.includes('read')) return 30;
  if (l.includes('email') || l.includes('reply') || l.includes('respond')) return 20;
  if (l.includes('plan') || l.includes('research')) return 60;
  return 45;
}

function formatDur(mins: number) {
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h${mins % 60 > 0 ? ` ${mins % 60}m` : ''}`;
}

const HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6am to 10pm

export function PlannerView() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [planTasks, setPlanTasks] = useState<PlanTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const now = new Date();
  const todayStr = format(now, 'yyyy-MM-dd');
  const sleepStart = parseInt(localStorage.getItem('sleepStart') || '23');
  const sleepEnd = parseInt(localStorage.getItem('sleepEnd') || '7');
  const currentHour = now.getHours();
  const isSilentMode = currentHour >= sleepStart || currentHour < sleepEnd;

  const todayHabits: string[] = (() => {
    try {
      const habits = JSON.parse(localStorage.getItem('lumina-habits') || '[]');
      return habits.filter((h: any) => !h.completedDates?.includes(todayStr)).map((h: any) => `${h.emoji} ${h.name}`);
    } catch { return []; }
  })();

  useEffect(() => {
    fetchTasks();
    const unsubscribe = taskStore.subscribe(() => {
      fetchTasks();
    });
    return () => unsubscribe();
  }, []);

  const fetchTasks = async () => {
    try {
      const data = taskStore.getAll();
      setTasks(data);
      generateLocalPlan(data);
    } catch (e) {
      console.error('Error fetching local tasks:', e);
    } finally {
      setLoading(false);
    }
  };

  const generateLocalPlan = useCallback((taskList: Task[]) => {
    const pending = taskList.filter(t => t.status !== 'completed');
    const sorted = [...pending].sort((a, b) => {
      const pa = a.priority === 'high' ? 0 : a.priority === 'medium' ? 1 : 2;
      const pb = b.priority === 'high' ? 0 : b.priority === 'medium' ? 1 : 2;
      if (pa !== pb) return pa - pb;
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    });
    // Assign suggested times starting from current hour + 30min
    let cursor = addHours(now, 1);
    cursor.setMinutes(0, 0, 0);
    const plan: PlanTask[] = sorted.map(t => {
      const est = estimateDuration(t.title);
      const pt: PlanTask = { ...t, estimatedMinutes: est, suggestedTime: format(cursor, 'h:mm a') };
      cursor = addHours(cursor, Math.ceil(est / 60));
      return pt;
    });
    setPlanTasks(plan);
  }, []);

  const handleGenerateAIPlan = async () => {
    setGenerating(true);
    try {
      const res = await fetch(`${API_URL}/api/ai/daily-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tasks: tasks.filter(t => t.status !== 'completed') }),
      });
      const data = await res.json();
      if (data.plan) setPlanTasks(data.plan.map((t: any) => ({ ...t, estimatedMinutes: estimateDuration(t.title) })));
      else generateLocalPlan(tasks);
    } catch { generateLocalPlan(tasks); }
    setGenerating(false);
  };

  const rescheduleAllOverdue = async () => {
    const overdue = planTasks.filter(t => new Date(t.dueDate) < now && t.status !== 'completed');
    for (const t of overdue) {
      const newDate = addHours(now, 1);
      try {
        taskStore.update(t._id, { dueDate: newDate.toISOString() });
      } catch (e) {
        console.error('Error rescheduling task:', e);
      }
    }
    await fetchTasks();
  };

  const handleMarkDone = async (taskId: string) => {
    setTasks(prev => prev.map(t => t._id === taskId ? { ...t, status: 'completed' } : t));
    setPlanTasks(prev => prev.map(t => t._id === taskId ? { ...t, status: 'completed' } : t));
    try {
      taskStore.update(taskId, { status: 'completed' });
    } catch (e) {
      console.error('Error marking task as completed:', e);
    }
  };

  // Clash detection: 2 tasks whose due times are within 30 min of each other
  const clashes: [PlanTask, PlanTask][] = [];
  for (let i = 0; i < planTasks.length - 1; i++) {
    for (let j = i + 1; j < planTasks.length; j++) {
      const diff = Math.abs(new Date(planTasks[i].dueDate).getTime() - new Date(planTasks[j].dueDate).getTime());
      if (diff < 30 * 60 * 1000 && planTasks[i].status !== 'completed' && planTasks[j].status !== 'completed') {
        clashes.push([planTasks[i], planTasks[j]]);
      }
    }
  }

  // Procrastination: pending > 3 days old
  const procrastinated = planTasks.filter(t => t.status !== 'completed' && differenceInDays(now, new Date(t.dueDate)) > 3);

  // Overdue tasks
  const overdueTasks = planTasks.filter(t => t.status !== 'completed' && new Date(t.dueDate) < now);

  // Drag-and-drop
  const handleDragStart = (id: string) => setDraggedId(id);
  const handleDragOver = (e: React.DragEvent, id: string) => { e.preventDefault(); setDragOverId(id); };
  const handleDrop = () => {
    if (!draggedId || !dragOverId || draggedId === dragOverId) { setDraggedId(null); setDragOverId(null); return; }
    const from = planTasks.findIndex(t => t._id === draggedId);
    const to = planTasks.findIndex(t => t._id === dragOverId);
    const reordered = [...planTasks];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to, 0, moved);
    setPlanTasks(reordered);
    setDraggedId(null); setDragOverId(null);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">AI Daily Planner</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">{format(now, 'EEEE, MMMM d, yyyy')}</p>
        </div>
        <button onClick={handleGenerateAIPlan} disabled={generating}
          className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-4 py-2.5 rounded-xl font-medium text-sm shadow-sm shadow-indigo-500/20 transition-all disabled:opacity-60">
          {generating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
          {generating ? 'Generating Plan...' : 'Generate AI Plan'}
        </button>
      </div>

      {/* Silent Mode Banner */}
      {isSilentMode && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="bg-slate-800 dark:bg-slate-700 text-white rounded-2xl p-4 flex items-center gap-3">
          <span className="text-2xl">🌙</span>
          <div>
            <p className="font-semibold text-sm">Silent Mode Active</p>
            <p className="text-slate-400 text-xs">Notifications are paused during your sleep hours ({sleepStart}:00 – {sleepEnd}:00)</p>
          </div>
        </motion.div>
      )}

      {/* Habit Reminder Strip */}
      {todayHabits.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-800 rounded-2xl p-4">
          <p className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider mb-2">🔔 Habits not done today</p>
          <div className="flex flex-wrap gap-2">
            {todayHabits.map((h, i) => (
              <span key={i} className="bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 text-xs px-3 py-1 rounded-full font-medium">{h}</span>
            ))}
          </div>
        </div>
      )}

      {/* Clash Detection */}
      {clashes.length > 0 && (
        <div className="bg-yellow-50 dark:bg-yellow-500/10 border border-yellow-200 dark:border-yellow-800 rounded-2xl p-4 space-y-2">
          <p className="text-xs font-bold text-yellow-700 dark:text-yellow-400 uppercase tracking-wider flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> Schedule Conflicts Detected</p>
          {clashes.map(([a, b], i) => (
            <p key={i} className="text-sm text-yellow-800 dark:text-yellow-200">⚠️ <strong>"{a.title}"</strong> and <strong>"{b.title}"</strong> overlap within 30 minutes</p>
          ))}
        </div>
      )}

      {/* Procrastination Alerts */}
      {procrastinated.length > 0 && (
        <div className="bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-800 rounded-2xl p-4">
          <p className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Zap className="w-4 h-4" /> Procrastination Alert</p>
          {procrastinated.map(t => (
            <p key={t._id} className="text-sm text-rose-700 dark:text-rose-300">📌 <strong>"{t.title}"</strong> has been pending for {differenceInDays(now, new Date(t.dueDate))} days</p>
          ))}
        </div>
      )}

      {/* Missed Task Recovery */}
      {overdueTasks.length > 0 && (
        <div className="bg-orange-50 dark:bg-orange-500/10 border border-orange-200 dark:border-orange-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-orange-700 dark:text-orange-400 flex items-center gap-2"><Clock className="w-4 h-4" /> {overdueTasks.length} Overdue Task{overdueTasks.length > 1 ? 's' : ''}</p>
            <p className="text-xs text-orange-600 dark:text-orange-400 mt-0.5">Reschedule to get back on track</p>
          </div>
          <button onClick={rescheduleAllOverdue}
            className="flex items-center gap-1.5 bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors">
            <RefreshCw className="w-4 h-4" /> Reschedule All
          </button>
        </div>
      )}

      {/* Main Plan Timeline */}
      <div className="flex gap-5">
        {/* Hour timeline */}
        <div className="w-16 flex-shrink-0 space-y-0 pt-2">
          {HOURS.map(h => (
            <div key={h} className="h-16 flex items-start">
              <span className={cn('text-xs font-medium', h === currentHour ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-400')}>
                {format(new Date().setHours(h, 0, 0, 0), 'h a')}
              </span>
            </div>
          ))}
        </div>

        {/* Task cards */}
        <div className="flex-1 space-y-2.5">
          {loading ? (
            [1,2,3].map(i => <div key={i} className="h-20 bg-slate-100 dark:bg-slate-800 rounded-2xl animate-pulse" />)
          ) : planTasks.length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <Brain className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No tasks for today. Great job staying on top of things! 🎉</p>
            </div>
          ) : planTasks.map(task => {
            const overdue = task.status !== 'completed' && new Date(task.dueDate) < now;
            const isProc = procrastinated.some(p => p._id === task._id);
            const isDragOver = dragOverId === task._id;
            return (
              <motion.div key={task._id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                draggable onDragStart={() => handleDragStart(task._id)} onDragOver={e => handleDragOver(e, task._id)} onDrop={handleDrop} onDragEnd={() => { setDraggedId(null); setDragOverId(null); }}
                className={cn(
                  'p-4 rounded-2xl border flex items-center gap-3 transition-all cursor-grab active:cursor-grabbing select-none',
                  task.status === 'completed' ? 'opacity-50 bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800'
                  : overdue ? 'bg-rose-50/40 dark:bg-rose-950/10 border-rose-200 dark:border-rose-900/30'
                  : 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700',
                  isDragOver && 'border-indigo-500 bg-indigo-50/20 shadow-lg'
                )}>
                <GripVertical className="w-4 h-4 text-slate-300 flex-shrink-0" />

                {/* Complete button */}
                <button onClick={() => handleMarkDone(task._id)}
                  className={cn('w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all',
                    task.status === 'completed' ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500')}>
                  {task.status === 'completed' && <CheckCircle2 className="w-4 h-4" />}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className={cn('font-semibold text-sm', task.status === 'completed' && 'line-through text-slate-400', overdue && 'text-rose-700 dark:text-rose-300')}>
                      {task.title}
                    </p>
                    {isProc && <span className="text-[10px] bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 px-1.5 py-0.5 rounded-full font-bold">Procrastinating</span>}
                    {overdue && <span className="text-[10px] bg-rose-100 dark:bg-rose-500/20 text-rose-600 px-1.5 py-0.5 rounded-full font-bold">Overdue</span>}
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{task.suggestedTime || format(new Date(task.dueDate), 'h:mm a')}</span>
                    <span className="flex items-center gap-1 text-indigo-500"><Zap className="w-3 h-3" />~{formatDur(task.estimatedMinutes)}</span>
                    {task.category && <span>{task.category}</span>}
                  </div>
                </div>

                <div className={cn('px-2.5 py-1 rounded-lg text-xs font-bold uppercase flex-shrink-0',
                  task.priority === 'high' && 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
                  task.priority === 'medium' && 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
                  task.priority === 'low' && 'bg-slate-100 text-slate-500 dark:bg-slate-800',
                )}>
                  {task.priority}
                </div>
              </motion.div>
            );
          })}

          {/* Free Time blocks */}
          {planTasks.filter(t => t.status !== 'completed').length === 0 && (
            <div className="flex items-center gap-3 p-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-800 rounded-2xl">
              <Coffee className="w-5 h-5 text-emerald-600" />
              <div>
                <p className="font-semibold text-emerald-800 dark:text-emerald-300 text-sm">🟢 Free Time — Rest & Recharge</p>
                <p className="text-xs text-emerald-600 dark:text-emerald-400">No pending tasks. Use this time to relax, exercise, or learn something new!</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
