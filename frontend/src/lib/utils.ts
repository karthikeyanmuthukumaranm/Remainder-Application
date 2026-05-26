import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// ─── Web Audio API alarm ───────────────────────────────────────────────────────
// volume: 0.0 – 1.0, escalates automatically based on escalation level
export function playAlarmSound(
  type: 'gentle' | 'urgent' | 'chime' = 'chime',
  volume: number = 0.5
) {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const vol = Math.min(1, Math.max(0.05, volume));

    if (type === 'chime') {
      const frequencies = [523.25, 659.25, 783.99, 1046.5];
      frequencies.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, ctx.currentTime + i * 0.15);
        gain.gain.linearRampToValueAtTime(vol * 0.6, ctx.currentTime + i * 0.15 + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.15 + 0.5);
        osc.start(ctx.currentTime + i * 0.15);
        osc.stop(ctx.currentTime + i * 0.15 + 0.5);
      });
    } else if (type === 'gentle') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.5);
      gain.gain.setValueAtTime(vol * 0.8, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.6);
    } else if (type === 'urgent') {
      // Escalating beep pattern with progressive volume
      const repeats = vol >= 0.9 ? 8 : vol >= 0.7 ? 6 : 4;
      for (let i = 0; i < repeats; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'square';
        osc.frequency.value = i % 2 === 0 ? 880 : 1100;
        gain.gain.setValueAtTime(0, ctx.currentTime + i * 0.25);
        gain.gain.linearRampToValueAtTime(vol * 0.4, ctx.currentTime + i * 0.25 + 0.04);
        gain.gain.linearRampToValueAtTime(vol * 0.4, ctx.currentTime + i * 0.25 + 0.18);
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + i * 0.25 + 0.22);
        osc.start(ctx.currentTime + i * 0.25);
        osc.stop(ctx.currentTime + i * 0.25 + 0.25);
      }
    }
  } catch (e) {
    console.warn('Audio not supported:', e);
  }
}

// Progressive volume: each escalation step raises volume (max 1.0)
export function getEscalatedVolume(escalationLevel: number): number {
  return Math.min(1.0, 0.3 + escalationLevel * 0.14);
}

// ─── Text-to-Speech ───────────────────────────────────────────────────────────
export function speakText(text: string, rate = 1.0, volume = 0.9) {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.pitch = 1.0;
    utterance.volume = volume;

    const setVoiceAndSpeak = () => {
      const voices = window.speechSynthesis.getVoices();
      // Look for a premium or natural English voice first
      const premiumVoice = voices.find(v =>
        v.lang.startsWith('en') &&
        (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Premium'))
      ) || voices.find(v => v.lang.startsWith('en'));

      if (premiumVoice) {
        utterance.voice = premiumVoice;
      }
      window.speechSynthesis.speak(utterance);
    };

    if (window.speechSynthesis.getVoices().length === 0) {
      window.speechSynthesis.onvoiceschanged = () => {
        setVoiceAndSpeak();
        window.speechSynthesis.onvoiceschanged = null;
      };
    } else {
      setVoiceAndSpeak();
    }
  }
}

// ─── Email Reminder ───────────────────────────────────────────────────────────
export async function sendEmailReminder(
  to: string,
  taskTitle: string,
  dueDate: string,
  minutesBefore: number
): Promise<{ success: boolean; simulated?: boolean; message?: string }> {
  try {
    const res = await fetch(`${API_URL}/api/notifications/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to,
        subject: `⏰ Reminder: ${taskTitle}`,
        body: `This is your Lumina reminder. Your task <strong>"${taskTitle}"</strong> is due ${
          minutesBefore === 0 ? 'NOW' : `in ${minutesBefore} minutes`
        }. Due at: ${new Date(dueDate).toLocaleString()}.`,
      }),
    });
    return await res.json();
  } catch {
    return { success: false, message: 'Network error' };
  }
}

// ─── WhatsApp Reminder ────────────────────────────────────────────────────────
export async function sendWhatsAppReminder(
  phone: string,
  taskTitle: string,
  dueDate: string,
  minutesBefore: number
): Promise<{ success: boolean; simulated?: boolean; message?: string }> {
  try {
    const res = await fetch(`${API_URL}/api/notifications/whatsapp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: phone,
        message: `"${taskTitle}" is due ${minutesBefore === 0 ? 'NOW' : `in ${minutesBefore} min`} (${new Date(dueDate).toLocaleTimeString()})`,
      }),
    });
    return await res.json();
  } catch {
    return { success: false, message: 'Network error' };
  }
}

// ─── Biometric Authentication ─────────────────────────────────────────────────
export async function isBiometricAvailable(): Promise<boolean> {
  try {
    if (!window.PublicKeyCredential) return false;
    const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    return available;
  } catch {
    return false;
  }
}

export async function authenticateWithBiometric(): Promise<boolean> {
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);

    const credential = await navigator.credentials.get({
      publicKey: {
        challenge,
        timeout: 30000,
        userVerification: 'required',
        rpId: window.location.hostname || 'localhost',
      },
    } as any);

    return !!credential;
  } catch (e) {
    console.warn('Biometric auth failed:', e);
    return false;
  }
}

// ─── Utility Helpers ──────────────────────────────────────────────────────────
export function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  if (hour < 21) return 'Good Evening';
  return 'Good Night';
}

export function getGreetingEmoji(): string {
  const hour = new Date().getHours();
  if (hour < 12) return '☀️';
  if (hour < 17) return '🌤️';
  if (hour < 21) return '🌅';
  return '🌙';
}
