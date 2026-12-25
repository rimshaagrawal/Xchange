const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const values = new Map();
const storage = { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, String(v)), removeItem: k => values.delete(k) };
global.localStorage = storage;
global.window = { localStorage: storage, dispatchEvent() {} };
global.CustomEvent = class CustomEvent {};
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(key => ({ key, label: key }));
const slots = ['9:00 AM', '11:00 AM', '1:00 PM', '3:00 PM', '4:00 PM', '5:00 PM', '6:00 PM', '7:00 PM', '8:00 PM'];
let viewerSlots = [];
const cache = new Map();
function load(name) {
  if (name === '@/components') return { CALENDAR_DAYS: days, CALENDAR_SLOTS: slots, loadAvailability: () => viewerSlots };
  if (name === '@/lib/ics') return { getImportedBusySlotSet: () => new Set() };
  if (name === '@/lib/supabase') return { supabase: {} };
  const file = name.startsWith('@/') ? path.resolve('src', name.slice(2) + '.ts') : path.resolve(name);
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} }; cache.set(file, module);
  const source = fs.readFileSync(file, 'utf8').replaceAll('import.meta.env', '({})');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const requireChild = child => load(child.startsWith('.') ? path.resolve(path.dirname(file), child) + '.ts' : child);
  new Function('require', 'module', 'exports', js)(requireChild, module, module.exports);
  return module.exports;
}
const tz = load('@/world/timezone');
const weather = load('@/world/weather');
const availability = load('@/world/availability');
const api = load('@/lib/api');
const store = load('@/lib/store');
const scheduling = load('@/lib/scheduling');

test('IANA conversion handles fractional offsets, DST gaps and repeated times', () => {
  const wall = { year: 2026, month: 3, day: 8, hour: 2, minute: 30 };
  assert.equal(tz.wallTimeToUtc(wall, 'America/New_York'), null);
  assert.equal(new Date(tz.wallTimeToUtc({ year: 2026, month: 11, day: 1, hour: 1, minute: 30 }, 'America/New_York')).toISOString(), '2026-11-01T05:30:00.000Z');
  assert.equal(new Date(tz.wallTimeToUtc({ year: 2026, month: 1, day: 1, hour: 19, minute: 0 }, 'Asia/Kolkata')).toISOString(), '2026-01-01T13:30:00.000Z');
  assert.equal(tz.validTimeZone('Not/AZone'), false);
});
test('weekly occurrences and displays retain the same instant across zones', () => {
  const at = tz.nextSlotInstant('Thu|7:00 PM', 'Asia/Kolkata', Date.parse('2026-01-01T00:00:00Z'));
  assert.equal(new Date(at).toISOString(), '2026-01-01T13:30:00.000Z');
  assert.match(tz.formatZoned(at, 'America/New_York'), /8:30/);
  assert.equal(tz.nextSlotInstant('invalid', 'UTC'), null);
});
test('weather codes, night and unhealthy air remain distinct', () => {
  assert.equal(weather.mapWeather(73, true), 'snow');
  assert.equal(weather.mapWeather(95, false), 'thunderstorm');
  assert.equal(weather.mapWeather(45, true), 'fog');
  assert.equal(weather.mapWeather(0, false), 'clear-night');
  assert.equal(weather.mapWeather(999, true), null);
  assert.equal(weather.resolveEnvironment({ code: 0, isDay: true, aqi: 151 }), 'fog');
  assert.equal(weather.resolveEnvironment({ code: 61, isDay: true, aqi: 151 }), 'rain');
  assert.equal(weather.aqiLabel(150), 'Unhealthy for sensitive groups');
});
test('intervals and participant conflicts use absolute times', () => {
  const at = Date.parse('2026-01-01T13:30:00Z');
  const session = { tutorId: 1, learnerId: 2, startsAt: new Date(at).toISOString(), durationMinutes: 30, status: 'Pending' };
  assert.equal(availability.sessionConflict([session], [1], at + 15 * 60000, 15), true);
  assert.equal(availability.sessionConflict([session], [1], at + 30 * 60000, 15), false);
  assert.equal(availability.sessionConflict([session], [3], at, 15), false);
  assert.equal(availability.sessionConflict([{ ...session, status: 'Cancelled' }], [1], at, 15), false);
});
test('booking writes UTC, preserves points and prevents overlap after storage reload', () => {
  values.clear(); values.set('xchange-sessions-v2', '[]');
  viewerSlots = ['Mon|6:00 PM'];
  const at = tz.nextSlotInstant(viewerSlots[0], 'Asia/Kolkata');
  const input = { tutorId: 1, skill: 'React & TypeScript', durationMinutes: 30, learningGoal: 'Learn from scratch',
    topic: 'Hooks', slotKey: viewerSlots[0], startsAt: new Date(at).toISOString(), timeZone: 'Asia/Kolkata', viewerSlots };
  const result = api.createSessionRequest(input);
  assert.equal(result.ok, true, result.error);
  assert.equal(result.session.startsAt, input.startsAt);
  assert.equal(result.session.points, Math.round(load('@/data/mock').students[0].points / 2));
  assert.equal(store.loadSessionsFromStore()[0].startsAt, input.startsAt);
  assert.equal(api.createSessionRequest(input).ok, false);
  assert.equal(api.createSessionRequest({ ...input, startsAt: 'invalid' }).ok, false);
  assert.equal(api.createSessionRequest({ ...input, slotKey: 'Tue|6:00 PM' }).ok, false);
});
test('availability honors duration and existing bookings', () => {
  const at = Date.parse('2026-01-05T12:40:00Z'); // Monday 18:10 in Kolkata
  const student = load('@/data/mock').students[0];
  assert.equal(scheduling.isStudentAvailableNow(student, [], 30, at).available, true);
  assert.equal(scheduling.isStudentAvailableNow(student, [], 60, at).available, false);
  const booked = { tutorId: 1, learnerId: 9, startsAt: new Date(at).toISOString(), durationMinutes: 30, status: 'Confirmed' };
  assert.equal(scheduling.isStudentAvailableNow(student, [booked], 15, at).available, false);
});
test('weather proxy requires configuration and never forwards a key in responses', async () => {
  const { createWorldWeatherRouter } = await import('../server/world-weather.mjs');
  const express = (await import('express')).default;
  const app = express();
  let upstream;
  app.use(createWorldWeatherRouter({ OPEN_METEO_API_KEY: 'secret' }, async url => {
    upstream = url; return { ok: true, json: async () => ({ current: { temperature_2m: 20, weather_code: 0, is_day: 1 } }) };
  }));
  const server = await new Promise(resolve => { const s = app.listen(0, () => resolve(s)); });
  try {
    const base = 'http://127.0.0.1:' + server.address().port;
    assert.equal((await fetch(base + '/api/world/forecast?latitude=999&longitude=0')).status, 400);
    const response = await fetch(base + '/api/world/forecast?latitude=12&longitude=34');
    assert.equal(response.status, 200);
    assert.equal(upstream.searchParams.get('apikey'), 'secret');
    assert.doesNotMatch(await response.text(), /secret/);
    assert.equal((await fetch(base + '/api/world/search?name=Delhi')).status, 503);
  } finally { server.close(); }
  const disabled = express(); disabled.use(createWorldWeatherRouter({}));
  const s = await new Promise(resolve => { const server = disabled.listen(0, () => resolve(server)); });
  try {
    assert.equal((await (await fetch('http://127.0.0.1:' + s.address().port + '/api/world/status')).json()).enabled, false);
  } finally { s.close(); }
});
