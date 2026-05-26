import { useState, useEffect } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { OfflineIndicator } from './components/layout/OfflineIndicator';
import { Dashboard } from './components/dashboard/Dashboard';
import { TasksView } from './components/tasks/TasksView';
import { CalendarView } from './components/calendar/CalendarView';
import { AIVoiceModal } from './components/ai/AIVoiceModal';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { NotesView } from './components/notes/NotesView';
import { FocusMode } from './components/productivity/FocusMode';
import { SettingsView } from './components/settings/SettingsView';
import { HabitsView } from './components/habits/HabitsView';
import { GoalsView } from './components/goals/GoalsView';
import { PlannerView } from './components/planner/PlannerView';
import { ReportsView } from './components/analytics/ReportsView';
import { SmartAlertOverlay } from './components/notifications/SmartAlertOverlay';
import { NotificationToastStack } from './components/notifications/NotificationToast';
import { NotificationProvider } from './context/NotificationProvider';
import { Lock, Eye, EyeOff, Fingerprint } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { authenticateWithBiometric } from './lib/utils';
import { MobileBottomNav } from './components/layout/MobileBottomNav';

function AppContent() {
  const [currentView, setCurrentView] = useState('dashboard');
  // Start closed on mobile screens
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth >= 768);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('lumina-dark');
    if (saved !== null) {
      return saved === 'true';
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Apply dark mode to <html>
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('lumina-dark', String(darkMode));
  }, [darkMode]);

  // PIN Lock state
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState(false);
  const [showPinText, setShowPinText] = useState(false);
  const [biometricEnabled] = useState(() => localStorage.getItem('biometricEnabled') === 'true');

  const correctPin = localStorage.getItem('lumina-pin') || '1234';

  const handleBiometricUnlock = async () => {
    const success = await authenticateWithBiometric();
    if (success) setIsUnlocked(true);
    else setPinError(true);
  };

  const handlePinEntry = (num: string) => {
    if (pin.length < 6) {
      const newPin = pin + num;
      setPin(newPin);
      setPinError(false);
      if (newPin.length >= 4 && newPin === correctPin) {
        setTimeout(() => setIsUnlocked(true), 300);
      } else if (newPin.length === correctPin.length && newPin !== correctPin) {
        setTimeout(() => {
          setPinError(true);
          setPin('');
        }, 300);
      }
    }
  };

  const handlePinDelete = () => {
    setPin(pin.slice(0, -1));
    setPinError(false);
  };

  // Handle Focus Mode view
  const handleSetView = (view: string) => {
    if (view === 'focus') {
      setIsFocusMode(true);
    } else {
      setCurrentView(view);
    }
  };

  const renderView = () => {
    switch (currentView) {
      case 'dashboard': return <Dashboard />;
      case 'tasks': return <TasksView />;
      case 'calendar': return <CalendarView />;
      case 'analytics': return <AnalyticsView />;
      case 'reports': return <ReportsView />;
      case 'notes': return <NotesView />;
      case 'habits': return <HabitsView />;
      case 'goals': return <GoalsView />;
      case 'planner': return <PlannerView />;
      case 'settings': return <SettingsView darkMode={darkMode} setDarkMode={setDarkMode} />;
      default: return <Dashboard />;
    }
  };

  // PIN Lock Screen
  if (!isUnlocked) {
    const numpadKeys = ['1','2','3','4','5','6','7','8','9','','0','⌫'];
    return (
      <div className={`${darkMode ? 'dark' : ''}`}>
        <div className="flex h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-indigo-50 dark:from-[#05080f] dark:to-[#0a0f1e]">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', damping: 20 }}
            className="bg-white dark:bg-[#0f172a] p-8 rounded-[2rem] shadow-2xl shadow-indigo-500/10 border border-slate-200 dark:border-slate-800 flex flex-col items-center w-full max-w-xs"
          >
            {/* Icon */}
            <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center mb-5 shadow-lg shadow-indigo-500/30">
              <Lock className="w-7 h-7 text-white" />
            </div>

            <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-1">Nexora</h2>
            <p className="text-slate-400 text-sm mb-7">Enter your PIN to continue</p>

            {/* PIN display */}
            <div className="relative flex gap-3 mb-7">
              {Array.from({ length: Math.max(4, correctPin.length) }).map((_, i) => (
                <div
                  key={i}
                  className={`w-3.5 h-3.5 rounded-full border-2 transition-all ${
                    pin.length > i
                      ? pinError
                        ? 'bg-rose-500 border-rose-500'
                        : 'bg-indigo-500 border-indigo-500'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                />
              ))}
              <button
                onClick={() => setShowPinText(!showPinText)}
                className="absolute -right-8 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPinText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {pinError && (
              <motion.p
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-rose-500 text-xs font-medium mb-4 -mt-3"
              >
                Incorrect PIN. Try again.
              </motion.p>
            )}

            {/* Numpad */}
            <div className="grid grid-cols-3 gap-3">
              {numpadKeys.map((num, i) => (
                <button
                  key={i}
                  onClick={() => {
                    if (num === '⌫') handlePinDelete();
                    else if (num !== '') handlePinEntry(num);
                  }}
                  disabled={num === ''}
                  className={`w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold transition-all ${
                    num === ''
                      ? 'opacity-0 pointer-events-none'
                      : num === '⌫'
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 text-base'
                        : 'bg-slate-50 dark:bg-slate-900/80 text-slate-900 dark:text-white hover:bg-indigo-50 dark:hover:bg-indigo-500/10 hover:text-indigo-600 dark:hover:text-indigo-400 active:scale-95 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>

            <p className="text-slate-400 text-xs mt-6">Default PIN: <span className="font-bold text-slate-600 dark:text-slate-300">1234</span></p>

            {/* Biometric unlock button */}
            {biometricEnabled && (
              <motion.button
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={handleBiometricUnlock}
                className="mt-5 flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-sm font-medium hover:text-indigo-700 transition-colors bg-indigo-50 dark:bg-indigo-500/10 px-4 py-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800"
              >
                <Fingerprint className="w-5 h-5" />
                Use Fingerprint / Face ID
              </motion.button>
            )}
          </motion.div>
        </div>
        {/* Global Smart Alert Overlay */}
        <SmartAlertOverlay />

        {/* Toast Notification Stack */}
        <NotificationToastStack />
      </div>
    );
  }

  return (
    <div className={`${darkMode ? 'dark' : ''} flex h-screen overflow-hidden bg-slate-50 dark:bg-[#0a0f1e]`}>
      {/* Sidebar: hidden on mobile (overlay), fixed-width on desktop */}
      <div className={`
        fixed inset-y-0 left-0 z-50 md:relative md:flex md:flex-shrink-0
        transition-transform duration-300 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <Sidebar
          isOpen={isSidebarOpen}
          setIsOpen={setIsSidebarOpen}
          currentView={currentView}
          setCurrentView={handleSetView}
        />
      </div>

      {/* Mobile overlay backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Main content — always full width on mobile */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden w-full">
        <Topbar
          toggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          onOpenAI={() => setIsAIModalOpen(true)}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
        />
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 lg:p-8 pb-20 md:pb-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentView}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
            >
              {renderView()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav currentView={currentView} setCurrentView={handleSetView} />

      {/* AI Voice Modal */}
      <AIVoiceModal
        isOpen={isAIModalOpen}
        onClose={() => setIsAIModalOpen(false)}
        onCommandProcessed={() => {}}
      />

      {/* Focus Mode — full screen overlay */}
      <AnimatePresence>
        {isFocusMode && (
          <FocusMode onClose={() => { setIsFocusMode(false); setCurrentView('dashboard'); }} />
        )}
      </AnimatePresence>

      {/* Global Smart Alert Overlay */}
      <SmartAlertOverlay />

      {/* Toast Notification Stack */}
      <NotificationToastStack />

      {/* Offline / Online indicator */}
      <OfflineIndicator />
    </div>
  );
}

function App() {
  return (
    <NotificationProvider>
      <AppContent />
    </NotificationProvider>
  );
}

export default App;
