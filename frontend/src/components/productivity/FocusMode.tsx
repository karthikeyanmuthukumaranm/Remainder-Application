import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Target, Play, Pause, RotateCcw, Coffee, Briefcase, Maximize2, Zap } from 'lucide-react';
import { playAlarmSound, speakText } from '../../lib/utils';

interface FocusModeProps {
  onClose: () => void;
  currentTask?: string;
}

export function FocusMode({ onClose, currentTask }: FocusModeProps) {
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState<'work' | 'break' | 'long-break'>('work');
  const [sessions, setSessions] = useState(0);
  const [taskText, setTaskText] = useState(currentTask || '');

  const durations = { work: 25 * 60, break: 5 * 60, 'long-break': 15 * 60 };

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
        // Every 4 sessions → long break
        if (newSessions % 4 === 0) {
          setMode('long-break');
          setTimeLeft(durations['long-break']);
        } else {
          setMode('break');
          setTimeLeft(durations.break);
        }
      } else {
        playAlarmSound('chime');
        speakText('Break is over. Time to focus!');
        setMode('work');
        setTimeLeft(durations.work);
      }
    }
    return () => clearInterval(interval);
  }, [isActive, timeLeft]);

  const switchMode = (newMode: 'work' | 'break' | 'long-break') => {
    setMode(newMode);
    setIsActive(false);
    setTimeLeft(durations[newMode]);
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const progress = 1 - timeLeft / durations[mode];
  const circumference = 2 * Math.PI * 90;
  const strokeDashoffset = circumference * (1 - progress);

  const modeColors = {
    work: { from: '#6366f1', to: '#8b5cf6', text: 'text-indigo-400', bg: 'bg-indigo-500/10' },
    break: { from: '#10b981', to: '#059669', text: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    'long-break': { from: '#3b82f6', to: '#6366f1', text: 'text-blue-400', bg: 'bg-blue-500/10' },
  };
  const colors = modeColors[mode];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#05080f]"
    >
      {/* Ambient background */}
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          animate={{ scale: [1, 1.2, 1], opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 8, repeat: Infinity }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full"
          style={{ background: `radial-gradient(circle, ${colors.from}30 0%, transparent 70%)` }}
        />
      </div>

      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-6 right-6 p-3 text-slate-400 hover:text-white transition-colors bg-white/5 hover:bg-white/10 rounded-2xl backdrop-blur"
      >
        <X className="w-5 h-5" />
      </button>

      {/* Sessions badge */}
      <div className="absolute top-6 left-6 flex items-center gap-2">
        <Zap className="w-4 h-4 text-yellow-400" />
        <span className="text-white font-bold text-sm">{sessions} session{sessions !== 1 ? 's' : ''} completed</span>
      </div>

      <div className="relative flex flex-col items-center text-center px-6">
        {/* Mode selector */}
        <div className="flex gap-2 mb-10">
          {(['work', 'break', 'long-break'] as const).map(m => (
            <button
              key={m}
              onClick={() => switchMode(m)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                mode === m
                  ? 'bg-white/15 text-white backdrop-blur'
                  : 'text-slate-500 hover:text-slate-400'
              }`}
            >
              {m === 'work' ? '🎯 Focus' : m === 'break' ? '☕ Break' : '🛁 Long Break'}
            </button>
          ))}
        </div>

        {/* Circular progress timer */}
        <div className="relative mb-8">
          <svg width="220" height="220" className="-rotate-90">
            {/* Track */}
            <circle cx="110" cy="110" r="90" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
            {/* Progress */}
            <circle
              cx="110" cy="110" r="90"
              fill="none"
              stroke={`url(#timerGradient-${mode})`}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              style={{ transition: 'stroke-dashoffset 1s linear' }}
            />
            <defs>
              <linearGradient id={`timerGradient-${mode}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="220" y2="220">
                <stop stopColor={colors.from} />
                <stop offset="1" stopColor={colors.to} />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-5xl font-black text-white font-mono tracking-tighter">
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </span>
            <span className={`text-sm font-medium mt-1 ${colors.text}`}>
              {mode === 'work' ? 'Focus Time' : mode === 'break' ? 'Short Break' : 'Long Break'}
            </span>
          </div>
        </div>

        {/* Current task */}
        <div className="mb-8 max-w-xs">
          <p className="text-slate-500 text-xs uppercase tracking-wider mb-2">Currently working on</p>
          <input
            type="text"
            value={taskText}
            onChange={e => setTaskText(e.target.value)}
            placeholder="What are you working on?"
            className="bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm text-center w-full outline-none focus:border-white/30 focus:bg-white/8 transition-all placeholder-slate-600"
          />
        </div>

        {/* Controls */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => { setIsActive(false); setTimeLeft(durations[mode]); }}
            className="w-12 h-12 rounded-full flex items-center justify-center bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsActive(!isActive)}
            className="w-20 h-20 rounded-full flex items-center justify-center text-white transition-all shadow-2xl"
            style={{ background: `linear-gradient(135deg, ${colors.from}, ${colors.to})` }}
          >
            {isActive ? <Pause className="w-8 h-8" /> : <Play className="w-8 h-8 ml-1" />}
          </motion.button>

          <div className="w-12 h-12 flex items-center justify-center">
            <div className="grid grid-cols-2 gap-0.5">
              {[...Array(Math.min(sessions, 4))].map((_, i) => (
                <div key={i} className={`w-2 h-2 rounded-full ${colors.bg}`} style={{ background: colors.from + '80' }} />
              ))}
            </div>
          </div>
        </div>

        <p className="text-slate-600 text-xs mt-8 max-w-xs">
          {mode === 'work' 
            ? '🎯 Stay focused. Avoid distractions. You can do it!'
            : '☕ Take a real break. Step away from the screen.'}
        </p>
      </div>
    </motion.div>
  );
}
