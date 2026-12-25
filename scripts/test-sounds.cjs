const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function setup({ missing = false } = {}) {
  const values = new Map();
  const sources = [];
  let fetches = 0;
  class FakeContext {
    state = 'running';
    destination = {};
    resume() { this.state = 'running'; return Promise.resolve(); }
    decodeAudioData() { return Promise.resolve({ duration: .2 }); }
    createGain() { return { gain: {}, connect() {}, disconnect() {} }; }
    createBufferSource() {
      const source = { connect() {}, disconnect() {}, start() { this.started = true; }, stop() { this.stopped = true; } };
      sources.push(source);
      return source;
    }
  }
  const source = fs.readFileSync('src/audio/soundManager.ts', 'utf8').replaceAll('import.meta.env.BASE_URL', "'/'");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const window = { AudioContext: FakeContext, dispatchEvent() {} };
  vm.runInNewContext(js, { exports, window, localStorage: storage, performance: { now: () => 1000 },
    fetch: async () => { fetches++; return { ok: !missing, arrayBuffer: async () => new ArrayBuffer(4) }; },
    CustomEvent: class {}, Promise });
  return { api: exports, sources, storage, fetches: () => fetches };
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('all original WAV assets exist and have valid headers', () => {
  const { api } = setup();
  for (const name of api.soundNames) {
    const bytes = fs.readFileSync(`public/sounds/${name}.wav`);
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WAVE');
    assert.ok(bytes.length > 44);
  }
});

test('defaults off, persists the choice, and requires a gesture', async () => {
  const { api, sources, fetches } = setup();
  assert.equal(api.readSoundPreference(), false);
  api.configureSound(true, true);
  assert.equal(api.readSoundPreference(), true);
  api.playSound('xp'); await settle();
  assert.equal(fetches(), 0);
  api.unlockSound(); api.playSound('xp'); await settle();
  assert.equal(sources[0].started, true);
  api.playSound('xp'); await settle();
  assert.equal(sources.length, 1);
  api.configureSound(false, true);
  assert.equal(sources[0].stopped, true);
  assert.equal(api.readSoundPreference(), false);
});

test('missing assets fail silently and higher-priority cues replace clicks', async () => {
  const absent = setup({ missing: true });
  absent.api.configureSound(true); absent.api.unlockSound(); absent.api.playSound('error');
  await settle(); assert.equal(absent.sources.length, 0);
  const ready = setup();
  ready.api.configureSound(true); ready.api.unlockSound(); ready.api.playSound('uiClick');
  ready.api.playSound('achievement'); await settle();
  assert.equal(ready.sources.length, 1);
  assert.equal(ready.sources[0].started, true);
});
