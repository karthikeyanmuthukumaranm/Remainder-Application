import { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, Coffee, Briefcase, Bell, Volume2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { playAlarmSound, speakText } from '../../lib/utils';

export function PomodoroTimer() {
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState<'work' | 'break'>('work');
  const [sessions, setSessions] = useState(0);

  const durations = { work: 25 * 60, break: 5 * 60 };

  useEffect(() => {
    let interval: any = null;
    if (isActive && timeLeft > 0) {
      interval = setInterval(() => setTimeLeft(t => t - 1), 1000);
    } else if (timeLeft === 0) {
      setIsActive(false);
      if (mode === 'work') {
        const newSessions = sessions + 1;
        setSessions(newSessions);
        playAlarmSound('chime');
        speakText('Great work! Time for a break.');
        setMode('break');
        setTimeLeft(durations.break);
      } else {
        playAlarmSound('chime');
        speakText('Break over! Time to focus again.');
        setMode('work');
        setTimeLeft(durations.work);
      }
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(mode === 'work' ? '☕ Break Time!' : '🎯 Focus Time!', {
          body: mode === 'work' ? 'Great session! Take a 5-minute break.' : 'Break done! Back to work.',
          icon: '/favicon.ico',
        });
      }
    }
    return () => clearInterval(interval);
  }, [isActive, timeLeft, mode, sessions]);

  const switchMode = (newMode: 'work' | 'break') => {
    setMode(newMode);
    setIsActive(false);
    setTimeLeft(durations[newMode]);
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const total = durations[mode];
  const progress = 1 - timeLeft / total;
  const circumference = 2 * Math.PI * 42;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className="bg-white dark:bg-slate-900/80 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Pomodoro Focus</h2>
        <div className="flex gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          <button
            onClick={() => switchMode('work')}
            className={`p-2 rounded-lg transition-all flex items-center justify-center ${mode === 'work' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-500' : 'text-slate-400 hover:text-slate-600'}`}
          >
            <Briefcase className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => switchMode('break')}
            className={`p-2 rounded-lg transition-all flex items-center justify-center ${mode === 'break' ? 'bg-white dark:bg-slate-700 shadow-sm text-emerald-500' : 'text-slate-400 hover:text-slate-600'}`}
          >
            <Coffee className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center">
        {/* Circular progress */}
        <div className="relative mb-5">
          <svg width="110" height="110" className="-rotate-90">
            <circle cx="55" cy="55" r="42" fill="none" stroke={mode === 'work' ? '#e0e7ff' : '#d1fae5'} strokeWidth="6" />
            <circle
              cx="55" cy="55" r="42"
              fill="none"
              stroke={mode === 'work' ? '#6366f1' : '#10b981'}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              style={{ transition: 'stroke-dashoffset 1s linear' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-black text-slate-900 dark:text-white font-mono tracking-tighter">
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </span>
            <span className="text-xs text-slate-400 font-medium mt-0.5">
              {mode === 'work' ? 'Focus' : 'Break'}
            </span>
          </div>
        </div>

        {/* Session dots */}
        <div className="flex gap-1.5 mb-5">
          {[1, 2, 3, 4].map(i => (
            <div
              key={i}
              className={`w-2 h-2 rounded-full transition-all ${i <= sessions % 4 ? (mode === 'work' ? 'bg-indigo-500' : 'bg-emerald-500') : 'bg-slate-200 dark:bg-slate-700'}`}
            />
          ))}
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => { setIsActive(false); setTimeLeft(durations[mode]); }}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsActive(!isActive)}
            className={`w-14 h-14 rounded-full flex items-center justify-center text-white shadow-lg transition-all hover:scale-105 active:scale-95 ${mode === 'work' ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/30' : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/30'}`}
          >
            {isActive ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
          </button>
          <div className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500">
            <Bell className="w-4 h-4" />
          </div>
        </div>

        {sessions > 0 && (
          <p className="text-xs text-slate-400 mt-4 font-medium">
            🎯 {sessions} session{sessions > 1 ? 's' : ''} completed today
          </p>
        )}
      </div>
    </div>
  );
}
