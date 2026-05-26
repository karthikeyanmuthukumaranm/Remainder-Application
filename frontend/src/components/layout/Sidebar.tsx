import { motion, AnimatePresence } from 'framer-motion';
import { 
  LayoutDashboard, CheckSquare, Calendar, BarChart2, StickyNote, 
  Settings, Zap, ChevronLeft, ChevronRight, Brain, Flame, Target, 
  FileText, ClipboardList, X
} from 'lucide-react';
import { cn } from '../../lib/utils';
import logoCircular from '../../assets/logo_circular.jpg';

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (v: boolean) => void;
  currentView: string;
  setCurrentView: (v: string) => void;
}

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: null },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare, badge: null },
  { id: 'planner', label: 'AI Planner', icon: Brain, badge: '🧠' },
  { id: 'calendar', label: 'Calendar', icon: Calendar, badge: null },
  { id: 'habits', label: 'Habits & Wellness', icon: Flame, badge: null },
  { id: 'goals', label: 'Goals & Finance', icon: Target, badge: null },
  { id: 'notes', label: 'Notes', icon: StickyNote, badge: null },
  { id: 'analytics', label: 'Analytics', icon: BarChart2, badge: null },
  { id: 'reports', label: 'Reports', icon: FileText, badge: null },
  { id: 'focus', label: 'Focus Mode', icon: Zap, badge: '⚡' },
];

const BOTTOM_ITEMS = [
  { id: 'settings', label: 'Settings', icon: Settings, badge: null },
];

export function Sidebar({ isOpen, setIsOpen, currentView, setCurrentView }: SidebarProps) {
  const handleNavClick = (id: string) => {
    setCurrentView(id);
    // Close sidebar on mobile after navigation
    if (window.innerWidth < 768) setIsOpen(false);
  };

  return (
    <motion.aside
      initial={false}
      animate={{ width: isOpen ? 240 : 64 }}
      transition={{ type: 'spring', stiffness: 300, damping: 35 }}
      className="h-full bg-white dark:bg-[#0a0f1e] border-r border-slate-200 dark:border-slate-800/60 flex flex-col flex-shrink-0 overflow-hidden z-50 relative"
    >
      {/* Logo */}
      <div className="flex items-center h-16 px-4 border-b border-slate-200 dark:border-slate-800/60 flex-shrink-0 gap-3">
        <img src={logoCircular} alt="Nexora Logo" className="w-8 h-8 rounded-full object-cover flex-shrink-0 shadow-sm" />
        <AnimatePresence>
          {isOpen && (
            <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="overflow-hidden">
              <p className="font-black text-slate-900 dark:text-white text-base leading-none">Nexora</p>
              <p className="text-[10px] text-slate-400 font-medium mt-0.5">Task Reminder Application</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Nav items */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800">
        {NAV_ITEMS.map(item => {
          const active = currentView === item.id;
          return (
            <button key={item.id} onClick={() => handleNavClick(item.id)}
              title={!isOpen ? item.label : undefined}
              className={cn(
                'w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-sm font-medium transition-all group relative',
                active
                  ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
              )}>
              {active && <motion.div layoutId="sidebar-active" className="absolute left-0 top-0 bottom-0 w-0.5 bg-indigo-600 rounded-r-full" />}
              <item.icon className={cn('w-5 h-5 flex-shrink-0', active && 'text-indigo-600 dark:text-indigo-400')} />
              <AnimatePresence>
                {isOpen && (
                  <motion.span initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }}
                    className="truncate flex-1 text-left">
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
              {isOpen && item.badge && <span className="text-sm flex-shrink-0">{item.badge}</span>}
            </button>
          );
        })}
      </nav>

      {/* Bottom items */}
      <div className="px-2 py-3 border-t border-slate-200 dark:border-slate-800/60 space-y-0.5">
        {BOTTOM_ITEMS.map(item => {
          const active = currentView === item.id;
          return (
            <button key={item.id} onClick={() => handleNavClick(item.id)}
              title={!isOpen ? item.label : undefined}
              className={cn(
                'w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-sm font-medium transition-all',
                active ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
              )}>
              <item.icon className={cn('w-5 h-5 flex-shrink-0', active && 'text-indigo-600 dark:text-indigo-400')} />
              <AnimatePresence>
                {isOpen && (
                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 text-left">
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          );
        })}
      </div>

      {/* Collapse toggle — desktop only */}
      <button onClick={() => setIsOpen(!isOpen)}
        className="hidden md:flex items-center justify-center h-10 border-t border-slate-200 dark:border-slate-800/60 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-all flex-shrink-0">
        {isOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>
    </motion.aside>
  );
}

