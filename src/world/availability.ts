import type { SessionRecord } from '@/lib/types';
import { intervalsOverlap, nextSlotInstant } from './timezone';

export type TimeWindow = { start: number; end: number; slot?: string };
export function weeklyWindows(slots: string[], zone: string, now: number): TimeWindow[] {
  return slots.flatMap(slot => {
    const first = nextSlotInstant(slot, zone, now - 3600000);
    if (first === null) return [];
    const second = nextSlotInstant(slot, zone, first + 1000);
    return [first, second].filter((t): t is number => t !== null).map(start => ({ start, end: start + 3600000, slot }));
  }).sort((a, b) => a.start - b.start);
}
export function hasWindow(windows: TimeWindow[], start: number, minutes: number): boolean {
  return windows.some(w => w.start <= start && w.end >= start + minutes * 60000);
}
function legacySlotKey(session: SessionRecord): string | undefined {
  if (session.slotKey) return session.slotKey;
  if (typeof session.date !== 'string' || typeof session.time !== 'string') return undefined;
  const day = session.date.match(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)\b/)?.[1];
  const time = session.time.match(/^(\d{1,2}):00\s*(AM|PM)\b/i);
  return day && time ? `${day}|${Number(time[1])}:00 ${time[2].toUpperCase()}` : undefined;
}
export function sessionConflict(sessions: SessionRecord[], people: number[], start: number, minutes: number, legacySlot?: string): boolean {
  return sessions.some(s => {
    if (s.status === 'Cancelled' || s.status === 'Completed' || !people.some(id => s.tutorId === id || s.learnerId === id)) return false;
    if (s.startsAt && Number.isFinite(Date.parse(s.startsAt))) return intervalsOverlap(start, minutes, Date.parse(s.startsAt), s.durationMinutes);
    // A legacy slot has no reliable date or zone. Conservatively block its label.
    return Boolean(legacySlot && legacySlotKey(s) === legacySlot);
  });
}
export function nextFreeWindow(windows: TimeWindow[], sessions: SessionRecord[], id: number, now: number, minutes: number): number | null {
  for (const window of windows) {
    if (window.slot && sessions.some(s => !s.startsAt && legacySlotKey(s) === window.slot &&
      s.status !== 'Cancelled' && s.status !== 'Completed' && (s.tutorId === id || s.learnerId === id))) continue;
    let start = Math.max(now, window.start);
    const relevant = sessions.filter(s => s.status !== 'Cancelled' && s.status !== 'Completed' &&
      (s.tutorId === id || s.learnerId === id) && s.startsAt && Number.isFinite(Date.parse(s.startsAt)))
      .sort((a, b) => Date.parse(a.startsAt!) - Date.parse(b.startsAt!));
    for (const s of relevant) {
      const booked = Date.parse(s.startsAt!);
      if (intervalsOverlap(start, minutes, booked, s.durationMinutes)) start = booked + s.durationMinutes * 60000;
    }
    if (start + minutes * 60000 <= window.end) return start;
  }
  return null;
}
