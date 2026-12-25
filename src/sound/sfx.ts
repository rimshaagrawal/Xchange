// Minecraft-style sound effects, made with the Web Audio API (no audio files needed).
// Sounds: blocky button clicks, lever toggles, XP orb chimes, a level-up jingle,
// a wooden chest pop and a dull anvil thud for errors.

export type SfxName = 'click' | 'toggle' | 'open' | 'xp' | 'fanfare' | 'deny';

const MUTE_KEY = 'xchange.sfx.muted';
const listeners = new Set<(muted: boolean) => void>();

let audioContext: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = readMuted();

function readMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isSfxMuted(): boolean {
  return muted;
}

export function setSfxMuted(next: boolean) {
  if (muted === next) return;
  muted = next;
  try {
    window.localStorage.setItem(MUTE_KEY, next ? '1' : '0');
  } catch {
    // Storage can be blocked. Sound still toggles for this visit.
  }
  listeners.forEach((listener) => listener(next));
}

export function subscribeSfxMuted(listener: (muted: boolean) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext
    || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioContext) audioContext = new Ctor();
  if (audioContext.state === 'suspended') {
    void audioContext.resume().catch(() => undefined);
  }
  return audioContext;
}

type ToneOptions = {
  type?: OscillatorType;
  from: number;
  to?: number;
  dur: number;
  gain?: number;
  delay?: number;
  attack?: number;
};

function tone(ctx: AudioContext, options: ToneOptions) {
  const start = ctx.currentTime + (options.delay ?? 0);
  const end = start + options.dur;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(options.from, start);
  if (options.to && options.to !== options.from) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.to), end);
  }
  const peak = Math.max(0.0002, options.gain ?? 0.12);
  const attack = Math.min(options.attack ?? 0.004, options.dur * 0.5);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(peak, start + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(end + 0.03);
}

type NoiseOptions = {
  dur: number;
  gain?: number;
  freq?: number;
  q?: number;
  filter?: BiquadFilterType;
  delay?: number;
};

function noise(ctx: AudioContext, options: NoiseOptions) {
  if (!noiseBuffer) {
    const length = Math.floor(ctx.sampleRate * 0.4);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }
  const start = ctx.currentTime + (options.delay ?? 0);
  const end = start + options.dur;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = options.filter ?? 'bandpass';
  filter.frequency.setValueAtTime(options.freq ?? 1400, start);
  filter.Q.setValueAtTime(options.q ?? 0.9, start);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(Math.max(0.0002, options.gain ?? 0.05), start);
  amp.gain.exponentialRampToValueAtTime(0.0001, end);
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(start);
  src.stop(end + 0.03);
}

function playClick(ctx: AudioContext) {
  // Short wooden "tock", like pressing a Minecraft menu button.
  tone(ctx, { type: 'triangle', from: 640, to: 310, dur: 0.055, gain: 0.11 });
  noise(ctx, { dur: 0.028, gain: 0.055, freq: 1700, q: 0.8 });
}

function playToggle(ctx: AudioContext) {
  // Lever flip: two quick clicks.
  tone(ctx, { type: 'square', from: 340, to: 260, dur: 0.03, gain: 0.055 });
  noise(ctx, { dur: 0.025, gain: 0.05, freq: 1100 });
  tone(ctx, { type: 'square', from: 530, to: 380, dur: 0.03, gain: 0.05, delay: 0.055 });
  noise(ctx, { dur: 0.025, gain: 0.045, freq: 1500, delay: 0.055 });
}

function playOpen(ctx: AudioContext) {
  // Soft wooden "pop", like opening a chest.
  tone(ctx, { type: 'triangle', from: 190, to: 430, dur: 0.1, gain: 0.1 });
  noise(ctx, { dur: 0.11, gain: 0.045, freq: 620, q: 1.4 });
}

function playXp(ctx: AudioContext) {
  // A few XP orb dings with slightly different pitches.
  for (let i = 0; i < 3; i++) {
    const pitch = 1250 + Math.random() * 850 + i * 90;
    const delay = i * 0.075;
    tone(ctx, { type: 'sine', from: pitch, to: pitch * 1.55, dur: 0.13, gain: 0.075, delay });
    tone(ctx, { type: 'triangle', from: pitch * 2, to: pitch * 2.6, dur: 0.08, gain: 0.018, delay });
  }
}

