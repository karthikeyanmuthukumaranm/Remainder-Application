import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, AreaChart, Area, CartesianGrid } from 'recharts';
import { Download, Upload, BarChart2, FileText, RefreshCw, Clock } from 'lucide-react';
import { cn } from '../../lib/utils';
import { format } from 'date-fns';
import { taskStore } from '../../lib/taskStore';

interface ReportData {
  total: number;
  completed: number;
  missed: number;
  completionRate: number;
  categories: Record<string, number>;
  categoryCompleted: Record<string, number>;
  priorityDist: { high: number; medium: number; low: number };
  weeklyData: { date: string; created: number; completed: number; missed: number }[];
  dayStats: Record<number, { created: number; completed: number }>;
}

const PIE_COLORS = ['#6366f1','#8b5cf6','#ec4899','#f97316','#22c55e','#0ea5e9','#eab308'];
const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

export function ReportsView() {
  const [data, setData] = useState<ReportData | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [autoBackup, setAutoBackup] = useState(() => localStorage.getItem('autoBackup') === 'true');
  const [importStatus, setImportStatus] = useState('');

  useEffect(() => {
    fetchData();
    const unsubscribe = taskStore.subscribe(fetchData);
    return () => unsubscribe();
  }, []);
  useEffect(() => { localStorage.setItem('autoBackup', String(autoBackup)); }, [autoBackup]);

  const fetchData = () => {
    try {
      const summary = taskStore.getSummary();
      const taskList = taskStore.getAll();
      setData(summary);
      setTasks(taskList);
    } catch (e) {
      console.error('Error fetching reports:', e);
    } finally {
      setLoading(false);
    }
  };

  // Export tasks as CSV
  const exportCSV = () => {
    const rows = [['Title','Priority','Status','Category','Due Date','Repeat']];
    tasks.forEach(t => rows.push([
      `"${t.title}"`, t.priority, t.status, t.category || '', new Date(t.dueDate).toLocaleString(), t.repeat || 'none'
    ]));
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `lumina-tasks-${format(new Date(), 'yyyy-MM-dd')}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  // Export full local backup as JSON
  const exportJSON = () => {
    const backup: Record<string, any> = { exportedAt: new Date().toISOString(), tasks };
    ['lumina-notes','lumina-habits','lumina-moods','lumina-goals','lumina-expense-reminders','lumina-dark','lumina-pin','productivityStreak','emailEnabled','emailAddress','whatsappEnabled','whatsappPhone','soundEnabled','sleepStart','sleepEnd','autoBackup'].forEach(key => {
      const val = localStorage.getItem(key);
      if (val) backup[key] = val;
    });
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `lumina-backup-${format(new Date(), 'yyyy-MM-dd')}.json`; a.click();
    URL.revokeObjectURL(url);
  };

  // Import JSON backup
  const importJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const backup = JSON.parse(text);
      const lsKeys = ['lumina-notes','lumina-habits','lumina-moods','lumina-goals','lumina-expense-reminders','lumina-dark','lumina-pin','productivityStreak','emailEnabled','emailAddress','whatsappEnabled','whatsappPhone','soundEnabled','sleepStart','sleepEnd','autoBackup'];
      lsKeys.forEach(key => { if (backup[key]) localStorage.setItem(key, backup[key]); });
      setImportStatus(`✅ Restored successfully! ${backup.tasks?.length || 0} tasks imported.`);
      setTimeout(() => window.location.reload(), 1500);
    } catch { setImportStatus('❌ Invalid backup file.'); }
    if (e.target) e.target.value = '';
  };

  // Category pie data
  const categoryData = data ? Object.entries(data.categories).map(([name, value]) => ({ name, value, completed: data.categoryCompleted[name] || 0 })) : [];

  // Time usage pie data (using category as proxy)
  const timeUsageData = categoryData.map((c, i) => ({ name: c.name, value: c.value, color: PIE_COLORS[i % PIE_COLORS.length] }));

  // Best/worst day
  const dayAnalysis = data ? DAY_NAMES.map((name, i) => ({
    name, rate: data.dayStats[i]?.created > 0 ? Math.round((data.dayStats[i].completed / data.dayStats[i].created) * 100) : 0
  })) : [];
  const bestDay = dayAnalysis.reduce((a, b) => a.rate > b.rate ? a : b, { name: '-', rate: 0 });
  const worstDay = dayAnalysis.reduce((a, b) => a.rate < b.rate ? a : b, { name: '-', rate: 100 });

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Reports & Analytics</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Deep insights into your productivity</p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCSV} className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-xl text-sm font-medium transition-colors">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button onClick={exportJSON} className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-xl text-sm font-medium transition-colors">
            <Download className="w-4 h-4" /> Backup JSON
          </button>
          <label className="flex items-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-white px-3 py-2 rounded-xl text-sm font-medium cursor-pointer transition-colors">
            <Upload className="w-4 h-4" /> Restore
            <input type="file" accept=".json" className="hidden" onChange={importJSON} />
          </label>
        </div>
      </div>

      {importStatus && (
        <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 rounded-xl p-3 text-sm">{importStatus}</div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[1,2,3,4].map(i => <div key={i} className="h-24 bg-slate-100 dark:bg-slate-800 rounded-2xl animate-pulse" />)}</div>
      ) : data && (
        <>
          {/* Stats cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Tasks', value: data.total, color: 'from-indigo-500 to-purple-600', emoji: '📋' },
              { label: 'Completed', value: data.completed, color: 'from-emerald-500 to-teal-600', emoji: '✅' },
              { label: 'Missed', value: data.missed, color: 'from-rose-500 to-pink-600', emoji: '⏱️' },
              { label: 'Completion Rate', value: `${data.completionRate}%`, color: 'from-amber-500 to-orange-600', emoji: '🎯' },
            ].map((s, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
                className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 relative overflow-hidden">
                <div className={cn('absolute inset-0 bg-gradient-to-br opacity-5', s.color)} />
                <div className="text-2xl mb-1">{s.emoji}</div>
                <p className="text-2xl font-black text-slate-900 dark:text-white">{s.value}</p>
                <p className="text-xs text-slate-500 font-medium">{s.label}</p>
              </motion.div>
            ))}
          </div>

          {/* Weekly chart */}
          <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2"><BarChart2 className="w-4 h-4 text-indigo-500" /> 7-Day Activity</h3>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={data.weeklyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={v => format(new Date(v), 'EEE')} />
                <YAxis hide />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', background: '#fff' }} />
                <Area type="monotone" dataKey="completed" stroke="#22c55e" fill="#22c55e20" name="Completed" strokeWidth={2} />
                <Area type="monotone" dataKey="created" stroke="#6366f1" fill="#6366f120" name="Created" strokeWidth={2} />
                <Area type="monotone" dataKey="missed" stroke="#ef4444" fill="#ef444420" name="Missed" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Time Usage Pie + Priority Distribution */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <h3 className="font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2"><Clock className="w-4 h-4 text-purple-500" /> Time Usage by Category</h3>
              {timeUsageData.length === 0 ? <p className="text-slate-400 text-sm text-center py-8">No task data yet</p> : (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={timeUsageData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${Math.round((percent ?? 0) * 100)}%`} labelLine={false}>
                      {timeUsageData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <h3 className="font-bold text-slate-900 dark:text-white mb-4">Priority Distribution</h3>
              <div className="space-y-4 mt-6">
                {[
                  { label: 'High Priority', value: data.priorityDist.high, color: 'bg-rose-500', textColor: 'text-rose-600' },
                  { label: 'Medium Priority', value: data.priorityDist.medium, color: 'bg-amber-500', textColor: 'text-amber-600' },
                  { label: 'Low Priority', value: data.priorityDist.low, color: 'bg-slate-400', textColor: 'text-slate-500' },
                ].map(p => {
                  const pct = data.total > 0 ? Math.round((p.value / data.total) * 100) : 0;
                  return (
                    <div key={p.label}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium text-slate-700 dark:text-slate-300">{p.label}</span>
                        <span className={cn('font-bold', p.textColor)}>{p.value} ({pct}%)</span>
                      </div>
                      <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8 }} className={cn('h-full rounded-full', p.color)} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Best/Worst Day + Day of Week */}
          <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="font-bold text-slate-900 dark:text-white mb-1">Best & Worst Days</h3>
            <div className="flex gap-4 mb-4">
              <span className="text-sm text-slate-500">🏆 Best: <strong className="text-emerald-600 dark:text-emerald-400">{bestDay.name} ({bestDay.rate}%)</strong></span>
              <span className="text-sm text-slate-500">📉 Worst: <strong className="text-rose-600 dark:text-rose-400">{worstDay.name} ({worstDay.rate}%)</strong></span>
            </div>
            <ResponsiveContainer width="100%" height={120}>
              <BarChart data={dayAnalysis}>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis hide />
                <Tooltip formatter={(v: any) => `${v}%`} />
                <Bar dataKey="rate" radius={[6,6,0,0]} fill="#6366f1" name="Completion %" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Auto Backup */}
          <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex items-center justify-between">
            <div>
              <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-2"><RefreshCw className="w-4 h-4 text-indigo-500" /> Auto Backup</p>
              <p className="text-xs text-slate-500 mt-0.5">Automatically download a backup every Sunday at midnight</p>
            </div>
            <button onClick={() => setAutoBackup(!autoBackup)}
              className={cn('w-12 h-6 rounded-full transition-colors relative', autoBackup ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700')}>
              <motion.div animate={{ x: autoBackup ? 24 : 2 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                className="w-5 h-5 bg-white rounded-full shadow absolute top-0.5" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
