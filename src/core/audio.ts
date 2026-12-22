/** Subtle tactile Web Audio API chimes (zero external audio files, mute-friendly). */

let muted = false;
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (muted || typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setAudioMuted(next: boolean): void {
  muted = next;
}

export function isAudioMuted(): boolean {
  return muted;
}

function playTone(freq: number, delaySec: number, durSec: number, gainPeak = 0.06, type: OscillatorType = "sine"): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durSec + 0.02);
}

export function playPaymentApproved(): void {
  playTone(587.33, 0, 0.22, 0.055);      // D5
  playTone(880.0, 0.08, 0.34, 0.065);    // A5
}

export function playMilestoneReleased(): void {
  playTone(523.25, 0, 0.2, 0.05);        // C5
  playTone(659.25, 0.07, 0.22, 0.055);   // E5
  playTone(1046.5, 0.14, 0.42, 0.07);    // C6
}

export function playReceiptVerified(): void {
  playTone(783.99, 0, 0.18, 0.05);       // G5
  playTone(1174.66, 0.09, 0.3, 0.055);   // D6
}

export function playDisputeAlert(): void {
  playTone(311.13, 0, 0.22, 0.06, "triangle");
  playTone(233.08, 0.14, 0.32, 0.06, "triangle");
}
