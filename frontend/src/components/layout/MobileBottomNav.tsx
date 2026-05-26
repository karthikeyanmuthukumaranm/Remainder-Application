import { LayoutDashboard, CheckSquare, Brain, Flame, Target, BarChart2, Settings, Plus } from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';

interface Props {
  currentView: string;
  setCurrentView: (v: string) => void;
}

const BOTTOM_NAV = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'planner', label: 'Plan', icon: Brain },
  { id: 'habits', label: 'Habits', icon: Flame },
  { id: 'goals', label: 'Goals', icon: Target },
];

const MORE_ITEMS = [
  { id: 'analytics', label: 'Analytics', icon: BarChart2 },
  { id: 'reports', label: 'Reports', icon: BarChart2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function MobileBottomNav({ currentView, setCurrentView }: Props) {
  const [showMore, setShowMore] = useState(false);

  return (
    <>
      {/* More menu overlay */}
      <AnimatePresence>
        {showMore && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowMore(false)}
              className="fixed inset-0 z-[60] md:hidden" />
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              className="fixed bottom-20 right-3 z-[70] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden md:hidden"
            >
              {MORE_ITEMS.map(item => (
                <button key={item.id} onClick={() => { setCurrentView(item.id); setShowMore(false); }}
                  className={cn('flex items-center gap-3 w-full px-5 py-3.5 text-sm font-medium transition-colors text-left',
                    currentView === item.id
                      ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  )}>
                  <item.icon className="w-5 h-5" />
                  {item.label}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Bottom bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-white dark:bg-[#0a0f1e] border-t border-slate-200 dark:border-slate-800 safe-bottom">
        <div className="flex items-center justify-around h-16 px-1">
          {BOTTOM_NAV.map(item => {
            const active = currentView === item.id;
            return (
              <button key={item.id} onClick={() => { setCurrentView(item.id); setShowMore(false); }}
                className={cn('flex flex-col items-center gap-0.5 flex-1 py-2 rounded-xl transition-all relative',
                  active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500 hover:text-slate-700'
                )}>
                {active && (
                  <motion.div layoutId="mobile-nav-active"
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-indigo-600 rounded-full" />
                )}
                <item.icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold">{item.label}</span>
              </button>
            );
          })}

          {/* More button */}
          <button onClick={() => setShowMore(!showMore)}
            className={cn('flex flex-col items-center gap-0.5 flex-1 py-2 rounded-xl transition-all',
              showMore ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'
            )}>
            <div className={cn('w-5 h-5 flex flex-col justify-center items-center gap-[3px]')}>
              <span className="w-4 h-0.5 bg-current rounded" />
              <span className="w-4 h-0.5 bg-current rounded" />
              <span className="w-4 h-0.5 bg-current rounded" />
            </div>
            <span className="text-[10px] font-semibold">More</span>
          </button>
        </div>
      </nav>
    </>
  );
}
