import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock, Bell, Shield, Info, ChevronRight, Check, Eye, EyeOff,
  Sun, BedDouble, Trash2, Download, Upload, Mail, MessageCircle, Phone, Send
} from 'lucide-react';
import { useNotification } from '../../context/NotificationProvider';
import { cn, isBiometricAvailable, authenticateWithBiometric } from '../../lib/utils';
import { requestNotificationPermission, scheduleAllTaskNotifications } from '../../lib/backgroundNotifications';
import { toast } from '../../lib/toast';
import { taskStore } from '../../lib/taskStore';

interface SettingsViewProps {
  darkMode: boolean;
  setDarkMode: (v: boolean) => void;
}

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className={cn('w-12 h-6 rounded-full transition-colors relative flex-shrink-0', value ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700')}
    >
      <motion.div
        animate={{ x: value ? 24 : 2 }}
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        className="w-5 h-5 bg-white rounded-full shadow absolute top-0.5"
      />
    </button>
  );
}

export function SettingsView({ darkMode, setDarkMode }: SettingsViewProps) {
  const { permission, soundEnabled, setSoundEnabled } = useNotification();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // PIN change
  const [pinStep, setPinStep] = useState<'idle' | 'enter-current' | 'enter-new' | 'confirm-new'>('idle');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSuccess, setPinSuccess] = useState(false);
  const [showPin, setShowPin] = useState(false);

  // Biometric
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(() => localStorage.getItem('biometricEnabled') === 'true');

  // Email
  const [emailEnabled, setEmailEnabled] = useState(() => localStorage.getItem('emailEnabled') === 'true');
  const [emailAddress, setEmailAddress] = useState(() => localStorage.getItem('emailAddress') || '');
  useEffect(() => { localStorage.setItem('emailEnabled', String(emailEnabled)); }, [emailEnabled]);
  useEffect(() => { localStorage.setItem('emailAddress', emailAddress); }, [emailAddress]);

  // WhatsApp
  const [waEnabled, setWaEnabled] = useState(() => localStorage.getItem('whatsappEnabled') === 'true');
  const [waPhone, setWaPhone] = useState(() => localStorage.getItem('whatsappPhone') || '');
  useEffect(() => { localStorage.setItem('whatsappEnabled', String(waEnabled)); }, [waEnabled]);
  useEffect(() => { localStorage.setItem('whatsappPhone', waPhone); }, [waPhone]);

  // SMS
  const [smsEnabled, setSmsEnabled] = useState(() => localStorage.getItem('smsEnabled') === 'true');
  const [smsPhone, setSmsPhone] = useState(() => localStorage.getItem('smsPhone') || '');
  useEffect(() => { localStorage.setItem('smsEnabled', String(smsEnabled)); }, [smsEnabled]);
  useEffect(() => { localStorage.setItem('smsPhone', smsPhone); }, [smsPhone]);

  // Sleep Mode
  const [sleepModeEnabled, setSleepModeEnabled] = useState(() => localStorage.getItem('sleepModeEnabled') === 'true');
  const [sleepStart, setSleepStart] = useState(() => localStorage.getItem('sleepStart') || '23');
  const [sleepEnd, setSleepEnd] = useState(() => localStorage.getItem('sleepEnd') || '7');
  useEffect(() => { localStorage.setItem('sleepModeEnabled', String(sleepModeEnabled)); }, [sleepModeEnabled]);
  useEffect(() => { localStorage.setItem('sleepStart', sleepStart); }, [sleepStart]);
  useEffect(() => { localStorage.setItem('sleepEnd', sleepEnd); }, [sleepEnd]);

  // User name
  const [userName, setUserName] = useState(() => localStorage.getItem('lumina-username') || '');
  const [editingName, setEditingName] = useState(false);

  useEffect(() => { isBiometricAvailable().then(setBiometricAvailable); }, []);

  const storedPin = localStorage.getItem('lumina-pin') || '1234';

  const handleCurrentPinSubmit = () => {
    if (currentPin !== storedPin) { setPinError('Incorrect PIN'); setCurrentPin(''); return; }
    setPinError(''); setPinStep('enter-new');
  };
  const handleNewPinSubmit = () => {
    if (newPin.length < 4) { setPinError('PIN must be at least 4 digits'); return; }
    setPinError(''); setPinStep('confirm-new');
  };
  const handleConfirmPinSubmit = () => {
    if (confirmPin !== newPin) { setPinError('PINs do not match'); setConfirmPin(''); return; }
    localStorage.setItem('lumina-pin', newPin);
    setPinSuccess(true); setPinStep('idle');
    toast.success('✅ PIN updated successfully!');
    setTimeout(() => setPinSuccess(false), 3000);
  };

  const handleToggleBiometric = async () => {
    if (!biometricEnabled) {
      const success = await authenticateWithBiometric();
      if (success) {
        setBiometricEnabled(true);
        localStorage.setItem('biometricEnabled', 'true');
        toast.success('✅ Biometric lock enabled!');
      } else {
        toast.error('Biometric not supported on this device');
      }
    } else {
      setBiometricEnabled(false);
      localStorage.setItem('biometricEnabled', 'false');
      toast.info('Biometric lock disabled');
    }
  };

  const handleEnableNotifications = async () => {
    const granted = await requestNotificationPermission();
    if (granted) {
      const count = await scheduleAllTaskNotifications();
      toast.success(`🔔 ${count > 0 ? `${count} reminders scheduled!` : 'Notifications enabled!'}`);
    }
  };

  // Test Email — opens native mail app with pre-filled message (no backend needed!)
  const handleTestEmail = () => {
    if (!emailAddress) { toast.error('Enter your email address first'); return; }
    const subject = encodeURIComponent('✅ Nexora Test — Email Reminders Working!');
    const body = encodeURIComponent('This is a test from your Nexora app.\n\nYour email reminders are configured correctly. You will receive task reminders at this address when tasks are due.\n\n— Nexora Smart Reminder App');
    window.open(`mailto:${emailAddress}?subject=${subject}&body=${body}`, '_blank');
    toast.success('📧 Opening mail app...');
  };

  // Test WhatsApp — opens WhatsApp with pre-filled message (no backend needed!)
  const handleTestWhatsApp = () => {
    const phone = waPhone.replace(/\D/g, ''); // strip non-digits
    if (!phone) { toast.error('Enter your WhatsApp number first'); return; }
    const msg = encodeURIComponent('✅ Nexora Test: Your WhatsApp reminders are working! You will receive task alerts on this number.');
    window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
    toast.success('💬 Opening WhatsApp...');
  };

  // Test SMS — opens SMS app with pre-filled message (no backend needed!)
  const handleTestSMS = () => {
    if (!smsPhone) { toast.error('Enter your phone number first'); return; }
    const msg = encodeURIComponent('Nexora Test: Your SMS reminders are working! You will receive task alerts on this number.');
    window.open(`sms:${smsPhone}?body=${msg}`, '_blank');
    toast.success('📱 Opening SMS app...');
  };

  const handleDarkModeToggle = (v: boolean) => {
    setDarkMode(v);
    if (v) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    localStorage.setItem('lumina-dark', String(v));
    toast.info(v ? '🌙 Dark mode on' : '☀️ Light mode on');
  };

  const handleExportData = () => {
    const data = {
      tasks: taskStore.getAll(),
      habits: JSON.parse(localStorage.getItem('lumina-habits') || '[]'),
      moods: JSON.parse(localStorage.getItem('lumina-moods') || '[]'),
      goals: JSON.parse(localStorage.getItem('lumina-goals') || '[]'),
      notes: JSON.parse(localStorage.getItem('lumina-notes') || '[]'),
      expenses: JSON.parse(localStorage.getItem('lumina-expense-reminders') || '[]'),
      exportedAt: new Date().toISOString(),
    };
    const jsonString = JSON.stringify(data, null, 2);
    const fileName = `nexora-backup-${new Date().toLocaleDateString('en-IN').replace(/\//g, '-')}.json`;

    const fallbackDownload = () => {
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('📦 Data exported (browser download)!');
    };

    // Use Web Share API if possible (standard way for Capacitor to export files)
    if (navigator.share && navigator.canShare) {
      try {
        const file = new File([jsonString], fileName, { type: 'application/json' });
        if (navigator.canShare({ files: [file] })) {
          navigator.share({
            files: [file],
            title: 'Nexora Data Backup',
            text: 'Here is your Nexora data backup file.',
          })
          .then(() => toast.success('📦 Backup shared!'))
          .catch((err) => {
            console.warn('Share failed or cancelled:', err);
            if (err.name !== 'AbortError') {
              fallbackDownload();
            }
          });
          return;
        }
      } catch (shareErr) {
        console.warn('Error sharing backup:', shareErr);
      }
    }

    fallbackDownload();
  };

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target?.result as string);
        if (data.tasks) localStorage.setItem('lumina-tasks', JSON.stringify(data.tasks));
        if (data.habits) localStorage.setItem('lumina-habits', JSON.stringify(data.habits));
        if (data.moods) localStorage.setItem('lumina-moods', JSON.stringify(data.moods));
        if (data.goals) localStorage.setItem('lumina-goals', JSON.stringify(data.goals));
        if (data.notes) localStorage.setItem('lumina-notes', JSON.stringify(data.notes));
        if (data.expenses) localStorage.setItem('lumina-expense-reminders', JSON.stringify(data.expenses));
        toast.success('✅ Data restored! Reloading...');
        setTimeout(() => window.location.reload(), 1500);
      } catch { toast.error('Invalid backup file'); }
    };
    reader.readAsText(file);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-24">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm">Customize your Nexora experience</p>
      </div>

      {/* PIN Change Flow */}
      <AnimatePresence>
        {pinStep !== 'idle' && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Lock className="w-4 h-4 text-indigo-600" />
              <h3 className="font-semibold text-indigo-900 dark:text-indigo-200">
                {pinStep === 'enter-current' ? 'Enter Current PIN' : pinStep === 'enter-new' ? 'Enter New PIN' : 'Confirm New PIN'}
              </h3>
            </div>
            <div className="relative">
              <input type={showPin ? 'text' : 'password'} inputMode="numeric" maxLength={8}
                placeholder="Enter PIN..."
                value={pinStep === 'enter-current' ? currentPin : pinStep === 'enter-new' ? newPin : confirmPin}
                onChange={e => {
                  const val = e.target.value.replace(/\D/g, '');
                  if (pinStep === 'enter-current') setCurrentPin(val);
                  else if (pinStep === 'enter-new') setNewPin(val);
                  else setConfirmPin(val);
                  setPinError('');
                }}
                className="w-full bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 rounded-xl px-4 py-3 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/30 tracking-widest text-lg font-mono" />
              <button onClick={() => setShowPin(!showPin)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {pinError && <p className="text-rose-500 text-sm mt-2">{pinError}</p>}
            <div className="flex gap-2 mt-3">
              <button onClick={() => setPinStep('idle')} className="px-4 py-2 text-sm text-slate-600 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">Cancel</button>
              <button onClick={pinStep === 'enter-current' ? handleCurrentPinSubmit : pinStep === 'enter-new' ? handleNewPinSubmit : handleConfirmPinSubmit}
                className="px-4 py-2 text-sm bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl font-medium">Continue</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Profile */}
      <Section title="Profile" icon={Shield}>
        <div className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white text-xl font-bold flex-shrink-0">
              {userName.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              {editingName ? (
                <div className="flex items-center gap-2 w-full">
                  <input value={userName} onChange={e => setUserName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { localStorage.setItem('lumina-username', userName); setEditingName(false); toast.success('✅ Name saved!'); } }}
                    autoFocus placeholder="Your name..."
                    className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-800 border border-indigo-300 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white outline-none" />
                  <button onClick={() => { localStorage.setItem('lumina-username', userName); setEditingName(false); toast.success('✅ Name saved!'); }}
                    className="p-2.5 bg-indigo-600 text-white rounded-xl font-medium flex items-center justify-center flex-shrink-0"
                    title="Save">
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white truncate">{userName || 'Tap to set your name'}</p>
                  <button onClick={() => setEditingName(true)} className="text-xs text-indigo-500 mt-0.5">Edit name</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </Section>

      {/* Security */}
      <Section title="Security" icon={Shield}>
        <SettingRow label="Change PIN" description="Update your app lock PIN" onClick={() => setPinStep('enter-current')} right={<ChevronRight className="w-4 h-4 text-slate-400" />} />
        <SettingRow
          label="Biometric Lock"
          description={biometricAvailable ? (biometricEnabled ? '✅ Fingerprint/Face ID enabled' : 'Use biometrics instead of PIN') : 'Not available on this device'}
          right={biometricAvailable
            ? <Toggle value={biometricEnabled} onChange={handleToggleBiometric} />
            : <span className="text-xs text-slate-400">Not supported</span>
          }
        />
      </Section>

      {/* Appearance */}
      <Section title="Appearance" icon={Sun}>
        <SettingRow label="Dark Mode" description={darkMode ? '🌙 Dark theme active' : '☀️ Light theme active'}
          right={<Toggle value={darkMode} onChange={handleDarkModeToggle} />} />
      </Section>

      {/* Push Notifications */}
      <Section title="Push Notifications" icon={Bell}>
        <SettingRow label="Sound Alerts" description={soundEnabled ? 'Alarm sounds enabled' : 'Alarm sounds muted'}
          right={<Toggle value={soundEnabled} onChange={setSoundEnabled} />} />
        <SettingRow
          label="Background Notifications"
          description={permission === 'granted' ? '✅ Fires even when app is closed' : '⚠️ Tap Enable — required for reminders'}
          right={
            permission === 'granted'
              ? <button onClick={handleEnableNotifications} className="text-xs bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-3 py-1.5 rounded-lg font-medium">Reschedule</button>
              : <button onClick={handleEnableNotifications} className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg font-medium">Enable</button>
          }
        />
      </Section>

      {/* Email Reminders */}
      <Section title="Email Reminders" icon={Mail}>
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Enable Email Reminders</p>
              <p className="text-xs text-slate-500">Receive task alerts via email</p>
            </div>
            <Toggle value={emailEnabled} onChange={setEmailEnabled} />
          </div>
          {emailEnabled && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-3 overflow-hidden">
              <div className="flex gap-2">
                <input type="email" placeholder="your@email.com" value={emailAddress}
                  onChange={e => setEmailAddress(e.target.value)}
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500" />
                <button onClick={handleTestEmail} disabled={!emailAddress}
                  className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-medium transition-colors disabled:opacity-40">
                  <Send className="w-3.5 h-3.5" /> Test
                </button>
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-500/10 rounded-2xl p-3 text-xs text-emerald-700 dark:text-emerald-300">
                ✅ <strong>Works offline!</strong> Tapping "Test" opens your mail app with a pre-filled message. Email reminders open your mail app automatically when tasks are due.
              </div>
            </motion.div>
          )}
        </div>
      </Section>

      {/* WhatsApp Reminders */}
      <Section title="WhatsApp Reminders" icon={MessageCircle}>
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Enable WhatsApp Reminders</p>
              <p className="text-xs text-slate-500">Get task alerts on WhatsApp</p>
            </div>
            <Toggle value={waEnabled} onChange={setWaEnabled} />
          </div>
          {waEnabled && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-3 overflow-hidden">
              <div className="flex gap-2">
                <input type="tel" placeholder="+91XXXXXXXXXX" value={waPhone}
                  onChange={e => setWaPhone(e.target.value)}
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500" />
                <button onClick={handleTestWhatsApp} disabled={!waPhone}
                  className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-medium transition-colors disabled:opacity-40">
                  <Send className="w-3.5 h-3.5" /> Test
                </button>
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-500/10 rounded-2xl p-3 text-xs text-emerald-700 dark:text-emerald-300">
                ✅ <strong>Works offline!</strong> Uses WhatsApp's deeplink — no Twilio or backend needed. Tapping "Test" opens WhatsApp directly with a pre-filled reminder message.
              </div>
            </motion.div>
          )}
        </div>
      </Section>

      {/* SMS Alerts */}
      <Section title="SMS Alerts" icon={Phone}>
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Enable SMS Alerts</p>
              <p className="text-xs text-slate-500">Get task reminders via text message</p>
            </div>
            <Toggle value={smsEnabled} onChange={setSmsEnabled} />
          </div>
          {smsEnabled && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-3 overflow-hidden">
              <div className="flex gap-2">
                <input type="tel" placeholder="+91XXXXXXXXXX" value={smsPhone}
                  onChange={e => setSmsPhone(e.target.value)}
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500" />
                <button onClick={handleTestSMS} disabled={!smsPhone}
                  className="flex items-center gap-1.5 px-3 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-medium transition-colors disabled:opacity-40">
                  <Send className="w-3.5 h-3.5" /> Test
                </button>
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-500/10 rounded-2xl p-3 text-xs text-emerald-700 dark:text-emerald-300">
                ✅ <strong>Works offline!</strong> Uses your phone's native SMS app — no Twilio needed. Tapping "Test" opens your messages app with a pre-filled reminder text.
              </div>
            </motion.div>
          )}
        </div>
      </Section>

      {/* Sleep Mode */}
      <Section title="Sleep Mode" icon={BedDouble}>
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Auto Silence</p>
              <p className="text-xs text-slate-500">Pause all notifications during sleep hours</p>
            </div>
            <Toggle value={sleepModeEnabled} onChange={setSleepModeEnabled} />
          </div>
          {sleepModeEnabled && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-2 overflow-hidden">
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <p className="text-xs text-slate-500 mb-1">Sleep at</p>
                  <select value={sleepStart} onChange={e => setSleepStart(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none">
                    {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{i === 0 ? '12:00 AM' : i < 12 ? `${i}:00 AM` : i === 12 ? '12:00 PM' : `${i-12}:00 PM`}</option>)}
                  </select>
                </div>
                <div className="flex-1">
                  <p className="text-xs text-slate-500 mb-1">Wake at</p>
                  <select value={sleepEnd} onChange={e => setSleepEnd(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none">
                    {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{i === 0 ? '12:00 AM' : i < 12 ? `${i}:00 AM` : i === 12 ? '12:00 PM' : `${i-12}:00 PM`}</option>)}
                  </select>
                </div>
              </div>
              <p className="text-xs text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 rounded-xl p-3">
                🌙 Silent: {parseInt(sleepStart) < 12 ? `${sleepStart}:00 AM` : `${parseInt(sleepStart)-12 || 12}:00 PM`} → {parseInt(sleepEnd) < 12 ? `${sleepEnd}:00 AM` : `${parseInt(sleepEnd)-12 || 12}:00 PM`}
              </p>
            </motion.div>
          )}
        </div>
      </Section>

      {/* Data & Backup */}
      <Section title="Data & Backup" icon={Download}>
        <div className="p-4 space-y-3">
          <button onClick={handleExportData}
            className="w-full flex items-center gap-3 p-3.5 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-800 rounded-2xl text-indigo-700 dark:text-indigo-300 font-medium text-sm hover:bg-indigo-100 transition-colors active:scale-[0.98]">
            <Download className="w-5 h-5 flex-shrink-0" />
            <div className="text-left">
              <p className="font-semibold">Export All Data</p>
              <p className="text-xs opacity-70">Download tasks, habits, goals as JSON</p>
            </div>
          </button>
          <button onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center gap-3 p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-slate-700 dark:text-slate-300 font-medium text-sm hover:bg-slate-100 transition-colors active:scale-[0.98]">
            <Upload className="w-5 h-5 flex-shrink-0" />
            <div className="text-left">
              <p className="font-semibold">Restore from Backup</p>
              <p className="text-xs opacity-70">Import a previously exported JSON file</p>
            </div>
          </button>
          <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportData} className="hidden" />
        </div>
      </Section>

      {/* About */}
      <Section title="About" icon={Info}>
        <SettingRow label="Nexora v5.0" description="AI-powered Smart Reminder & Productivity App" right={<span className="text-xs text-indigo-500 font-bold">v5.0</span>} />
        <SettingRow label="Reset All Data" description="⚠️ Delete all tasks, habits, goals and settings"
          onClick={() => {
            if (confirm('⚠️ This will permanently delete ALL your data. This cannot be undone. Continue?')) {
              localStorage.clear();
              toast.info('All data cleared. Reloading...');
              setTimeout(() => window.location.reload(), 1500);
            }
          }}
          right={<Trash2 className="w-4 h-4 text-rose-400" />}
        />
      </Section>
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function Section({ title, icon: Icon, children }: { title: string; icon: any; children: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
      <div className="flex items-center gap-2 px-5 py-3 bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
        <Icon className="w-4 h-4 text-slate-500" />
        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{title}</span>
      </div>
      {children}
    </div>
  );
}

function SettingRow({ label, description, onClick, right }: { label: string; description: string; onClick?: () => void; right?: React.ReactNode }) {
  return (
    <div onClick={onClick}
      className={cn('flex items-center justify-between p-4 sm:p-5 border-b last:border-b-0 border-slate-100 dark:border-slate-800/50 transition-colors gap-3',
        onClick ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 active:bg-slate-100' : ''
      )}>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-slate-900 dark:text-white text-sm">{label}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{description}</p>
      </div>
      <div onClick={e => e.stopPropagation()} className="flex-shrink-0">{right}</div>
    </div>
  );
}
