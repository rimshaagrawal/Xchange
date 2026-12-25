// Original, deterministic UI sound synthesis. No recordings or external samples.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const output = fileURLToPath(new URL('../public/sounds/', import.meta.url));
const rate = 22050;
// Each tone is [start seconds, duration, start Hz, end Hz, gain, waveform].
const effects = {
  uiClick: [0.12, [[0, .085, 570, 390, .20, 'triangle']], .045],
  menuOpen: [.20, [[0, .10, 350, 470, .15, 'triangle'], [.055, .12, 510, 610, .10, 'sine']], .025],
  menuClose: [.18, [[0, .13, 490, 330, .17, 'triangle']], .025],
  tabSelect: [.11, [[0, .075, 660, 610, .13, 'sine']], .018],
  chestOpen: [.30, [[0, .12, 190, 280, .14, 'triangle'], [.06, .20, 370, 490, .13, 'sine']], .055],
  chestClose: [.22, [[0, .13, 310, 205, .17, 'triangle'], [.07, .10, 180, 150, .08, 'sine']], .045],
  xp: [.38, [[0, .12, 740, 790, .14, 'sine'], [.09, .15, 930, 980, .13, 'sine'], [.20, .15, 1120, 1160, .09, 'sine']], 0],
  levelUp: [.65, [[0, .16, 330, 340, .13, 'triangle'], [.12, .18, 440, 450, .13, 'triangle'], [.26, .30, 660, 670, .13, 'sine']], .015],
  achievement: [.85, [[0, .19, 392, 400, .13, 'triangle'], [.15, .21, 494, 500, .13, 'triangle'], [.32, .42, 587, 594, .14, 'sine']], .018],
  notification: [.32, [[0, .15, 620, 640, .12, 'sine'], [.12, .17, 780, 790, .09, 'sine']], 0],
  success: [.27, [[0, .13, 440, 460, .14, 'triangle'], [.09, .15, 590, 610, .11, 'sine']], .015],
  error: [.23, [[0, .19, 220, 155, .15, 'triangle']], .025]
};

mkdirSync(output, { recursive: true });
for (const [name, [duration, tones, noise]] of Object.entries(effects)) {
  const count = Math.ceil(duration * rate);
  const wav = Buffer.alloc(44 + count * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + count * 2, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(count * 2, 40);
  let seed = 12345, filtered = 0;
  const phases = tones.map(() => 0);
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    filtered = .72 * filtered + .28 * (seed / 2147483648 - 1);
    let sample = filtered * noise * Math.exp(-t * 65);
    tones.forEach(([start, length, from, to, gain, wave], j) => {
      const local = t - start;
      if (local < 0 || local >= length) return;
      const p = local / length;
      phases[j] += 2 * Math.PI * (from + (to - from) * p) / rate;
      const sine = Math.sin(phases[j]);
      const oscillator = wave === 'triangle' ? 2 * Math.asin(sine) / Math.PI : sine;
      const envelope = Math.min(1, local / .006) * Math.pow(1 - p, 2);
      sample += oscillator * gain * envelope;
    });
    wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample)) * 32767), 44 + i * 2);
  }
  writeFileSync(`${output}${name}.wav`, wav);
}
