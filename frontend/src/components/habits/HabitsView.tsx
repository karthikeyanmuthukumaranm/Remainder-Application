import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, Check, Flame, Droplets, Activity, Eye, Wind, Sparkles, Loader2 } from 'lucide-react';
import { cn, API_URL } from '../../lib/utils';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { format, subDays } from 'date-fns';
import { toast } from '../../lib/toast';

interface Habit {
  id: string;
  name: string;
  emoji: string;
  color: string;
  frequency: 'daily' | 'weekly';
  completedDates: string[];
  streak: number;
}

interface MoodEntry { date: string; mood: number; }

const MOOD_EMOJIS = ['😢','😟','😐','🙂','😄'];
const MOOD_LABELS = ['Sad','Down','Neutral','Good','Great'];
const MOOD_COLORS = ['#ef4444','#f97316','#eab308','#22c55e','#10b981'];

const HEALTH_REMINDERS = [
  { id: 'water', icon: Droplets, label: 'Drink Water', desc: 'Every 2 hours', color: 'text-blue-500 bg-blue-50 dark:bg-blue-500/10' },
  { id: 'stretch', icon: Activity, label: 'Stretch', desc: 'Every 90 mins', color: 'text-purple-500 bg-purple-50 dark:bg-purple-500/10' },
  { id: 'walk', icon: Wind, label: '10-min Walk', desc: 'Twice a day', color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-500/10' },
  { id: 'eyes', icon: Eye, label: 'Eye Rest', desc: '20-20-20 rule', color: 'text-amber-500 bg-amber-50 dark:bg-amber-500/10' },
];

const EMOJI_OPTIONS = ['🏃','📚','💧','🧘','💪','🎯','✏️','🎨','🎵','🌿','😴','🥗'];
const COLOR_OPTIONS = ['bg-indigo-500','bg-purple-500','bg-rose-500','bg-emerald-500','bg-amber-500','bg-sky-500'];

function toDateStr(d: Date) { return format(d, 'yyyy-MM-dd'); }

export function HabitsView() {
  const [habits, setHabits] = useState<Habit[]>(() => {
    try { return JSON.parse(localStorage.getItem('lumina-habits') || '[]'); } catch { return []; }
  });
  const [moods, setMoods] = useState<MoodEntry[]>(() => {
    try { return JSON.parse(localStorage.getItem('lumina-moods') || '[]'); } catch { return []; }
  });
  const [healthEnabled, setHealthEnabled] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem('lumina-health') || '{}'); } catch { return {}; }
  });

  const [showAddHabit, setShowAddHabit] = useState(false);
  const [newHabit, setNewHabit] = useState({ name: '', emoji: '🏃', color: 'bg-indigo-500', frequency: 'daily' as 'daily' | 'weekly' });

  interface Suggestion {
    name: string;
    emoji: string;
    color: string;
    frequency: 'daily' | 'weekly';
    reason: string;
  }

  const [showAiSuggestions, setShowAiSuggestions] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<Suggestion[]>([]);
  const [suggesting, setSuggesting] = useState(false);

  const fetchAiSuggestions = async () => {
    setSuggesting(true);
    setShowAiSuggestions(true);
    try {
      const res = await fetch(`${API_URL}/api/ai/suggest-habits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mood: moods.length > 0 ? moods[moods.length - 1].mood : -1,
          hasHabits: habits.map(h => h.name)
        }),
      });
      const data = await res.json();
      if (data.suggestions && data.suggestions.length > 0) {
        setAiSuggestions(data.suggestions);
      } else {
        generateLocalSuggestions();
      }
    } catch (e) {
      console.warn('API error, falling back to local habit generation', e);
      generateLocalSuggestions();
    } finally {
      setSuggesting(false);
    }
  };

  const generateLocalSuggestions = () => {
    const local = [
      { name: 'Morning Meditation', emoji: '🧘', color: 'bg-purple-500', frequency: 'daily' as const, reason: 'Helps ground your focus and start the day with intention.' },
      { name: 'Hydrate 2L Water', emoji: '💧', color: 'bg-sky-500', frequency: 'daily' as const, reason: 'Maintains optimal energy levels and mental clarity.' },
      { name: 'Gratitude Journaling', emoji: '📝', color: 'bg-amber-500', frequency: 'daily' as const, reason: 'Boosts positivity and helps reflect on good experiences.' },
      { name: '15-min Stretch', emoji: '🤸', color: 'bg-emerald-500', frequency: 'daily' as const, reason: 'Relieves physical stiffness from prolonged desk work.' },
      { name: 'Read 10 Pages', emoji: '📚', color: 'bg-indigo-500', frequency: 'daily' as const, reason: 'Improves focus, vocabulary, and triggers new ideas.' }
    ];
    const filtered = local.filter(s => !habits.some(h => h.name.toLowerCase() === s.name.toLowerCase()));
    setAiSuggestions(filtered.length > 0 ? filtered : local);
  };

  const addSuggestedHabit = (s: Suggestion) => {
    if (habits.some(h => h.name.toLowerCase() === s.name.toLowerCase())) {
      toast.info(`Habit "${s.name}" is already in your tracker!`);
      return;
    }
    const habit: Habit = {
      id: Date.now().toString(),
      name: s.name,
      emoji: s.emoji,
      color: s.color,
      frequency: s.frequency,
      completedDates: [],
      streak: 0
    };
    setHabits(prev => [...prev, habit]);
    toast.success(`🎯 Habit "${s.name}" added!`);
    setAiSuggestions(prev => prev.filter(x => x.name !== s.name));
  };

  const today = toDateStr(new Date());
  const todayMood = moods.find(m => m.date === today)?.mood ?? -1;

  // Persist
  useEffect(() => { localStorage.setItem('lumina-habits', JSON.stringify(habits)); }, [habits]);
  useEffect(() => { localStorage.setItem('lumina-moods', JSON.stringify(moods)); }, [moods]);
  useEffect(() => { localStorage.setItem('lumina-health', JSON.stringify(healthEnabled)); }, [healthEnabled]);

  const toggleHabit = (habitId: string, dateStr: string) => {
    setHabits(prev => prev.map(h => {
      if (h.id !== habitId) return h;
      const done = h.completedDates.includes(dateStr);
      const newDates = done ? h.completedDates.filter(d => d !== dateStr) : [...h.completedDates, dateStr];
      let streak = 0;
      let check = new Date();
      while (newDates.includes(toDateStr(check))) { streak++; check = subDays(check, 1); }
      const updated = { ...h, completedDates: newDates, streak };
      if (!done && dateStr === today) toast.success(`✅ ${h.emoji} ${h.name} done!${streak >= 3 ? ` 🔥 ${streak} day streak!` : ''}`);
      return updated;
    }));
  };

  const addHabit = () => {
    if (!newHabit.name.trim()) return;
    const habit: Habit = { id: Date.now().toString(), name: newHabit.name.trim(), emoji: newHabit.emoji, color: newHabit.color, frequency: newHabit.frequency, completedDates: [], streak: 0 };
    setHabits(prev => [...prev, habit]);
    setNewHabit({ name: '', emoji: '🏃', color: 'bg-indigo-500', frequency: 'daily' });
    setShowAddHabit(false);
    toast.success(`🎯 Habit "${habit.name}" added!`);
  };

  const deleteHabit = (id: string) => {
    const h = habits.find(x => x.id === id);
    setHabits(prev => prev.filter(h => h.id !== id));
    toast.info(`🗑️ "${h?.name}" removed`);
  };

  const setMood = (mood: number) => {
    setMoods(prev => { const f = prev.filter(m => m.date !== today); return [...f, { date: today, mood }]; });
    toast.success(`${MOOD_EMOJIS[mood]} Mood logged: ${MOOD_LABELS[mood]}`);
  };

  // 7-day mood chart data
  const moodChartData = Array.from({ length: 7 }, (_, i) => {
    const d = subDays(new Date(), 6 - i);
    const dateStr = toDateStr(d);
    const entry = moods.find(m => m.date === dateStr);
    return { day: format(d, 'EEE'), mood: entry ? entry.mood + 1 : 0, raw: entry?.mood ?? -1 };
  });

  // Last 7 days for habit grid
  const last7Days = Array.from({ length: 7 }, (_, i) => subDays(new Date(), 6 - i));

  return (
    <div className="max-w-4xl mx-auto px-2 sm:px-4 space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Habits & Wellness</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm">Track habits, mood, and health reminders</p>
      </div>

      {/* ── Habit Tracker ── */}
      <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 gap-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><Flame className="w-5 h-5 text-orange-500" /> Habit Tracker</h2>
          <div className="flex gap-2 w-full sm:w-auto">
            <button onClick={fetchAiSuggestions} disabled={suggesting} className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-3 py-2 rounded-xl text-xs font-semibold transition-all shadow-sm disabled:opacity-60">
              {suggesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              AI Suggest
            </button>
            <button onClick={() => setShowAddHabit(true)} className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/30 px-3 py-2 rounded-xl text-xs font-semibold transition-colors">
              <Plus className="w-3.5 h-3.5" /> Add Habit
            </button>
          </div>
        </div>

        {/* AI suggestions panel */}
        <AnimatePresence>
          {showAiSuggestions && (
            <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden border-b border-slate-100 dark:border-slate-800 bg-indigo-50/20 dark:bg-indigo-950/10">
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-800 dark:text-slate-200 text-sm flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-indigo-500" /> AI Habit Suggestions</h3>
                  <button onClick={() => setShowAiSuggestions(false)} className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">Close</button>
                </div>
                {suggesting ? (
                  <div className="py-6 flex items-center justify-center gap-2 text-slate-400 text-sm"><Loader2 className="w-4 h-4 animate-spin text-indigo-500" /> Analyzing routine & generating habits...</div>
                ) : aiSuggestions.length === 0 ? (
                  <div className="py-4 text-center text-slate-400 text-sm">No new recommendations right now. Great job on keeping your habits tracked!</div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {aiSuggestions.map((s, i) => (
                      <motion.div key={i} whileHover={{ scale: 1.01 }} className="p-3.5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl flex items-start gap-3 shadow-sm relative overflow-hidden group">
                        <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0', s.color, 'bg-opacity-10 dark:bg-opacity-20')}>
                          <span>{s.emoji}</span>
                        </div>
                        <div className="flex-1 min-w-0 pr-8">
                          <p className="font-bold text-slate-950 dark:text-white text-xs">{s.name}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{s.reason}</p>
                          <span className="inline-block bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 text-[9px] px-1.5 py-0.5 rounded font-medium mt-1.5 uppercase tracking-wider">{s.frequency}</span>
                        </div>
                        <button onClick={() => addSuggestedHabit(s)} className="absolute right-3.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl bg-indigo-50 hover:bg-indigo-600 dark:bg-indigo-500/10 text-indigo-600 hover:text-white dark:text-indigo-400 dark:hover:text-white transition-all flex items-center justify-center shadow-sm hover:scale-105 active:scale-95" title="Add to my habits">
                          <Plus className="w-4 h-4" />
                        </button>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Add habit form */}
        <AnimatePresence>
          {showAddHabit && (
            <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden border-b border-slate-100 dark:border-slate-800">
              <div className="p-5 space-y-3">
                <div className="flex gap-3">
                  <input autoFocus placeholder="Habit name..." value={newHabit.name} onChange={e => setNewHabit(p => ({ ...p, name: e.target.value }))}
                    className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                    onKeyDown={e => e.key === 'Enter' && addHabit()} />
                  <select value={newHabit.frequency} onChange={e => setNewHabit(p => ({ ...p, frequency: e.target.value as any }))}
                    className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white outline-none">
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {EMOJI_OPTIONS.map(e => (
                    <button key={e} onClick={() => setNewHabit(p => ({ ...p, emoji: e }))}
                      className={cn('w-8 h-8 rounded-lg text-lg flex items-center justify-center transition-all', newHabit.emoji === e ? 'bg-indigo-100 dark:bg-indigo-500/20 ring-2 ring-indigo-500' : 'hover:bg-slate-100 dark:hover:bg-slate-800')}>
                      {e}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  {COLOR_OPTIONS.map(c => (
                    <button key={c} onClick={() => setNewHabit(p => ({ ...p, color: c }))} className={cn('w-6 h-6 rounded-full transition-all', c, newHabit.color === c && 'ring-2 ring-offset-2 ring-indigo-500')} />
                  ))}
                </div>
                <div className="flex gap-2">
                  <button onClick={addHabit} className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors">Add</button>
                  <button onClick={() => setShowAddHabit(false)} className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-xl text-sm font-medium hover:bg-slate-200 transition-colors">Cancel</button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {habits.length === 0 ? (
          <div className="p-8 text-center text-slate-400">No habits yet. Add one to start tracking!</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {habits.map(habit => (
              <motion.div key={habit.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0', habit.color, 'bg-opacity-10 dark:bg-opacity-20')}>
                    <span>{habit.emoji}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-semibold text-slate-900 dark:text-white text-sm truncate">{habit.name}</p>
                      {habit.streak >= 3 && (
                        <span className="flex items-center gap-0.5 text-orange-500 text-[10px] font-black bg-orange-50 dark:bg-orange-500/10 px-1.5 py-0.5 rounded-full animate-pulse">
                          🔥 {habit.streak}
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 capitalize bg-slate-50 dark:bg-slate-800/50 px-1.5 py-0.5 rounded-md font-medium">{habit.frequency}</span>
                    </div>
                  </div>
                  <button onClick={() => deleteHabit(habit.id)} className="p-2 text-slate-400 hover:text-rose-500 transition-colors rounded-lg sm:hidden">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                
                <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-4 w-full sm:w-auto mt-1 sm:mt-0">
                  {/* 7-day strip */}
                  <div className="flex gap-1 sm:gap-1.5 flex-wrap justify-between w-full sm:w-auto">
                    {last7Days.map((day, di) => {
                      const ds = toDateStr(day);
                      const done = habit.completedDates.includes(ds);
                      const isToday = ds === today;
                      return (
                        <button key={di} onClick={() => toggleHabit(habit.id, ds)} title={format(day, 'EEE, MMM d')}
                          className={cn('w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-[10px] sm:text-[11px] font-bold transition-all border flex-1 sm:flex-initial max-w-[36px]',
                            done ? 'bg-indigo-500 border-indigo-500 text-white' : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:border-indigo-400',
                            isToday && !done && 'border-indigo-400 border-dashed bg-indigo-50/10'
                          )}>
                          {done ? '✓' : format(day, 'd')}
                        </button>
                      );
                    })}
                  </div>
                  
                  <button onClick={() => deleteHabit(habit.id)} className="p-2 text-slate-400 hover:text-rose-500 transition-colors rounded-lg hidden sm:block">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* ── Mood Tracker ── */}
      <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-bold text-slate-900 dark:text-white">😊 Mood Tracker</h2>
          <p className="text-xs text-slate-500 mt-0.5">How are you feeling today?</p>
        </div>
        <div className="p-3 sm:p-5 space-y-5">
          {/* Mood selector */}
          <div className="grid grid-cols-5 gap-1 sm:gap-2">
            {MOOD_EMOJIS.map((emoji, i) => (
              <button key={i} onClick={() => setMood(i)}
                className={cn('flex flex-col items-center gap-1 py-2 px-1 sm:p-3 rounded-2xl transition-all group min-w-0 w-full',
                  todayMood === i ? 'bg-indigo-50 dark:bg-indigo-500/10 scale-105 sm:scale-110' : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                )}>
                <span className="text-2xl sm:text-3xl group-hover:scale-110 transition-transform">{emoji}</span>
                <span className={cn('text-[10px] sm:text-xs font-semibold truncate w-full text-center', todayMood === i ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400')}>{MOOD_LABELS[i]}</span>
              </button>
            ))}
          </div>
          {/* Mood chart */}
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-3 uppercase tracking-wider">7-Day Mood</p>
            <ResponsiveContainer width="100%" height={100}>
              <BarChart data={moodChartData} barSize={24}>
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis hide domain={[0, 5]} />
                <Tooltip formatter={(v: any) => v > 0 ? MOOD_LABELS[v - 1] : 'No data'} labelStyle={{ color: '#1e293b' }} />
                <Bar dataKey="mood" radius={[6, 6, 0, 0]}>
                  {moodChartData.map((entry, i) => (
                    <Cell key={i} fill={entry.raw >= 0 ? MOOD_COLORS[entry.raw] : '#e2e8f0'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ── Health Reminders ── */}
      <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-bold text-slate-900 dark:text-white">❤️ Health Reminders</h2>
          <p className="text-xs text-slate-500 mt-0.5">Smart health nudges throughout your day</p>
        </div>
        <div className="p-3 sm:p-5 grid grid-cols-2 gap-2 sm:gap-3">
          {HEALTH_REMINDERS.map(hr => {
            const enabled = healthEnabled[hr.id] !== false;
            return (
              <motion.div key={hr.id} whileHover={{ scale: 1.01 }}
                className={cn('p-4 rounded-2xl border transition-all cursor-pointer', enabled ? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/30 dark:bg-indigo-500/5' : 'border-slate-200 dark:border-slate-800 opacity-50')}
                onClick={() => setHealthEnabled(p => ({ ...p, [hr.id]: !enabled }))}>
                <div className="flex items-center justify-between mb-2">
                  <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center', hr.color)}>
                    <hr.icon className="w-5 h-5" />
                  </div>
                  <div className={cn('w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors', enabled ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300 dark:border-slate-600')}>
                    {enabled && <Check className="w-3 h-3 text-white" />}
                  </div>
                </div>
                <p className="font-semibold text-slate-900 dark:text-white text-sm">{hr.label}</p>
                <p className="text-xs text-slate-500 mt-0.5">{hr.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
