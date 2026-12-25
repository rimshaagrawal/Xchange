const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const formatters = new Map<string, Intl.DateTimeFormat>();
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}
export function validTimeZone(zone: string): boolean {
  try { new Intl.DateTimeFormat('en', { timeZone: zone }).format(); return Boolean(zone); } catch { return false; }
}
function parts(instant: number, zone: string) {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    formatters.set(zone, formatter);
  }
  const values = Object.fromEntries(formatter.formatToParts(instant).map(p => [p.type, p.value]));
  return { year: +values.year, month: +values.month, day: +values.day, hour: +values.hour, minute: +values.minute, second: +values.second };
}
type Wall = { year: number; month: number; day: number; hour: number; minute: number; second?: number };
function wallNumber(p: Wall) { return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second || 0); }
// Resolve wall time against IANA rules. Reject DST gaps and choose the earlier
// instant for repeated times, so the decision is stable and visible in UTC.
export function wallTimeToUtc(wall: Wall, zone: string): number | null {
  if (!validTimeZone(zone)) return null;
  const target = wallNumber(wall);
  const candidates = new Set<number>();
  for (const shift of [-36, -12, 0, 12, 36]) {
    const probe = target + shift * 3600000;
    const offset = wallNumber(parts(probe, zone)) - probe;
    const candidate = target - offset;
    if (wallNumber(parts(candidate, zone)) === target) candidates.add(candidate);
  }
  return candidates.size ? Math.min(...candidates) : null;
}
export function nextSlotInstant(slot: string, zone: string, after = Date.now()): number | null {
  if (!validTimeZone(zone)) return null;
  const match = slot.match(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)\|(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;
  const h = +match[2], m = +match[3];
  if (h < 1 || h > 12 || m > 59) return null;
  const day = DAYS.findIndex(d => d.toLowerCase() === match[1].toLowerCase());
  const local = parts(after, zone);
  const base = Date.UTC(local.year, local.month - 1, local.day);
  const delta = (day - new Date(base).getUTCDay() + 7) % 7;
  for (const extra of [delta, delta + 7]) {
    const date = new Date(base + extra * 86400000);
    const result = wallTimeToUtc({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate(),
      hour: h % 12 + (match[4].toUpperCase() === 'PM' ? 12 : 0), minute: m }, zone);
    if (result !== null && result > after) return result;
  }
  return null;
}
export function formatZoned(instant: number | string, zone: string): string {
  const date = new Date(instant);
  if (!Number.isFinite(date.getTime()) || !validTimeZone(zone)) return 'Time unavailable';
  return new Intl.DateTimeFormat(undefined, { timeZone: zone, weekday: 'short', month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(date);
}
export function sessionDisplay(session: { startsAt?: string; date: string; time: string }, zone: string): { date: string; time: string } {
  const instant = session.startsAt ? new Date(session.startsAt) : null;
  if (!instant || !Number.isFinite(instant.getTime()) || !validTimeZone(zone)) return { date: session.date, time: session.time };
  return {
    date: new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', month: 'short', day: 'numeric' }).format(instant),
    time: new Intl.DateTimeFormat(undefined, { timeZone: zone, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(instant) + ' · ' + zone,
  };
}
export function intervalsOverlap(a: number, aMinutes: number, b: number, bMinutes: number): boolean {
  return a < b + bMinutes * 60000 && b < a + aMinutes * 60000;
}
export function slotCoversInstant(slots: string[], zone: string, instant: number, minutes: number): boolean {
  return slots.some(slot => {
    const start = nextSlotInstant(slot, zone, instant - 8 * 86400000);
    if (start === null) return false;
    // Search the following week as well, since the first occurrence may be earlier.
    const next = nextSlotInstant(slot, zone, start + 1000);
    return [start, next].some(t => t !== null && t <= instant && t + 60 * 60000 >= instant + minutes * 60000);
  });
}
