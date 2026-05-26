import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, Check, Target, Calendar, TrendingUp, DollarSign, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import { format, differenceInDays } from 'date-fns';

interface Milestone { title: string; completed: boolean; }
interface Goal {
  id: string;
  title: string;
  description?: string;
  category: string;
  targetDate: string;
  targetValue: number;
  unit: string;
  currentProgress: number;
  milestones: Milestone[];
  completed: boolean;
  color: string;
}

interface ExpenseReminder {
  id: string;
  name: string;
  amount: number;
  dueDay: number; // day of month 1-31
  category: string;
}

const CATEGORIES = ['Work','Health','Personal','Finance','Learning','Fitness'];
const COLORS = ['from-indigo-500 to-purple-600','from-rose-500 to-pink-600','from-emerald-500 to-teal-600','from-amber-500 to-orange-600','from-sky-500 to-blue-600'];

export function GoalsView() {
  const [goals, setGoals] = useState<Goal[]>(() => { try { return JSON.parse(localStorage.getItem('lumina-goals') || '[]'); } catch { return []; } });
  const [expenses, setExpenses] = useState<ExpenseReminder[]>(() => { try { return JSON.parse(localStorage.getItem('lumina-expense-reminders') || '[]'); } catch { return []; } });
  const [activeCategory, setActiveCategory] = useState('All');
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);

  const [newGoal, setNewGoal] = useState({ title: '', description: '', category: 'Personal', targetDate: '', targetValue: 100, unit: '%', color: COLORS[0] });
  const [newExpense, setNewExpense] = useState({ name: '', amount: 0, dueDay: 1, category: 'Finance' });

  useEffect(() => { localStorage.setItem('lumina-goals', JSON.stringify(goals)); }, [goals]);
  useEffect(() => { localStorage.setItem('lumina-expense-reminders', JSON.stringify(expenses)); }, [expenses]);

  const addGoal = () => {
    if (!newGoal.title.trim() || !newGoal.targetDate) return;
    const goal: Goal = { id: Date.now().toString(), ...newGoal, currentProgress: 0, milestones: [], completed: false };
    setGoals(prev => [...prev, goal]);
    setNewGoal({ title: '', description: '', category: 'Personal', targetDate: '', targetValue: 100, unit: '%', color: COLORS[0] });
    setShowAddGoal(false);
  };

  const addExpense = () => {
    if (!newExpense.name.trim() || !newExpense.amount) return;
    setExpenses(prev => [...prev, { id: Date.now().toString(), ...newExpense }]);
    setNewExpense({ name: '', amount: 0, dueDay: 1, category: 'Finance' });
    setShowAddExpense(false);
  };

  const updateProgress = (goalId: string, value: number) => {
    setGoals(prev => prev.map(g => g.id === goalId ? { ...g, currentProgress: Math.min(g.targetValue, value), completed: value >= g.targetValue } : g));
  };

  const toggleMilestone = (goalId: string, idx: number) => {
    setGoals(prev => prev.map(g => g.id === goalId ? { ...g, milestones: g.milestones.map((m, i) => i === idx ? { ...m, completed: !m.completed } : m) } : g));
  };

  const addMilestone = (goalId: string, title: string) => {
    if (!title.trim()) return;
    setGoals(prev => prev.map(g => g.id === goalId ? { ...g, milestones: [...g.milestones, { title, completed: false }] } : g));
  };

  const deleteGoal = (id: string) => { setGoals(prev => prev.filter(g => g.id !== id)); if (selectedGoal?.id === id) setSelectedGoal(null); };
  const deleteExpense = (id: string) => setExpenses(prev => prev.filter(e => e.id !== id));

  const filtered = goals.filter(g => activeCategory === 'All' || g.category === activeCategory);

  // Expense due day helper
  const getDaysUntilDue = (dueDay: number) => {
    const now = new Date();
    let target = new Date(now.getFullYear(), now.getMonth(), dueDay);
    if (target < now) target = new Date(now.getFullYear(), now.getMonth() + 1, dueDay);
    return differenceInDays(target, now);
  };

  const sortedExpenses = [...expenses].sort((a, b) => getDaysUntilDue(a.dueDay) - getDaysUntilDue(b.dueDay));

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Goals & Finance</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm">Track long-term goals and expense reminders</p>
      </div>

      {/* ── Goals Section ── */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-slate-800 dark:text-white flex items-center gap-2"><Target className="w-5 h-5 text-indigo-500" /> My Goals</h2>
          <button onClick={() => setShowAddGoal(true)} className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-xl text-sm font-medium transition-colors">
            <Plus className="w-4 h-4" /> New Goal
          </button>
        </div>

        {/* Category filter */}
        <div className="flex gap-2 flex-wrap mb-4">
          {['All', ...CATEGORIES].map(cat => (
            <button key={cat} onClick={() => setActiveCategory(cat)}
              className={cn('px-3 py-1.5 rounded-full text-xs font-semibold border transition-all',
                activeCategory === cat ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400')}>
              {cat}
            </button>
          ))}
        </div>

        {/* Add Goal form */}
        <AnimatePresence>
          {showAddGoal && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
              className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 mb-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Goal title *" value={newGoal.title} onChange={e => setNewGoal(p => ({ ...p, title: e.target.value }))}
                  className="col-span-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500" />
                <select value={newGoal.category} onChange={e => setNewGoal(p => ({ ...p, category: e.target.value }))}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none">
                  {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
                <input type="date" value={newGoal.targetDate} onChange={e => setNewGoal(p => ({ ...p, targetDate: e.target.value }))}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500" />
                <div className="flex gap-2">
                  <input type="number" placeholder="Target" value={newGoal.targetValue} onChange={e => setNewGoal(p => ({ ...p, targetValue: parseInt(e.target.value) || 1 }))}
                    className="w-20 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none" />
                  <input placeholder="Unit (e.g. books, km, %)" value={newGoal.unit} onChange={e => setNewGoal(p => ({ ...p, unit: e.target.value }))}
                    className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none" />
                </div>
                <div className="flex gap-2 items-center">
                  {COLORS.map(c => (
                    <button key={c} onClick={() => setNewGoal(p => ({ ...p, color: c }))}
                      className={cn('w-7 h-7 rounded-full bg-gradient-to-br transition-all', c, newGoal.color === c && 'ring-2 ring-offset-2 ring-indigo-500')} />
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={addGoal} className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors">Create Goal</button>
                <button onClick={() => setShowAddGoal(false)} className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-xl text-sm font-medium">Cancel</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Goal cards */}
        <div className="space-y-4">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-400">No goals yet. Create one to stay motivated!</div>
          ) : filtered.map(goal => {
            const pct = Math.min(100, Math.round((goal.currentProgress / goal.targetValue) * 100));
            const daysLeft = goal.targetDate ? differenceInDays(new Date(goal.targetDate), new Date()) : null;
            const milestonePct = goal.milestones.length > 0 ? Math.round((goal.milestones.filter(m => m.completed).length / goal.milestones.length) * 100) : 0;
            return (
              <motion.div key={goal.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                {/* Gradient header */}
                <div className={cn('h-2 bg-gradient-to-r', goal.color)} />
                <div className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className={cn('font-bold text-slate-900 dark:text-white', goal.completed && 'line-through text-slate-400')}>{goal.title}</h3>
                        {goal.completed && <span className="text-lg">🎉</span>}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                        <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">{goal.category}</span>
                        {daysLeft !== null && <span className={cn(daysLeft < 7 ? 'text-rose-500' : 'text-slate-400')}>{daysLeft > 0 ? `${daysLeft}d left` : 'Overdue'}</span>}
                        {goal.targetDate && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{format(new Date(goal.targetDate), 'MMM d, yyyy')}</span>}
                      </div>
                    </div>
                    <button onClick={() => setSelectedGoal(selectedGoal?.id === goal.id ? null : goal)} className="text-indigo-600 dark:text-indigo-400 text-xs font-medium hover:underline">
                      {selectedGoal?.id === goal.id ? 'Close' : 'Details'}
                    </button>
                    <button onClick={() => deleteGoal(goal.id)} className="ml-2 p-1.5 text-slate-400 hover:text-rose-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                  </div>

                  {/* Progress */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>{goal.currentProgress} / {goal.targetValue} {goal.unit}</span>
                      <span className="font-bold text-indigo-600">{pct}%</span>
                    </div>
                    <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: 'easeOut' }}
                        className={cn('h-full rounded-full bg-gradient-to-r', goal.color)} />
                    </div>
                  </div>

                  {/* Editable progress */}
                  <div className="mt-3 flex items-center gap-2">
                    <input type="range" min={0} max={goal.targetValue} value={goal.currentProgress}
                      onChange={e => updateProgress(goal.id, parseInt(e.target.value))}
                      className="flex-1 h-1.5 accent-indigo-600" />
                    <input type="number" min={0} max={goal.targetValue} value={goal.currentProgress}
                      onChange={e => updateProgress(goal.id, parseInt(e.target.value) || 0)}
                      className="w-16 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-center text-slate-900 dark:text-white outline-none" />
                  </div>

                  {/* Milestones */}
                  <AnimatePresence>
                    {selectedGoal?.id === goal.id && (
                      <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Milestones</p>
                        {goal.milestones.map((m, i) => (
                          <div key={i} className="flex items-center gap-2 cursor-pointer" onClick={() => toggleMilestone(goal.id, i)}>
                            <div className={cn('w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0',
                              m.completed ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-700')}>
                              {m.completed && <Check className="w-3 h-3" />}
                            </div>
                            <span className={cn('text-sm', m.completed ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-300')}>{m.title}</span>
                          </div>
                        ))}
                        <form onSubmit={e => { e.preventDefault(); const input = (e.currentTarget.elements[0] as HTMLInputElement); addMilestone(goal.id, input.value); input.value = ''; }}
                          className="flex gap-2 mt-2">
                          <input placeholder="Add milestone..." className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs outline-none text-slate-900 dark:text-white focus:border-indigo-500" />
                          <button type="submit" className="p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700"><Plus className="w-3.5 h-3.5" /></button>
                        </form>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* ── Expense Reminders ── */}
      <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><DollarSign className="w-5 h-5 text-emerald-500" /> Expense Reminders</h2>
          <button onClick={() => setShowAddExpense(true)} className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-sm font-medium transition-colors">
            <Plus className="w-4 h-4" /> Add Bill
          </button>
        </div>

        <AnimatePresence>
          {showAddExpense && (
            <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden border-b border-slate-100 dark:border-slate-800">
              <div className="p-4 space-y-3">
                <input placeholder="Bill name (e.g. Electricity, Rent)" value={newExpense.name} onChange={e => setNewExpense(p => ({ ...p, name: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500" />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Amount (₹)</label>
                    <input type="number" placeholder="0.00" value={newExpense.amount || ''} onChange={e => setNewExpense(p => ({ ...p, amount: parseFloat(e.target.value) || 0 }))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Due day of month</label>
                    <input type="number" min={1} max={31} placeholder="1-31" value={newExpense.dueDay} onChange={e => setNewExpense(p => ({ ...p, dueDay: parseInt(e.target.value) || 1 }))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Category</label>
                  <select value={newExpense.category} onChange={e => setNewExpense(p => ({ ...p, category: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none">
                    {['Finance','Housing','Utilities','Insurance','Subscriptions','Other'].map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="flex gap-2">
                  <button onClick={addExpense} className="flex-1 bg-emerald-600 text-white py-3 rounded-xl text-sm font-bold hover:bg-emerald-700 transition-colors">✅ Add Reminder</button>
                  <button onClick={() => setShowAddExpense(false)} className="px-4 py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-medium">Cancel</button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {sortedExpenses.length === 0 ? (
          <div className="p-8 text-center text-slate-400">No expense reminders. Add your monthly bills!</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {sortedExpenses.map(exp => {
              const daysLeft = getDaysUntilDue(exp.dueDay);
              const overdue = daysLeft < 0;
              const urgent = daysLeft >= 0 && daysLeft <= 3;
              return (
                <div key={exp.id} className={cn('flex items-center justify-between p-4', overdue && 'bg-rose-50/30 dark:bg-rose-500/5')}>
                  <div className="flex items-center gap-3">
                    <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center text-lg', overdue ? 'bg-rose-100 dark:bg-rose-500/20' : urgent ? 'bg-amber-100 dark:bg-amber-500/20' : 'bg-emerald-100 dark:bg-emerald-500/20')}>
                      💳
                    </div>
                    <div>
                      <p className="font-medium text-sm text-slate-900 dark:text-white">{exp.name}</p>
                      <p className="text-xs text-slate-500">{exp.category} · Due on day {exp.dueDay}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-bold text-slate-900 dark:text-white text-sm">₹{exp.amount.toLocaleString()}</p>
                      <p className={cn('text-xs font-semibold', overdue ? 'text-rose-500' : urgent ? 'text-amber-500' : 'text-emerald-500')}>
                        {overdue ? 'Overdue!' : daysLeft === 0 ? 'Due today!' : `${daysLeft}d left`}
                      </p>
                    </div>
                    {(overdue || urgent) && <AlertCircle className={cn('w-5 h-5', overdue ? 'text-rose-500' : 'text-amber-500')} />}
                    <button onClick={() => deleteExpense(exp.id)} className="p-1.5 text-slate-400 hover:text-rose-500"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
