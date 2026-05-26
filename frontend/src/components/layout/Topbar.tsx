import { useState } from 'react';
import { Menu, Mic, Moon, Sun, Bell, User, X, Edit2, Check, LogOut } from 'lucide-react';
import { useNotification } from '../../context/NotificationProvider';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from '../../lib/toast';
import { requestNotificationPermission, scheduleAllTaskNotifications } from '../../lib/backgroundNotifications';

interface TopbarProps {
  toggleSidebar: () => void;
  onOpenAI: () => void;
  darkMode: boolean;
  setDarkMode: (v: boolean) => void;
}

export function Topbar({ toggleSidebar, onOpenAI, darkMode, setDarkMode }: TopbarProps) {
  const { toasts, permission } = useNotification();
  const unreadCount = toasts.length;
  const [showProfile, setShowProfile] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(() => localStorage.getItem('lumina-username') || 'there');
  const avatarLetter = nameInput.charAt(0).toUpperCase() || 'U';

  const handleToggleDark = () => {
    const next = !darkMode;
    setDarkMode(next);
    // Force immediate DOM update
    if (next) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('lumina-dark', String(next));
    toast.info(next ? '🌙 Dark mode on' : '☀️ Light mode on');
  };

  const saveName = () => {
    if (nameInput.trim()) {
      localStorage.setItem('lumina-username', nameInput.trim());
      toast.success('✅ Name updated!');
    }
    setEditingName(false);
  };

  const handleRequestNotifications = async () => {
    const granted = await requestNotificationPermission();
    if (granted) {
      const count = await scheduleAllTaskNotifications();
      if (count > 0) toast.success(`🔔 ${count} reminders scheduled!`);
      else toast.info('🔔 Notifications ready! Add tasks with due times to get reminders.');
    }
  };

  return (
    <>
      <header className="h-16 bg-white dark:bg-[#0a0f1e] border-b border-slate-200 dark:border-slate-800/60 flex items-center justify-between px-4 md:px-6 flex-shrink-0 z-30 relative">
        <div className="flex items-center gap-3">
          <button onClick={toggleSidebar}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
            aria-label="Toggle sidebar">
            <Menu className="w-5 h-5" />
          </button>
          {/* App name on mobile */}
          <span className="font-black text-slate-900 dark:text-white text-base md:hidden">Nexora</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* AI Voice Button */}
          <button onClick={onOpenAI}
            className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-3 py-2 rounded-xl text-sm font-medium transition-all shadow-sm">
            <Mic className="w-4 h-4" />
            <span className="hidden sm:inline">AI Assistant</span>
          </button>

          {/* Notification bell */}
          <button onClick={handleRequestNotifications}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all relative"
            aria-label="Enable notifications">
            <Bell className="w-5 h-5" />
            {permission === 'granted' ? (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-emerald-500 rounded-full" />
            ) : (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-amber-500 rounded-full" />
            )}
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-rose-500 rounded-full text-white text-[9px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Dark mode toggle */}
          <button onClick={handleToggleDark}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
            aria-label="Toggle dark mode">
            {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          {/* Avatar / Profile */}
          <button onClick={() => setShowProfile(true)}
            className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white text-sm font-bold shadow-sm hover:scale-110 transition-transform active:scale-95">
            {avatarLetter}
          </button>
        </div>
      </header>

      {/* Profile Modal */}
      <AnimatePresence>
        {showProfile && (
          <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowProfile(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.95 }}
              className="relative z-10 bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 w-full max-w-sm mx-4">
              
              <button onClick={() => setShowProfile(false)}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <X className="w-4 h-4" />
              </button>

              {/* Avatar */}
              <div className="flex flex-col items-center mb-6">
                <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white text-3xl font-black shadow-lg mb-3">
                  {avatarLetter}
                </div>
                {editingName ? (
                  <div className="flex items-center gap-2">
                    <input value={nameInput} onChange={e => setNameInput(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') saveName(); }}
                      autoFocus
                      className="border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30 w-36 text-center" />
                    <button onClick={saveName} className="p-1.5 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600">
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-lg text-slate-900 dark:text-white capitalize">{nameInput}</span>
                    <button onClick={() => setEditingName(true)} className="p-1 text-slate-400 hover:text-indigo-500 transition-colors">
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <span className="text-xs text-slate-400 mt-1">Lumina User</span>
              </div>

              {/* Profile Options */}
              <div className="space-y-2">
                <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl">
                  <div className="flex items-center gap-2">
                    {darkMode ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-400" />}
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {darkMode ? 'Dark Mode' : 'Light Mode'}
                    </span>
                  </div>
                  <button onClick={handleToggleDark}
                    className={`w-12 h-6 rounded-full transition-all relative ${darkMode ? 'bg-indigo-600' : 'bg-slate-200'}`}>
                    <div className={`w-5 h-5 bg-white rounded-full shadow-md absolute top-0.5 transition-all ${darkMode ? 'left-6' : 'left-0.5'}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-emerald-500" />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Notifications</span>
                  </div>
                  <button onClick={() => { handleRequestNotifications(); setShowProfile(false); }}
                    className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg font-medium">
                    {permission === 'granted' ? '✅ Tap to reschedule' : 'Enable'}
                  </button>
                </div>

                <button onClick={() => {
                  localStorage.clear();
                  toast.info('Data cleared. Refreshing...');
                  setTimeout(() => window.location.reload(), 1500);
                }}
                  className="w-full flex items-center gap-2 p-3 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-2xl transition-colors text-sm font-medium">
                  <LogOut className="w-4 h-4" />
                  Clear All Data & Reset
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
