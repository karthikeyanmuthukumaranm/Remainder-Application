import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Target, CheckCircle2, AlertCircle, Clock, Plus, Zap, TrendingUp, Flame } from 'lucide-react';
import { startOfWeek, addDays, isSameDay, format, isToday } from 'date-fns';
import { getGreeting, getGreetingEmoji, playAlarmSound } from '../../lib/utils';
import { PomodoroTimer } from '../productivity/PomodoroTimer';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { cn } from '../../lib/utils';
import { taskStore } from '../../lib/taskStore';
import { toast } from '../../lib/toast';

export function Dashboard() {
  const [tasks, setTasks] = useState(taskStore.getAll());
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickAddTitle, setQuickAddTitle] = useState('');
  const [userName] = useState(() => localStorage.getItem('lumina-username') || 'there');
  const streak = parseInt(localStorage.getItem('productivityStreak') || '0');

  useEffect(() => {
    taskStore.markMissed();
    setTasks(taskStore.getAll());
    const unsubscribe = taskStore.subscribe(() => {
      setTasks(taskStore.getAll());
    });
    return () => unsubscribe();
  }, []);

  const handleQuickAdd = () => {
    if (!quickAddTitle.trim()) return;
    const nextHour = new Date();
    nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0);
    const created = taskStore.create({
      title: quickAddTitle.trim(),
      dueDate: nextHour.toISOString(),
      priority: 'medium',
      status: 'pending',
      subtasks: [],
      repeat: 'none',
      reminderIntervals: ['15 min'],
    });
    setTasks(taskStore.getAll());
    setQuickAddTitle('');
    setIsQuickAddOpen(false);
    playAlarmSound('chime', 0.3);
    toast.success(`🎯 "${created.title}" added!`);
  };

  const handleCompleteTask = (taskId: string) => {
    const t = taskStore.getById(taskId);
    taskStore.update(taskId, { status: 'completed' });
    setTasks(taskStore.getAll());
    playAlarmSound('chime', 0.4);
    toast.success(`✅ "${t?.title}" completed! 🎉`);
  };

  const now = new Date();
  const todayTasks = tasks.filter(t => t.status !== 'completed' && isToday(new Date(t.dueDate)));
  const completedTasks = tasks.filter(t => t.status === 'completed');
  const pendingTasks = tasks.filter(t => t.status === 'pending' && new Date(t.dueDate) >= now);
  const missedTasks = tasks.filter(t => t.status === 'missed' || (t.status === 'pending' && new Date(t.dueDate) < now));
  const todayCompleted = completedTasks.filter(t => isToday(new Date(t.dueDate))).length;
  const todayTotal = todayTasks.length + todayCompleted;
  const todayProgress = todayTotal === 0 ? 0 : Math.round((todayCompleted / todayTotal) * 100);

  const startOfThisWeek = startOfWeek(now, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }).map((_, i) => addDays(startOfThisWeek, i));
  const weeklyData = weekDays.map(day => ({
    name: format(day, 'EEE'),
    tasks: tasks.filter(t => isSameDay(new Date(t.dueDate), day)).length,
    completed: tasks.filter(t => isSameDay(new Date(t.dueDate), day) && t.status === 'completed').length,
  }));

  const stats = [
    { title: "Today's Tasks", value: todayTasks.length, icon: Target, color: 'text-indigo-500', bg: 'bg-indigo-50 dark:bg-indigo-500/10', border: 'border-indigo-100 dark:border-indigo-900/30' },
    { title: 'Completed', value: completedTasks.length, icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-500/10', border: 'border-emerald-100 dark:border-emerald-900/30' },
    { title: 'Pending', value: pendingTasks.length, icon: Clock, color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-500/10', border: 'border-amber-100 dark:border-amber-900/30' },
    { title: 'Missed', value: missedTasks.length, icon: AlertCircle, color: 'text-rose-500', bg: 'bg-rose-50 dark:bg-rose-500/10', border: 'border-rose-100 dark:border-rose-900/30' },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            {getGreetingEmoji()} {getGreeting()}, {userName}!
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5 text-sm">
            {format(now, 'EEEE, MMMM d')} · {todayTasks.length > 0 ? `${todayTasks.length} task${todayTasks.length > 1 ? 's' : ''} today` : 'All clear today!'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {streak > 0 && (
            <div className="flex items-center gap-1.5 bg-gradient-to-r from-orange-500 to-red-500 text-white px-3 py-1.5 rounded-full text-sm font-bold shadow-sm">
              <Flame className="w-4 h-4" /> {streak}d
            </div>
          )}
          <button onClick={() => setIsQuickAddOpen(!isQuickAddOpen)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-1.5 shadow-sm transition-all">
            <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Quick Add</span>
          </button>
        </div>
      </div>

      {/* Quick Add */}
      {isQuickAddOpen && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-900/80 rounded-2xl border border-indigo-200 dark:border-indigo-800 p-4 shadow-md flex items-center gap-3">
          <Zap className="w-4 h-4 text-indigo-500 flex-shrink-0" />
          <input type="text" placeholder="Quick add a task... (press Enter)" value={quickAddTitle}
            onChange={e => setQuickAddTitle(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleQuickAdd(); if (e.key === 'Escape') setIsQuickAddOpen(false); }}
            autoFocus
            className="flex-1 bg-transparent text-slate-900 dark:text-white outline-none placeholder-slate-400 text-sm" />
          <button onClick={handleQuickAdd}
            className="text-sm bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg transition-colors font-medium">Add</button>
        </motion.div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {stats.map((stat, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
            className={cn('bg-white dark:bg-slate-900/80 p-4 sm:p-5 rounded-2xl border shadow-sm', stat.border)}>
            <div className="flex items-center justify-between mb-3">
              <div className={cn('p-2 rounded-xl', stat.bg)}>
                <stat.icon className={cn('w-4 h-4', stat.color)} />
              </div>
              {i === 0 && todayProgress > 0 && <span className="text-xs font-bold text-emerald-500">{todayProgress}%</span>}
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{stat.value}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">{stat.title}</p>
          </motion.div>
        ))}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        {/* Weekly Chart */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="lg:col-span-2 bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-indigo-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Weekly Activity</h2>
            </div>
            <span className="text-xs text-slate-400">{format(startOfThisWeek, 'MMM d')} – {format(addDays(startOfThisWeek, 6), 'MMM d')}</span>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={weeklyData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
              <defs>
                <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.1} />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} allowDecimals={false} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '10px', color: '#f8fafc', fontSize: '12px' }} />
              <Area type="monotone" dataKey="tasks" name="Total" stroke="#6366f1" strokeWidth={2} fill="url(#colorTotal)" />
              <Area type="monotone" dataKey="completed" name="Done" stroke="#10b981" strokeWidth={2} fill="url(#colorCompleted)" />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        <PomodoroTimer />
      </div>

      {/* Today's Focus */}
      {todayTasks.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
          className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-indigo-500" /> Today's Focus
            </h2>
            <span className="text-xs text-slate-400">{todayCompleted}/{todayTotal} done</span>
          </div>
          <div className="space-y-2.5">
            {todayTasks.slice(0, 5).map(task => (
              <div key={task._id} className="flex items-center gap-3 group">
                <button onClick={() => handleCompleteTask(task._id)}
                  className="w-5 h-5 rounded-full border-2 border-slate-300 dark:border-slate-600 hover:border-indigo-500 flex items-center justify-center transition-all text-transparent hover:bg-indigo-50 hover:text-indigo-500 flex-shrink-0">
                  <CheckCircle2 className="w-3 h-3" />
                </button>
                <span className="flex-1 text-sm text-slate-700 dark:text-slate-300 truncate">{task.title}</span>
                <span className="text-xs text-slate-400 flex-shrink-0">{format(new Date(task.dueDate), 'h:mm a')}</span>
                <div className={cn('w-2 h-2 rounded-full flex-shrink-0',
                  task.priority === 'high' ? 'bg-rose-500' : task.priority === 'medium' ? 'bg-amber-500' : 'bg-slate-300')} />
              </div>
            ))}
            {todayTasks.length > 5 && <p className="text-xs text-slate-400 pl-8">+{todayTasks.length - 5} more tasks today</p>}
          </div>
        </motion.div>
      )}

      {/* Empty state */}
      {tasks.length === 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="text-center py-16 bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800">
          <div className="text-6xl mb-4">🚀</div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Ready to be productive?</h3>
          <p className="text-slate-500 text-sm mb-5">Add your first task to get started!</p>
          <button onClick={() => setIsQuickAddOpen(true)}
            className="bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-medium text-sm hover:bg-indigo-700 transition-colors">
            + Add First Task
          </button>
        </motion.div>
      )}
    </div>
  );
}
