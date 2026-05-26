import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Sparkles, X, Send, Check, Loader2, Edit3 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { API_URL, speakText } from '../../lib/utils';
import { format } from 'date-fns';
import { taskStore } from '../../lib/taskStore';
import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

interface AIVoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCommandProcessed: () => void;
}

interface ParsedTask {
  title: string;
  dueDate: string;
  priority: 'low' | 'medium' | 'high';
  repeat: string;
  status: 'pending' | 'completed' | 'missed';
  subtasks: { title: string; completed: boolean }[];
}

function parseCommandOffline(command: string): ParsedTask {
  const text = command.toLowerCase();
  
  // 1. Priority
  let priority: 'low' | 'medium' | 'high' = 'medium';
  if (text.includes('urgent') || text.includes('high') || text.includes('important')) {
    priority = 'high';
  } else if (text.includes('low') || text.includes('relax')) {
    priority = 'low';
  }

  // 2. Repeat
  let repeat = 'none';
  if (text.includes('daily') || text.includes('every day')) {
    repeat = 'daily';
  } else if (text.includes('weekly') || text.includes('every week')) {
    repeat = 'weekly';
  } else if (text.includes('monthly') || text.includes('every month')) {
    repeat = 'monthly';
  }

  // 3. Due Date
  let dueDate = new Date();
  dueDate.setHours(dueDate.getHours() + 1, 0, 0, 0); // default to 1 hour from now

  if (text.includes('tomorrow')) {
    dueDate.setDate(dueDate.getDate() + 1);
  } else if (text.includes('day after tomorrow')) {
    dueDate.setDate(dueDate.getDate() + 2);
  } else if (text.includes('next week')) {
    dueDate.setDate(dueDate.getDate() + 7);
  } else {
    // Weekdays
    const daysOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    for (let i = 0; i < 7; i++) {
      if (text.includes(daysOfWeek[i])) {
        const currentDay = dueDate.getDay();
        const targetDay = i;
        let daysToAdd = targetDay - currentDay;
        if (daysToAdd <= 0) daysToAdd += 7;
        dueDate.setDate(dueDate.getDate() + daysToAdd);
        break;
      }
    }
  }

  if (text.includes('morning')) {
    dueDate.setHours(9, 0, 0, 0);
  } else if (text.includes('afternoon')) {
    dueDate.setHours(14, 0, 0, 0);
  } else if (text.includes('evening')) {
    dueDate.setHours(18, 0, 0, 0);
  } else if (text.includes('night')) {
    dueDate.setHours(21, 0, 0, 0);
  }

  // Time format (e.g., at 4 PM, 4pm, 10:30 am)
  const timeRegex = /(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i;
  const match = command.match(timeRegex);
  if (match) {
    let hour = parseInt(match[1]);
    const minute = match[2] ? parseInt(match[2]) : 0;
    const ampm = match[3].toLowerCase();
    if (ampm === 'pm' && hour < 12) hour += 12;
    if (ampm === 'am' && hour === 12) hour = 0;
    dueDate.setHours(hour, minute, 0, 0);
  }

  // 4. Extract Title
  let title = command
    .replace(/add\s+task/i, '')
    .replace(/remind\s+me/i, '')
    .replace(/create\s+task/i, '')
    .replace(/tomorrow/i, '')
    .replace(/day\s+after\s+tomorrow/i, '')
    .replace(/next\s+week/i, '')
    .replace(/urgent/i, '')
    .replace(/high/i, '')
    .replace(/low/i, '')
    .replace(/daily/i, '')
    .replace(/weekly/i, '')
    .replace(/monthly/i, '')
    .replace(/every\s+day/i, '')
    .replace(/every\s+week/i, '')
    .replace(/every\s+month/i, '')
    .replace(/morning/i, '')
    .replace(/afternoon/i, '')
    .replace(/evening/i, '')
    .replace(/night/i, '');

  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  dayNames.forEach(d => {
    const reg = new RegExp(d, 'gi');
    title = title.replace(reg, '');
  });

  title = title.replace(timeRegex, '');
  title = title.trim();
  title = title.replace(/^(at|on|to|for|in)\s+/i, '');
  title = title.replace(/\s+(at|on|to|for|in)$/i, '');
  title = title.trim();

  if (title) {
    title = title.charAt(0).toUpperCase() + title.slice(1);
  } else {
    title = "Voice Task";
  }

  return {
    title,
    dueDate: dueDate.toISOString(),
    priority,
    repeat,
    status: 'pending',
    subtasks: []
  };
}

function formatDueDateForSpeech(dueDateStr: string): string {
  try {
    const d = new Date(dueDateStr);
    const now = new Date();
    const isToday = d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    const tomorrow = new Date();
    tomorrow.setDate(now.getDate() + 1);
    const isTomorrow = d.getDate() === tomorrow.getDate() && d.getMonth() === tomorrow.getMonth() && d.getFullYear() === tomorrow.getFullYear();

    const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (isToday) {
      return `${timeStr} today`;
    } else if (isTomorrow) {
      return `${timeStr} tomorrow`;
    } else {
      const dateStr = d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
      return `on ${dateStr} at ${timeStr}`;
    }
  } catch {
    return 'later';
  }
}

export function AIVoiceModal({ isOpen, onClose, onCommandProcessed }: AIVoiceModalProps) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [typedInput, setTypedInput] = useState('');
  const [processing, setProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [parsedTask, setParsedTask] = useState<ParsedTask | null>(null);
  const [inputMode, setInputMode] = useState<'voice' | 'text'>('voice');
  const recognitionRef = useRef<any>(null);
  const latestTranscriptRef = useRef('');

  useEffect(() => {
    if (!isOpen) {
      setIsListening(false);
      setTranscript('');
      latestTranscriptRef.current = '';
      setTypedInput('');
      setProcessing(false);
      setSuccess(false);
      setParsedTask(null);
      setInputMode('voice');
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      if (Capacitor.isNativePlatform()) {
        SpeechRecognition.stop().catch(() => {});
        SpeechRecognition.removeAllListeners().catch(() => {});
      }
    }
  }, [isOpen]);

  const startListening = async () => {
    setTranscript('');
    latestTranscriptRef.current = '';

    if (Capacitor.isNativePlatform()) {
      try {
        const permStatus = await SpeechRecognition.checkPermissions();
        if (permStatus.speechRecognition !== 'granted') {
          const reqStatus = await SpeechRecognition.requestPermissions();
          if (reqStatus.speechRecognition !== 'granted') {
            alert('Microphone permission denied. Please allow microphone access in your device settings.');
            setInputMode('text');
            return;
          }
        }

        const { available } = await SpeechRecognition.available();
        if (!available) {
          alert('Speech recognition is not available on this device.');
          setInputMode('text');
          return;
        }

        setIsListening(true);
        
        await SpeechRecognition.removeAllListeners();

        await SpeechRecognition.addListener('partialResults', (data: { matches: string[] }) => {
          if (data.matches && data.matches.length > 0) {
            const text = data.matches[0];
            setTranscript(text);
            latestTranscriptRef.current = text;
          }
        });

        await SpeechRecognition.addListener('listeningState', (data: { status: "started" | "stopped"; }) => {
          if (data.status === 'stopped') {
            setIsListening(false);
            const finalText = latestTranscriptRef.current;
            if (finalText) {
              handleProcessCommand(finalText);
            }
          }
        });

        await SpeechRecognition.start({
          language: 'en-US',
          maxResults: 1,
          partialResults: true,
          popup: false,
        });

      } catch (error: any) {
        console.error('Native speech recognition error:', error);
        alert(`Voice assistant error: ${error.message || 'unknown'}. Switching to typing mode.`);
        setIsListening(false);
        setInputMode('text');
      }
    } else {
      if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        alert('Speech recognition not supported in this browser. Use Chrome.');
        setInputMode('text');
        return;
      }
      const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognitionClass();
      recognitionRef.current = recognition;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        let interim = '';
        let final = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) final += event.results[i][0].transcript;
          else interim += event.results[i][0].transcript;
        }
        const text = final || interim;
        setTranscript(text);
        latestTranscriptRef.current = text;
      };
      recognition.onend = () => {
        setIsListening(false);
        if (latestTranscriptRef.current) {
          handleProcessCommand(latestTranscriptRef.current);
        }
      };
      recognition.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          alert('Microphone permission denied. Please allow microphone access in your device settings.');
        } else {
          alert(`Voice assistant error: ${event.error || 'unknown'}. Switching to typing mode.`);
        }
        setIsListening(false);
        setInputMode('text');
      };
      recognition.start();
    }
  };

  const stopListening = async () => {
    setIsListening(false);
    if (Capacitor.isNativePlatform()) {
      try {
        await SpeechRecognition.stop();
      } catch (e) {
        console.error('Error stopping native speech recognition:', e);
      }
    } else {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    }
  };

  const handleProcessCommand = async (commandText: string) => {
    if (!commandText.trim()) return;
    setProcessing(true);
    setParsedTask(null);
    try {
      const res = await fetch(`${API_URL}/api/ai/parse-command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: commandText }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.task && data.parsed) {
          // Add to local taskStore (for offline compliance)
          const createdTask = taskStore.create(data.parsed);
          setParsedTask(createdTask);
          setSuccess(true);
          speakConfirmation(createdTask.title, createdTask.dueDate);
          onCommandProcessed();
          setTimeout(() => onClose(), 2500);
          return;
        }
      }
      throw new Error("Backend offline or error");
    } catch {
      // Offline fallback processing
      console.log("Processing command offline:", commandText);
      const parsed = parseCommandOffline(commandText);
      const createdTask = taskStore.create(parsed);
      setParsedTask(createdTask);
      setSuccess(true);
      speakConfirmation(createdTask.title, createdTask.dueDate);
      onCommandProcessed();
      setTimeout(() => onClose(), 2500);
    } finally {
      setProcessing(false);
    }
  };

  const speakConfirmation = (taskTitle: string, dueDateStr: string) => {
    try {
      const when = formatDueDateForSpeech(dueDateStr);
      speakText(`Got it! I've scheduled "${taskTitle}" for ${when}.`, 1.0, 0.9);
    } catch (e) {
      console.warn('Speech synthesis confirmation failed:', e);
    }
  };

  const examples = [
    'Add task tomorrow 4 PM create PPT',
    'Remind me next Friday urgent submit report',
    'Add daily task review emails morning',
    'Create task this evening prepare for meeting',
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md"
        >
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            className="bg-white dark:bg-[#0f172a] w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden relative"
          >
            <button onClick={onClose} className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors bg-slate-100 dark:bg-slate-800 rounded-full z-10">
              <X className="w-4 h-4" />
            </button>

            <div className="p-7 flex flex-col items-center text-center">
              {/* Header */}
              <div className="flex items-center gap-2 mb-5">
                <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">AI Assistant</h2>
              </div>

              {/* Mode Tabs */}
              <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl mb-6 w-full max-w-xs">
                <button
                  onClick={() => setInputMode('voice')}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-1.5 ${inputMode === 'voice' ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white' : 'text-slate-500'}`}
                >
                  <Mic className="w-3.5 h-3.5" /> Voice
                </button>
                <button
                  onClick={() => setInputMode('text')}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-1.5 ${inputMode === 'text' ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white' : 'text-slate-500'}`}
                >
                  <Edit3 className="w-3.5 h-3.5" /> Type
                </button>
              </div>

              {/* Success state */}
              {success && parsedTask ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="w-full"
                >
                  <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Check className="w-8 h-8 text-emerald-500" />
                  </div>
                  <p className="font-bold text-slate-900 dark:text-white mb-3">Task Created!</p>
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 text-left space-y-2">
                    <p className="text-sm font-semibold text-slate-800 dark:text-white">📌 {parsedTask.title}</p>
                    <p className="text-xs text-slate-500">📅 {format(new Date(parsedTask.dueDate), 'EEEE, MMM d, h:mm a')}</p>
                    <p className="text-xs text-slate-500">⚡ {parsedTask.priority} priority</p>
                    {parsedTask.repeat !== 'none' && <p className="text-xs text-slate-500">🔄 Repeats {parsedTask.repeat}</p>}
                  </div>
                </motion.div>
              ) : inputMode === 'voice' ? (
                /* Voice Mode */
                <div className="flex flex-col items-center w-full">
                  {/* Mic button */}
                  <div className="relative w-24 h-24 mb-5 flex items-center justify-center">
                    {isListening && (
                      <>
                        <motion.div animate={{ scale: [1, 1.3, 1], opacity: [0.4, 0.1, 0.4] }} transition={{ duration: 1, repeat: Infinity }} className="absolute inset-0 bg-indigo-500/20 rounded-full" />
                        <motion.div animate={{ scale: [1, 1.6, 1], opacity: [0.2, 0.05, 0.2] }} transition={{ duration: 1, repeat: Infinity, delay: 0.2 }} className="absolute inset-0 bg-indigo-500/10 rounded-full" />
                      </>
                    )}
                    <button
                      onClick={isListening ? stopListening : startListening}
                      disabled={processing}
                      className={`w-20 h-20 rounded-full flex items-center justify-center text-white shadow-xl transition-all hover:scale-105 active:scale-95 ${
                        isListening ? 'bg-rose-500 shadow-rose-500/30' : 'bg-gradient-to-br from-indigo-500 to-purple-600 shadow-indigo-500/30'
                      }`}
                    >
                      {processing ? <Loader2 className="w-8 h-8 animate-spin" /> : isListening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
                    </button>
                  </div>

                  {/* Waveform when listening */}
                  {isListening && (
                    <div className="flex items-center gap-1 mb-4 h-8">
                      {[...Array(8)].map((_, i) => (
                        <div key={i} className="w-1.5 bg-indigo-500 rounded-full wave-bar" style={{ height: '60%' }} />
                      ))}
                    </div>
                  )}

                  <p className="font-semibold text-slate-900 dark:text-white text-sm mb-1">
                    {processing ? 'AI is processing...' : isListening ? 'Listening...' : 'Tap to speak'}
                  </p>
                  <p className="text-slate-500 text-sm min-h-[2rem] text-center px-4">
                    {transcript || (processing ? 'Creating your task with AI...' : '')}
                  </p>
                </div>
              ) : (
                /* Text Mode */
                <div className="w-full">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder='e.g. "Add task tomorrow 4 PM create PPT"'
                      value={typedInput}
                      onChange={e => setTypedInput(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') handleProcessCommand(typedInput); }}
                      autoFocus
                      className="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 pr-12 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                    />
                    <button
                      onClick={() => handleProcessCommand(typedInput)}
                      disabled={!typedInput.trim() || processing}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full flex items-center justify-center transition-colors disabled:opacity-40"
                    >
                      {processing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Example phrases */}
              {!success && !processing && !isListening && (
                <div className="mt-5 w-full text-left">
                  <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-2.5">Try saying:</p>
                  <div className="space-y-1.5">
                    {examples.map((ex, i) => (
                      <button
                        key={i}
                        onClick={() => { setTypedInput(ex); setInputMode('text'); }}
                        className="w-full text-left text-xs bg-slate-50 dark:bg-slate-800/50 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 border border-slate-200 dark:border-slate-700 hover:border-indigo-200 dark:hover:border-indigo-700 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-xl px-3 py-2 transition-all"
                      >
                        "{ex}"
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
