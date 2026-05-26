import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  TrendingUp, Target, CheckCircle2, AlertCircle, 
  Flame, Award, BarChart2, PieChart as PieChartIcon,
  Clock, Zap
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, AreaChart, Area
} from 'recharts';
import { taskStore } from '../../lib/taskStore';

const PRIORITY_COLORS = ['#ef4444', '#f59e0b', '#6366f1'];

interface Stats {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  missedTasks: number;
  todayTasks: number;
  todayCompleted: number;
  completionRate: number;
  weeklyData: { day: string; completed: number; total: number }[];
  priorityBreakdown: { high: number; medium: number; low: number };
}

export function AnalyticsView() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [insights, setInsights] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
    const unsubscribe = taskStore.subscribe(fetchData);
    return () => unsubscribe();
  }, []);

  const fetchData = () => {
    try {
      const tasks = taskStore.getAll();
      const summary = taskStore.getSummary();
      
      const now = new Date();
      const todayStr = now.toDateString();
      const todayTasks = tasks.filter(t => new Date(t.dueDate).toDateString() === todayStr);
      const todayCompleted = todayTasks.filter(t => t.status === 'completed').length;
      
      // Calculate weeklyData
      const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const weeklyData = Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        const dayName = daysOfWeek[d.getDay()];
        const startOfDay = new Date(d); startOfDay.setHours(0,0,0,0);
        const endOfDay = new Date(d); endOfDay.setHours(23,59,59,999);
        
        const dayTasks = tasks.filter(t => {
          const td = new Date(t.createdAt);
          return td >= startOfDay && td <= endOfDay;
        });
        return {
          day: dayName,
          completed: dayTasks.filter(t => t.status === 'completed').length,
          total: dayTasks.length
        };
      });

      const statsData: Stats = {
        totalTasks: summary.total,
        completedTasks: summary.completed,
        pendingTasks: summary.pending,
        missedTasks: summary.missed,
        todayTasks: todayTasks.length,
        todayCompleted: todayCompleted,
        completionRate: summary.completionRate,
        weeklyData,
        priorityBreakdown: {
          high: summary.priorityDist.high,
          medium: summary.priorityDist.medium,
          low: summary.priorityDist.low,
        }
      };

      // Generate client-side productivity insights
      const clientInsights: string[] = [];
      if (summary.total > 0) {
        if (summary.completionRate >= 75) {
          clientInsights.push("🌟 Exceptional job! Your task completion rate is outstanding. Keep up this momentum!");
        } else if (summary.completionRate < 40) {
          clientInsights.push("⚠️ Your task completion rate is a bit low. Consider breaking tasks into smaller subtasks to build momentum.");
        }
        
        if (todayTasks.length > 0) {
          const pendingToday = todayTasks.filter(t => t.status === 'pending').length;
          if (pendingToday > 0) {
            clientInsights.push(`📅 You have ${pendingToday} pending tasks scheduled for today. Focus on completing high priority items first.`);
          } else {
            clientInsights.push("🎉 Amazing! You have completed all of today's scheduled tasks.");
          }
        }
        
        const streak = parseInt(localStorage.getItem('productivityStreak') || '0');
        if (streak > 0) {
          clientInsights.push(`🔥 You are on a ${streak}-day productivity streak! Complete at least one task daily to keep the fire burning.`);
        }
        
        if (summary.missed > 0) {
          clientInsights.push("⏰ You have some missed deadlines. Try adding reminders to your tasks or scheduling them earlier in the day.");
        }
        
        const highPriorityCount = summary.priorityDist.high;
        if (highPriorityCount > 2) {
          clientInsights.push(`⚡ You have ${highPriorityCount} high-priority tasks. Prioritizing these early in the morning can reduce stress.`);
        }
      }

      setStats(statsData);
      setInsights(clientInsights);
    } catch (e) {
      console.error('Error generating analytics:', e);
    } finally {
      setLoading(false);
    }
  };

  // Mock streak from localStorage
  const streak = parseInt(localStorage.getItem('productivityStreak') || '0');

  const priorityData = stats ? [
    { name: 'High', value: stats.priorityBreakdown.high, color: '#ef4444' },
    { name: 'Medium', value: stats.priorityBreakdown.medium, color: '#f59e0b' },
    { name: 'Low', value: stats.priorityBreakdown.low, color: '#6366f1' },
  ].filter(d => d.value > 0) : [];

  const statCards = [
    { label: 'Total Tasks', value: stats?.totalTasks ?? 0, icon: Target, color: 'text-indigo-500', bg: 'bg-indigo-50 dark:bg-indigo-500/10' },
    { label: 'Completed', value: stats?.completedTasks ?? 0, icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-500/10' },
    { label: 'Pending', value: stats?.pendingTasks ?? 0, icon: Clock, color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-500/10' },
    { label: 'Missed', value: stats?.missedTasks ?? 0, icon: AlertCircle, color: 'text-rose-500', bg: 'bg-rose-50 dark:bg-rose-500/10' },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Analytics</h1>
          <p className="text-slate-500 dark:text-slate-400">Your productivity insights & performance</p>
        </div>
        <div className="flex items-center gap-2 bg-gradient-to-r from-orange-500 to-red-500 text-white px-4 py-2 rounded-2xl">
          <span className="fire-flicker text-lg">🔥</span>
          <span className="font-bold">{streak} day streak</span>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="bg-white dark:bg-slate-900/80 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm"
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">{card.label}</p>
              <div className={`p-2 rounded-xl ${card.bg}`}>
                <card.icon className={`w-4 h-4 ${card.color}`} />
              </div>
            </div>
            <p className="text-3xl font-black text-slate-900 dark:text-white">
              {loading ? <span className="shimmer inline-block w-12 h-8 rounded" /> : card.value}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Completion Rate + Streak */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-gradient-to-br from-indigo-600 to-purple-600 p-6 rounded-2xl text-white relative overflow-hidden"
        >
          <div className="absolute -top-4 -right-4 w-24 h-24 bg-white/10 rounded-full" />
          <div className="absolute -bottom-6 -left-4 w-32 h-32 bg-white/5 rounded-full" />
          <div className="relative">
            <p className="text-indigo-200 text-sm font-medium">Completion Rate</p>
            <p className="text-5xl font-black mt-1">{stats?.completionRate ?? 0}%</p>
            <p className="text-indigo-200 text-xs mt-2">of all your tasks</p>
            <div className="mt-4 bg-white/20 rounded-full h-2">
              <div 
                className="bg-white rounded-full h-2 transition-all duration-1000"
                style={{ width: `${stats?.completionRate ?? 0}%` }}
              />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="bg-gradient-to-br from-amber-500 to-orange-500 p-6 rounded-2xl text-white relative overflow-hidden"
        >
          <div className="absolute -top-4 -right-4 w-24 h-24 bg-white/10 rounded-full" />
          <div className="relative">
            <p className="text-amber-100 text-sm font-medium">Today's Progress</p>
            <p className="text-5xl font-black mt-1">{stats?.todayCompleted ?? 0}/{stats?.todayTasks ?? 0}</p>
            <p className="text-amber-100 text-xs mt-2">tasks completed today</p>
            <div className="mt-4 bg-white/20 rounded-full h-2">
              <div 
                className="bg-white rounded-full h-2 transition-all duration-1000"
                style={{ width: `${stats && stats.todayTasks > 0 ? Math.round((stats.todayCompleted / stats.todayTasks) * 100) : 0}%` }}
              />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-gradient-to-br from-emerald-500 to-teal-500 p-6 rounded-2xl text-white relative overflow-hidden"
        >
          <div className="absolute -top-4 -right-4 w-24 h-24 bg-white/10 rounded-full" />
          <div className="relative flex flex-col justify-between h-full">
            <div>
              <p className="text-emerald-100 text-sm font-medium">Productivity Score</p>
              <p className="text-5xl font-black mt-1">
                {stats ? Math.min(100, Math.round(stats.completionRate * 0.7 + (streak * 3))) : 0}
              </p>
              <p className="text-emerald-100 text-xs mt-2">out of 100</p>
            </div>
            <div className="flex gap-1 mt-4">
              {[1,2,3,4,5].map(star => (
                <Award key={star} className={`w-4 h-4 ${star <= Math.ceil((stats?.completionRate ?? 0) / 20) ? 'text-yellow-300' : 'text-white/30'}`} />
              ))}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weekly bar chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
          className="lg:col-span-2 bg-white dark:bg-slate-900/80 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm"
        >
          <div className="flex items-center gap-2 mb-6">
            <BarChart2 className="w-5 h-5 text-indigo-500" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Weekly Overview</h2>
          </div>
          {loading ? (
            <div className="h-56 flex items-center justify-center text-slate-400">Loading chart...</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={stats?.weeklyData ?? []} margin={{ top: 5, right: 5, left: -25, bottom: 0 }} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.15} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', color: '#f8fafc', fontSize: '12px' }}
                />
                <Bar dataKey="total" name="Total" fill="#e2e8f0" radius={[4, 4, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
          <div className="flex gap-4 mt-2 justify-center">
            <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-3 h-3 rounded-sm bg-slate-200 dark:bg-slate-700 inline-block" />Total</span>
            <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-3 h-3 rounded-sm bg-indigo-500 inline-block" />Completed</span>
          </div>
        </motion.div>

        {/* Priority pie chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="bg-white dark:bg-slate-900/80 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm"
        >
          <div className="flex items-center gap-2 mb-6">
            <PieChartIcon className="w-5 h-5 text-indigo-500" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">By Priority</h2>
          </div>
          {loading || priorityData.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-slate-400 text-sm">
              {loading ? 'Loading...' : 'No active tasks'}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={priorityData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={72}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {priorityData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} stroke="transparent" />
                  ))}
                </Pie>
                <Legend 
                  iconType="circle" 
                  iconSize={8}
                  formatter={(value) => <span style={{ color: '#94a3b8', fontSize: '12px' }}>{value}</span>}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f8fafc', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </motion.div>
      </div>

      {/* AI Insights */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.55 }}
        className="bg-white dark:bg-slate-900/80 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm"
      >
        <div className="flex items-center gap-2 mb-5">
          <Zap className="w-5 h-5 text-indigo-500" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Productivity Insights</h2>
        </div>
        <div className="space-y-3">
          {loading ? (
            <div className="text-slate-400 text-sm">Generating insights...</div>
          ) : insights.length > 0 ? (
            insights.map((insight, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -15 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.6 + i * 0.1 }}
                className="flex items-start gap-3 p-4 bg-indigo-50/50 dark:bg-indigo-500/5 rounded-xl border border-indigo-100 dark:border-indigo-900/30"
              >
                <TrendingUp className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-slate-700 dark:text-slate-300">{insight}</p>
              </motion.div>
            ))
          ) : (
            <p className="text-slate-400 text-sm">🎯 Start adding tasks to get AI-powered productivity insights!</p>
          )}
        </div>
      </motion.div>
    </div>
  );
}
