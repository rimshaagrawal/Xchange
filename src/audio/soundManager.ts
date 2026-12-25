export const soundNames = ['uiClick', 'menuOpen', 'menuClose', 'tabSelect', 'chestOpen', 'chestClose', 'xp', 'levelUp', 'achievement', 'notification', 'success', 'error'] as const;
export type SoundName = typeof soundNames[number];

const preferenceKey = 'xchange-sound-enabled';
const priority: Record<SoundName, number> = {
  uiClick: 0, tabSelect: 1, menuOpen: 1, menuClose: 1, chestOpen: 2, chestClose: 2,
  success: 3, notification: 3, xp: 4, levelUp: 4, achievement: 4, error: 4
};
let enabled = false;
let interacted = false;
let context: AudioContext | undefined;
let active: AudioBufferSourceNode | undefined;
let activePriority = -1;
let busyUntil = 0;
let sequence = 0;
const buffers = new Map<SoundName, Promise<AudioBuffer | null>>();

export function readSoundPreference() {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(preferenceKey) === 'on'; }
  catch { return false; }
}

function stop() {
  sequence++;
  try { active?.stop(); } catch { /* already ended */ }
  active = undefined; activePriority = -1; busyUntil = 0;
}

export function configureSound(value: boolean, persist = false) {
  enabled = value;
  if (!value) stop();
  if (persist) {
    try { localStorage.setItem(preferenceKey, value ? 'on' : 'off'); } catch { /* storage can be unavailable */ }
  }
}

/** Call from a real user gesture to satisfy browser autoplay rules. */
export function unlockSound() {
  interacted = true;
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    context ||= new AudioContextClass();
    if (context.state === 'suspended') void context.resume().catch(() => {});
  } catch { /* Audio is optional. */ }
}

function load(name: SoundName, ctx: AudioContext) {
  let buffer = buffers.get(name);
  if (!buffer) {
    buffer = fetch(`${import.meta.env.BASE_URL}sounds/${name}.wav`)
      .then(response => response.ok ? response.arrayBuffer() : null)
      .then(data => data ? ctx.decodeAudioData(data) : null)
      .catch(() => null);
    buffers.set(name, buffer);
  }
  return buffer;
}

export function playSound(name: SoundName) {
  if (!enabled || !interacted || !context || context.state === 'closed') return;
  const now = performance.now();
  if (now < busyUntil && priority[name] <= activePriority) return;
  stop();
  const request = sequence;
  activePriority = priority[name];
  // Reserve a short window while the first asset loads, without blocking later actions.
  busyUntil = now + 180;
  const ctx = context;
  void load(name, ctx).then(buffer => {
    if (request !== sequence || !enabled) return;
    if (!buffer || ctx.state !== 'running') { busyUntil = 0; activePriority = -1; return; }
    try {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = 0.55;
      source.buffer = buffer; source.connect(gain); gain.connect(ctx.destination);
      active = source;
      busyUntil = performance.now() + buffer.duration * 1000;
      source.onended = () => {
        source.disconnect(); gain.disconnect();
        if (active === source) { active = undefined; busyUntil = 0; activePriority = -1; }
      };
      source.start();
    } catch { busyUntil = 0; activePriority = -1; }
  }).catch(() => {});
}

/** Notification sources can announce a batch of newly received IDs. */
export function announceNotifications(ids: (string | number)[]) {
  if (typeof window !== 'undefined' && ids.length)
    window.dispatchEvent(new CustomEvent('xchange-notifications-received', { detail: ids }));
}
