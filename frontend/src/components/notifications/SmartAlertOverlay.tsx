import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, X, Clock, Check, Bell } from 'lucide-react';
import { format } from 'date-fns';
import { useNotification } from '../../context/NotificationProvider';

export function SmartAlertOverlay() {
  const { alertTask, dismissAlert, closeAlert, snoozeAlert } = useNotification();

  return (
    <AnimatePresence>
      {alertTask && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center"
        >
          {/* Dark blurred backdrop */}
          <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-md" />

          {/* Alert card */}
          <motion.div
            initial={{ scale: 0.8, y: 30 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.8, y: 30 }}
            transition={{ type: 'spring', damping: 20 }}
            className="relative w-full max-w-md mx-4 rounded-3xl overflow-hidden urgent-flash border-2"
          >
            {/* Background gradient */}
            <div className="absolute inset-0 bg-gradient-to-br from-red-950 to-rose-900" />
            
            {/* Animated background pulses */}
            <motion.div
              animate={{ scale: [1, 1.5, 1], opacity: [0.3, 0.1, 0.3] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="absolute top-0 left-0 w-64 h-64 bg-red-500 rounded-full -translate-x-1/2 -translate-y-1/2 blur-3xl"
            />
            <motion.div
              animate={{ scale: [1, 1.3, 1], opacity: [0.2, 0.1, 0.2] }}
              transition={{ duration: 2.5, repeat: Infinity, delay: 0.5 }}
              className="absolute bottom-0 right-0 w-64 h-64 bg-rose-500 rounded-full translate-x-1/2 translate-y-1/2 blur-3xl"
            />

            <div className="relative p-8 text-white text-center">
              {/* Urgent icon */}
              <motion.div
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ duration: 0.8, repeat: Infinity }}
                className="w-20 h-20 bg-red-500/30 rounded-full flex items-center justify-center mx-auto mb-6 border-2 border-red-400/50"
              >
                <AlertTriangle className="w-10 h-10 text-red-300" />
              </motion.div>

              <div className="mb-1">
                <span className="bg-red-500/30 text-red-200 text-xs font-bold tracking-widest uppercase px-3 py-1 rounded-full border border-red-500/30">
                  🚨 URGENT REMINDER
                </span>
              </div>

              <h2 className="text-2xl font-black text-white mt-4 mb-2 leading-tight">
                {alertTask.title}
              </h2>

              <p className="text-red-200 text-sm mb-1 flex items-center justify-center gap-1.5">
                <Clock className="w-4 h-4" />
                Was due at {format(new Date(alertTask.dueDate), 'h:mm a, MMM d')}
              </p>
              <p className="text-red-300/80 text-xs mb-8">
                This task is overdue. Please complete it now!
              </p>

              {/* Action Buttons */}
              <div className="grid grid-cols-3 gap-2 mb-4">
                <button
                  onClick={() => snoozeAlert(5)}
                  className="flex flex-col items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white py-3 px-1 rounded-2xl font-semibold transition-all text-[11px]"
                >
                  <Bell className="w-3.5 h-3.5" />
                  Snooze 5m
                </button>
                <button
                  onClick={() => snoozeAlert(15)}
                  className="flex flex-col items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white py-3 px-1 rounded-2xl font-semibold transition-all text-[11px]"
                >
                  <Bell className="w-3.5 h-3.5" />
                  Snooze 15m
                </button>
                <button
                  onClick={() => snoozeAlert(60)}
                  className="flex flex-col items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white py-3 px-1 rounded-2xl font-semibold transition-all text-[11px]"
                >
                  <Bell className="w-3.5 h-3.5" />
                  Snooze 1h
                </button>
              </div>

              <button
                onClick={dismissAlert}
                className="w-full flex items-center justify-center gap-2 bg-white text-red-700 hover:bg-red-50 py-4 px-6 rounded-2xl font-bold transition-all text-base shadow-lg shadow-black/20"
              >
                <Check className="w-5 h-5" />
                Dismiss Alert
              </button>

              <button
                onClick={closeAlert}
                className="absolute top-4 right-4 p-2 text-red-300 hover:text-white transition-colors bg-white/10 rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
