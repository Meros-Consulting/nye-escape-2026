export type SoundEffect =
  | "unlock"
  | "wrong"
  | "hint"
  | "taskSolved"
  | "roomEscaped"
  | "gameComplete"
  | "cutsceneBeat"
  | "rewardUnlock"
  | "arScanSweep"
  | "arLockHot"
  | "arLockCold"
  | "arMaterialize"
  | "arChopper"
  | "arZombieThud";

const MUTE_STORAGE_KEY = "nye_escape_muted";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  return audioCtx;
}

/**
 * Must be called from a direct user gesture (e.g., tapping "Join Team")
 * so iOS Safari unlocks Web Audio playback.
 */
export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
}

export function isSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? "1" : "0");
  } catch {
    // ignore storage errors
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = "sine",
  gainPeak = 0.14,
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSound(effect: SoundEffect): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  switch (effect) {
    case "unlock":
      playTone(ctx, 440, 0, 0.16, "triangle", 0.12);
      playTone(ctx, 659.25, 0.1, 0.24, "triangle", 0.14);
      break;
    case "wrong":
      playTone(ctx, 196, 0, 0.16, "sine", 0.12);
      playTone(ctx, 164.81, 0.11, 0.2, "sine", 0.1);
      break;
    case "hint":
      playTone(ctx, 587.33, 0, 0.22, "sine", 0.1);
      playTone(ctx, 880, 0.12, 0.28, "sine", 0.08);
      break;
    case "taskSolved":
      playTone(ctx, 523.25, 0, 0.14, "triangle", 0.13);
      playTone(ctx, 659.25, 0.09, 0.16, "triangle", 0.13);
      playTone(ctx, 783.99, 0.18, 0.26, "triangle", 0.15);
      break;
    case "roomEscaped":
      playTone(ctx, 523.25, 0, 0.16, "triangle", 0.13);
      playTone(ctx, 659.25, 0.1, 0.16, "triangle", 0.13);
      playTone(ctx, 783.99, 0.2, 0.18, "triangle", 0.14);
      playTone(ctx, 1046.5, 0.3, 0.42, "triangle", 0.16);
      break;
    case "gameComplete":
      playTone(ctx, 523.25, 0, 0.18, "triangle", 0.14);
      playTone(ctx, 659.25, 0.12, 0.18, "triangle", 0.14);
      playTone(ctx, 783.99, 0.24, 0.18, "triangle", 0.14);
      playTone(ctx, 1046.5, 0.36, 0.35, "triangle", 0.16);
      playTone(ctx, 1318.5, 0.52, 0.55, "sine", 0.14);
      break;
    case "cutsceneBeat":
      playTone(ctx, 392, 0, 0.12, "sine", 0.08);
      playTone(ctx, 523.25, 0.08, 0.16, "sine", 0.07);
      break;
    case "rewardUnlock":
      playTone(ctx, 659.25, 0, 0.14, "triangle", 0.13);
      playTone(ctx, 880, 0.09, 0.18, "triangle", 0.13);
      playTone(ctx, 1174.66, 0.18, 0.34, "sine", 0.14);
      break;
    case "arScanSweep":
      playTone(ctx, 320, 0, 0.14, "sine", 0.07);
      playTone(ctx, 480, 0.08, 0.14, "sine", 0.07);
      playTone(ctx, 640, 0.16, 0.18, "sine", 0.08);
      break;
    case "arLockHot":
      playTone(ctx, 740, 0, 0.1, "triangle", 0.12);
      playTone(ctx, 987.77, 0.08, 0.14, "triangle", 0.13);
      playTone(ctx, 1318.5, 0.16, 0.28, "sine", 0.14);
      break;
    case "arLockCold":
      playTone(ctx, 293.66, 0, 0.14, "sine", 0.09);
      playTone(ctx, 246.94, 0.1, 0.18, "sine", 0.08);
      break;
    case "arMaterialize":
      playTone(ctx, 440, 0, 0.15, "sine", 0.09);
      playTone(ctx, 554.37, 0.07, 0.18, "triangle", 0.11);
      playTone(ctx, 880, 0.15, 0.36, "sine", 0.13);
      break;
    case "arChopper":
      // Rhythmic low rotor thump pulse (5 beats)
      for (let i = 0; i < 5; i++) {
        playTone(ctx, 68, i * 0.13, 0.09, "sawtooth", 0.09);
      }
      break;
    case "arZombieThud":
      // Heavy glass thud + eerie minor resonance
      playTone(ctx, 78, 0, 0.18, "triangle", 0.16);
      playTone(ctx, 233.08, 0.06, 0.36, "sine", 0.07);
      break;
  }
}
