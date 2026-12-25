const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
let calls, domains, response;
const auth = Object.fromEntries(['signUp','signInWithPassword','verifyOtp','resend','resetPasswordForEmail','updateUser']
  .map(name => [name, async (...args) => { calls.push([name, ...args]); return response; }]));
const client = { auth, rpc: async () => ({ data: domains, error: null }) };
function load(file, dependencies) {
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8').replaceAll('import.meta.env', '({})'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', source)(name => {
    if (!(name in dependencies)) throw Error('Unexpected import: ' + name);
    return dependencies[name];
  }, module, module.exports);
  return module.exports;
}
const college = load('src/lib/collegeEmail.ts', { '@/lib/supabase': { supabase: client } });
const gateway = load('src/auth/authGateway.ts', {
  '@/lib/supabase': { supabase: client }, '@/lib/collegeEmail': college
});
beforeEach(() => { calls = []; domains = ['campus.edu']; response = { data: {}, error: null }; });

test('normalizes and accepts only exact approved domains', () => {
  assert.equal(college.validateCollegeEmail(' Student@CAMPUS.EDU ', domains), null);
  for (const email of ['student@gmail.com', 'student@sub.campus.edu', 'student@campus.edu.evil.org', 'a@@campus.edu', '.a@campus.edu']) {
    assert.ok(college.validateCollegeEmail(email, domains));
  }
  assert.ok(college.validateCollegeEmail('a@gmail.com', ['gmail.com']));
  assert.ok(college.validateCollegeEmail('a@campus.edu', []));
});
test('signup passes normalized email and profile metadata', async () => {
  await gateway.signUpCollege(' Student@CAMPUS.EDU ', 'password123', ' Student Name ');
  assert.deepEqual(calls[0], ['signUp', { email: 'student@campus.edu', password: 'password123',
    options: { data: { name: 'Student Name', full_name: 'Student Name' } } }]);
});
test('unapproved signup, login and resend never call Auth', async () => {
  await assert.rejects(gateway.signUpCollege('a@gmail.com', 'password123', 'A'));
  await assert.rejects(gateway.signInCollege('a@gmail.com', 'password123'));
  await assert.rejects(gateway.resendSignupCode('a@gmail.com'));
  assert.equal(calls.length, 0);
});
test('verification forwards signup type and propagates expired errors', async () => {
  await gateway.verifySignupCode(' A@CAMPUS.EDU ', '123456');
  assert.deepEqual(calls[0], ['verifyOtp', { email: 'a@campus.edu', token: '123456', type: 'signup' }]);
  response = { error: { message: 'Token expired' } };
  assert.equal((await gateway.verifySignupCode('a@campus.edu', '000000')).error.message, 'Token expired');
});
test('resend, login and password reset use Supabase Auth', async () => {
  await gateway.resendSignupCode('a@campus.edu');
  await gateway.signInCollege('a@campus.edu', 'password123');
  await gateway.requestPasswordReset('a@campus.edu', 'https://app.example/reset-password');
  await gateway.updatePassword('newpassword123');
  assert.deepEqual(calls.map(call => call[0]), ['resend','signInWithPassword','resetPasswordForEmail','updateUser']);
  assert.deepEqual(calls[0][1], { email: 'a@campus.edu', type: 'signup' });
  assert.equal(calls[2][2].redirectTo, 'https://app.example/reset-password');
});

test('protected routes require verification and admin requires a server role', () => {
  const { getRouteAccess } = load('src/auth/routeAccess.ts', {});
  const state = { ready: true, verified: false, recovery: false };
  assert.equal(getRouteAccess('/dashboard', { ...state, ready: false }).action, 'loading');
  assert.equal(getRouteAccess('/dashboard', state).action, 'login');
  assert.equal(getRouteAccess('/explore', state).action, 'allow');
  assert.equal(getRouteAccess('/dashboard', { ...state, verified: true }).action, 'allow');
  assert.equal(getRouteAccess('/admin', { ...state, verified: true }).action, 'denied');
  assert.equal(getRouteAccess('/admin', { ...state, verified: true, role: 'admin' }).action, 'allow');
  assert.equal(getRouteAccess('/dashboard', { ...state, demo: true }).action, 'allow');
  assert.equal(getRouteAccess('/admin', { ...state, demo: true, role: 'admin' }).action, 'denied');
  assert.equal(getRouteAccess('/dashboard', { ...state, recovery: true }).action, 'reset');
});

test('verified identity remains usable for local matching and booking', () => {
  const storage = new Map();
  global.window = {
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value)
    },
    dispatchEvent() {}
  };
  global.CustomEvent = class CustomEvent { constructor(type) { this.type = type; } };
  const mock = load('src/data/mock.ts', {});
  const types = load('src/lib/types.ts', {});
  const store = load('src/lib/store.ts', { '@/data/mock': mock, '@/lib/types': types });
  const calendar = {
    CALENDAR_DAYS: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(key => ({ key, label: key })),
    CALENDAR_SLOTS: ['6:00 PM'], loadAvailability: () => ['Mon|6:00 PM']
  };
  const timezone = load('src/world/timezone.ts', {});
  const availability = load('src/world/availability.ts', { './timezone': timezone });
  const ics = { getImportedBusySlotSet: () => new Set() };
  const scheduling = load('src/lib/scheduling.ts', {
    '@/components': calendar, '@/data/mock': mock, '@/lib/ics': ics,
    '@/world/timezone': timezone, '@/world/availability': availability
  });
  const api = load('src/lib/api.ts', {
    '@/data/mock': mock, '@/lib/store': store, '@/lib/scheduling': scheduling,
    '@/lib/supabase': { supabase: client }, '@/world/timezone': timezone, '@/world/availability': availability,
    '@/components': calendar, '@/lib/ics': ics
  });
  const { workspaceAccount } = load('src/auth/workspaceAccount.ts', { '@/lib/store': store });
  const account = workspaceAccount({ id: '12345678-1234-1234-1234-123456789abc',
    email: 'student@campus.edu', user_metadata: { full_name: 'Student Name' } });
  assert.ok(Array.isArray(account.teach) && Array.isArray(account.want));
  const student = mock.students[0];
  const match = scheduling.computeCompatibility({ student, account, viewerSlots: ['Tue|6:00 PM'], allSessions: [] });
  assert.ok(match.score >= 35 && match.score <= 99);
  storage.set(store.STORAGE_KEYS.sessions, '[]');
  const input = { tutorId: student.id, skill: student.skills[0], durationMinutes: 30,
    topic: 'Practice', learningGoal: 'Practice a skill', slotKey: 'Mon|6:00 PM', timeZone: 'Asia/Kolkata',
    startsAt: new Date(timezone.nextSlotInstant('Mon|6:00 PM', 'Asia/Kolkata')).toISOString() };
  const result = api.createSessionRequest(input, account);
  assert.equal(result.ok, true);
  assert.equal(result.session.learnerId, account.id);
  assert.equal(result.session.status, 'Pending');
  assert.equal(result.session.points, Math.round(student.points / 2));
  assert.equal(api.createSessionRequest(input, account).ok, false);
  assert.equal(api.listSessionsForAccount(account).length, 1);
  delete global.window;
  delete global.CustomEvent;
});