function playFanfare(ctx: AudioContext) {
  // Short level-up chime: E5, G#5, B5, E6.
  const notes = [659.25, 830.61, 987.77, 1318.51];
  notes.forEach((freq, index) => {
    const delay = index === 3 ? 0.3 : index * 0.09;
    tone(ctx, { type: 'triangle', from: freq, dur: 0.26, gain: 0.085, delay });
    tone(ctx, { type: 'sine', from: freq * 2, dur: 0.18, gain: 0.022, delay });
  });
}

function playDeny(ctx: AudioContext) {
  // Dull anvil-like thud for errors and disabled controls.
  tone(ctx, { type: 'triangle', from: 155, to: 82, dur: 0.19, gain: 0.16 });
  noise(ctx, { dur: 0.09, gain: 0.07, freq: 320, filter: 'lowpass', q: 0.7 });
}

export function playSfx(name: SfxName) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (name === 'click') playClick(ctx);
    else if (name === 'toggle') playToggle(ctx);
    else if (name === 'open') playOpen(ctx);
    else if (name === 'xp') playXp(ctx);
    else if (name === 'fanfare') playFanfare(ctx);
    else if (name === 'deny') playDeny(ctx);
  } catch {
    // Audio can fail on some devices. Never let sound break the app.
  }
}

const ERROR_TOAST = /(could not|cannot|can't|failed|unable|invalid|not found|already|insufficient|please (enter|select|add|specify|pick)|only the|must be|pick another|not allowed|error)/i;

function soundForToast(el: Element) {
  playSfx(ERROR_TOAST.test(el.textContent || '') ? 'deny' : 'xp');
}

let installed = false;

export function installSoundEffects() {
  if (installed || typeof window === 'undefined' || typeof document === 'undefined') return;
  installed = true;

  // Browsers allow audio only after a user gesture. Wake the audio context on the first one.
  const unlock = () => {
    if (!muted) getAudioContext();
  };
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  window.addEventListener('keydown', unlock, { capture: true });

  // Clicks on buttons, links and tabs.
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest('[data-sfx-toggle]')) return;
    const control = target.closest('button, a[href], [role="button"], [role="tab"], [role="menuitem"], summary') as HTMLElement | null;
    if (!control) return;
    const disabled = (control as HTMLButtonElement).disabled === true
      || control.getAttribute('aria-disabled') === 'true'
      || control.hasAttribute('disabled');
    playSfx(disabled ? 'deny' : 'click');
  }, true);

  // Checkboxes, radios and selects.
  document.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.matches('input[type="checkbox"], input[type="radio"]')) playSfx('toggle');
    else if (target.matches('select')) playSfx('click');
  }, true);

  // Toasts, dialogs and success screens are rendered by React. Watch the page for them.
  let lastToastSound = 0;
  const toastSound = (el: Element) => {
    const now = Date.now();
    if (now - lastToastSound < 150) return;
    lastToastSound = now;
    soundForToast(el);
  };

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'characterData') {
        const banner = mutation.target.parentElement?.closest('.toast-banner');
        if (banner) toastSound(banner);
        continue;
      }
      mutation.addedNodes.forEach((node) => {
        if (!(node instanceof Element)) return;
        if (node.matches('.toast-banner')) {
          toastSound(node);
          return;
        }
        const nestedToast = node.querySelector('.toast-banner');
        if (nestedToast) {
          toastSound(nestedToast);
          return;
        }
        if (node.matches('.success-modal') || node.querySelector('.success-modal')) {
          playSfx('fanfare');
          return;
        }
        if (node.matches('.modal-backdrop, .mobile-drawer-backdrop') || node.querySelector(':scope > .modal')) {
          playSfx('open');
        }
      });
    }
  });

  const start = () => {
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    } else {
      window.addEventListener('DOMContentLoaded', start, { once: true });
    }
  };
  start();
}
