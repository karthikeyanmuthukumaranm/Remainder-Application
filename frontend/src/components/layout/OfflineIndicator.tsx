import { useState, useEffect } from 'react';
import { WifiOff, Wifi } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showOnlineBanner, setShowOnlineBanner] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowOnlineBanner(true);
      setTimeout(() => setShowOnlineBanner(false), 3000);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setShowOnlineBanner(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <AnimatePresence>
      {/* Offline banner */}
      {!isOnline && (
        <motion.div
          key="offline"
          initial={{ y: -60 }}
          animate={{ y: 0 }}
          exit={{ y: -60 }}
          className="fixed top-0 inset-x-0 z-[200] flex items-center justify-center gap-2 bg-rose-600 text-white py-2.5 text-sm font-medium shadow-lg"
        >
          <WifiOff className="w-4 h-4" />
          You are offline — Tasks cached locally, reminders still active
        </motion.div>
      )}
      {/* Back-online flash */}
      {showOnlineBanner && (
        <motion.div
          key="online"
          initial={{ y: -60 }}
          animate={{ y: 0 }}
          exit={{ y: -60 }}
          className="fixed top-0 inset-x-0 z-[200] flex items-center justify-center gap-2 bg-emerald-600 text-white py-2.5 text-sm font-medium shadow-lg"
        >
          <Wifi className="w-4 h-4" />
          Back online — Syncing your tasks...
        </motion.div>
      )}
    </AnimatePresence>
  );
}
