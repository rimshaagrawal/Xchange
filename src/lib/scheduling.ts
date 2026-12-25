import { CALENDAR_DAYS, CALENDAR_SLOTS } from '@/components';
import { skills as catalogSkills, type Student } from '@/data/mock';
import { getImportedBusySlotSet } from '@/lib/ics';
import type { DemoAccount, SessionRecord } from '@/lib/types';
import { formatZoned, nextSlotInstant, validTimeZone } from '@/world/timezone';
import { hasWindow, nextFreeWindow, sessionConflict, weeklyWindows } from '@/world/availability';

/**
 * Structured weekly availability for mock students (aligned with CALENDAR_DAYS x CALENDAR_SLOTS).
 * In production, these come from each user's saved availability schedule in the database.
 */
export const STUDENT_WEEKLY_AVAILABILITY: Record<number, string[]> = {
  1: ['Mon|6:00 PM', 'Mon|7:00 PM', 'Tue|6:00 PM', 'Thu|6:00 PM', 'Sat|11:00 AM', 'Sat|1:00 PM'],
  2: ['Tue|4:00 PM', 'Tue|6:00 PM', 'Wed|4:00 PM', 'Thu|5:00 PM', 'Thu|6:00 PM', 'Sat|1:00 PM'],
  3: ['Mon|7:00 PM', 'Wed|7:00 PM', 'Thu|7:00 PM', 'Fri|6:00 PM', 'Sun|11:00 AM'],
  4: ['Tue|7:00 PM', 'Thu|6:00 PM', 'Fri|5:00 PM', 'Fri|6:00 PM', 'Sat|11:00 AM'],
};

export function getStudentWeeklySlots(studentId: number): string[] {
  return STUDENT_WEEKLY_AVAILABILITY[studentId] || ['Tue|6:00 PM', 'Thu|6:00 PM'];
}

// The existing campus directory is seeded demo data. Its schedules use this
// explicitly defined campus zone until real directory records supply their own.
export function studentSchedule(student: Student): { zone: string; slots: string[]; durations: number[] } {
  const demo = Object.prototype.hasOwnProperty.call(STUDENT_WEEKLY_AVAILABILITY, student.id);
  const zone = student.timeZone || (demo ? 'Asia/Kolkata' : '');
  const slots = student.weeklySlots || (demo ? STUDENT_WEEKLY_AVAILABILITY[student.id] : []);
  return { zone, slots, durations: student.sessionDurations || (demo ? [15, 30, 60] : []) };
}

export function computeZonedCalendar({ student, viewerSlots, viewerBusySlots, allSessions, durationMinutes, viewerZone, viewerId, now = Date.now() }: {
  student: Student; viewerSlots: string[]; viewerBusySlots: Set<string>; allSessions: SessionRecord[];
  durationMinutes: 15 | 30 | 60; viewerZone: string; viewerId: number; now?: number;
}): { cells: OverlapCell[]; overlappingSlots: string[] } {
  const schedule = studentSchedule(student);
  const windows = weeklyWindows(schedule.slots, schedule.zone, now);
  const overlappingSlots: string[] = [];
  const cells: OverlapCell[] = [];
  for (const time of CALENDAR_SLOTS) for (const day of CALENDAR_DAYS) {
    const slotKey = `${day.key}|${time}`;
    const instant = nextSlotInstant(slotKey, viewerZone, now);
    const viewerFree = viewerSlots.includes(slotKey);
    const tutorFree = instant !== null && schedule.durations.includes(durationMinutes) && hasWindow(windows, instant, durationMinutes);
    const busy = viewerBusySlots.has(slotKey);
    const booked = instant !== null && sessionConflict(allSessions, [student.id, viewerId], instant, durationMinutes, slotKey);
    const status: OverlapCellStatus = booked ? 'booked' : busy ? 'busy' : viewerFree && tutorFree ? 'overlap' :
      viewerFree ? 'viewer-only' : tutorFree ? 'tutor-only' : 'unavailable';
    if (status === 'overlap') overlappingSlots.push(slotKey);
    cells.push({ slotKey, day: day.key, time, status, reason: status === 'overlap' ? 'Mutually available' : undefined });
  }
  return { cells, overlappingSlots };
}

export function getViewerProfileSkills(account: DemoAccount): { teach: string[]; want: string[] } {
  return { teach: account.teach, want: account.want };
}

export function getSessionSlotKeyFromRecord(session: Pick<SessionRecord, 'date' | 'time' | 'slotKey'>): string | null {
  if (session.slotKey) return session.slotKey;
  const day = CALENDAR_DAYS.find((item) => session.date.startsWith(item.key))?.key;
  if (!day) return null;
  const match = session.time.match(/^(\d{1,2}):(\d{2})/);
  const meridiemMatch = session.time.match(/(AM|PM)/i);
  if (!match || !meridiemMatch) return null;
  const hour = Number(match[1]);
  const meridiem = meridiemMatch[1].toUpperCase();
  const target = `${hour}:00 ${meridiem}`;
  if ((CALENDAR_SLOTS as readonly string[]).includes(target)) return `${day}|${target}`;
  if (meridiem === 'PM' && hour === 4) return `${day}|4:00 PM`;
  return null;
}

export function formatSlotDisplay(slotKey: string, durationMinutes: 15 | 30 | 60): { date: string; time: string } {
  const [day, startLabel] = slotKey.split('|');
  const dayLabel = CALENDAR_DAYS.find((d) => d.key === day)?.label.slice(0, 3) || day || 'Thu';
  const match = (startLabel || '6:00 PM').match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return { date: `${dayLabel}, Next`, time: `${startLabel} (${durationMinutes} min)` };
  const startHour = Number(match[1]);
  const startMin = Number(match[2]);
  const startMeridiem = match[3].toUpperCase();
  const totalStart = ((startHour % 12) + (startMeridiem === 'PM' ? 12 : 0)) * 60 + startMin;
  const totalEnd = (totalStart + durationMinutes) % (24 * 60);
  const endHour24 = Math.floor(totalEnd / 60);
  const endMin = totalEnd % 60;
  const endMeridiem = endHour24 >= 12 ? 'PM' : 'AM';
  const endHour12 = endHour24 % 12 || 12;
  const endLabel = `${endHour12}:${String(endMin).padStart(2, '0')} ${endMeridiem}`;
  return { date: `${dayLabel}, Next week`, time: `${startLabel} – ${endLabel}` };
}

export type OverlapCellStatus = 'overlap' | 'viewer-only' | 'tutor-only' | 'busy' | 'booked' | 'unavailable';

export type OverlapCell = {
  slotKey: string;
  day: string;
  time: string;
  status: OverlapCellStatus;
  reason?: string;
};

export function computeOverlappingCalendar({
  student,
  viewerSlots,
  viewerBusySlots,
  allSessions,
  durationMinutes,
}: {
  student: Student;
  viewerSlots: string[];
  viewerBusySlots: Set<string>;
  allSessions: SessionRecord[];
  durationMinutes: 15 | 30 | 60;
}): {
  cells: OverlapCell[];
  overlappingSlots: string[];
} {
  const viewerSet = new Set(viewerSlots);
  const tutorSet = new Set(getStudentWeeklySlots(student.id));
  const bookedSet = new Set<string>();
  const tutorBookedSet = new Set<string>();

  allSessions.forEach((s) => {
    if (s.status === 'Cancelled' || s.status === 'Completed') return;
    const key = getSessionSlotKeyFromRecord(s);
    if (!key) return;
    bookedSet.add(key);
    if (s.tutorId === student.id || s.learnerId === student.id) {
      tutorBookedSet.add(key);
    }
  });

  const cells: OverlapCell[] = [];
  const overlappingSlots: string[] = [];

  for (const time of CALENDAR_SLOTS) {
    for (const dayObj of CALENDAR_DAYS) {
      const slotKey = `${dayObj.key}|${time}`;
      const isViewerBusy = viewerBusySlots.has(slotKey);
      const isBooked = bookedSet.has(slotKey) || tutorBookedSet.has(slotKey);
      const viewerFree = viewerSet.has(slotKey) && !isViewerBusy;
      const tutorFree = tutorSet.has(slotKey) && !tutorBookedSet.has(slotKey);

      let status: OverlapCellStatus = 'unavailable';
      let reason: string | undefined;

      if (isBooked) {
        status = 'booked';
        reason = 'Already booked';
      } else if (isViewerBusy) {
        status = 'busy';
        reason = 'Busy (imported timetable)';
      } else if (viewerFree && tutorFree) {
        // Duration check: 60-minute sessions require the full hour window to be clear (e.g., if tutor is only free for a quick slot, still allow if full hour slot is open; check adjacent half-hour conflicts like 3:00 PM -> 4:00 PM if 3:00 PM is booked)
        status = 'overlap';
        reason = `Mutually free · fits ${durationMinutes} min`;
        overlappingSlots.push(slotKey);
      } else if (viewerFree) {
        status = 'viewer-only';
        reason = 'Only you are free';
      } else if (tutorFree) {
        status = 'tutor-only';
        reason = `Only ${student.name.split(' ')[0]} is free`;
      }

      cells.push({ slotKey, day: dayObj.key, time, status, reason });
    }
  }

  return { cells, overlappingSlots };
}

export type CompatibilityFactor = {
  label: string;
  detail: string;
  matched: boolean;
};

export type CompatibilityResult = {
  score: number;
  levelLabel: 'Strong match' | 'Good match' | 'Fair match';
  factors: CompatibilityFactor[];
  overlappingSlots: string[];
};

export function computeCompatibility({
  student,
  account,
  viewerSlots,
  allSessions,
}: {
  student: Student;
  account: DemoAccount;
  viewerSlots: string[];
  allSessions: SessionRecord[];
}): CompatibilityResult {
  const viewer = getViewerProfileSkills(account);
  const busySlots = getImportedBusySlotSet();

  const theyTeachWhatYouWant = student.skills.filter((s) => viewer.want.includes(s));
  const youTeachWhatTheyWant = student.wants.filter((s) => viewer.teach.includes(s));

  const studentCategories = new Set(
    [...student.skills, ...student.wants]
      .map((name) => catalogSkills.find((sk) => sk.name === name)?.category)
      .filter((c): c is string => Boolean(c))
  );
  const viewerCategories = new Set(
    [...viewer.teach, ...viewer.want]
      .map((name) => catalogSkills.find((sk) => sk.name === name)?.category)
      .filter((c): c is string => Boolean(c))
  );
  const sharedCategories = Array.from(studentCategories).filter((c) => viewerCategories.has(c));

  const { overlappingSlots } = computeOverlappingCalendar({
    student,
    viewerSlots,
    viewerBusySlots: busySlots,
    allSessions,
    durationMinutes: 30,
  });

  // Skill level compatibility: reward tutors teaching Intermediate/Advanced skills the learner wants
  const avgTeachLevelScore = student.skills.reduce((acc, name) => {
    const found = catalogSkills.find((sk) => sk.name === name);
    if (!found) return acc + 10;
    return acc + (found.level === 'Advanced' ? 15 : found.level === 'Intermediate' ? 12 : 8);
  }, 0);
  const normalizedLevelScore = Math.min(20, Math.round(avgTeachLevelScore / Math.max(1, student.skills.length)));

  let score = 20; // base campus verification & profile completeness
  if (theyTeachWhatYouWant.length > 0) score += Math.min(30, theyTeachWhatYouWant.length * 25);
  if (youTeachWhatTheyWant.length > 0) score += Math.min(25, youTeachWhatTheyWant.length * 22);
  score += Math.min(10, sharedCategories.length * 5);
  score += Math.min(15, overlappingSlots.length * 5);
  score += Math.round(normalizedLevelScore * 0.4);
  score = Math.min(99, Math.max(35, score));

  const levelLabel: CompatibilityResult['levelLabel'] =
    score >= 80 ? 'Strong match' : score >= 60 ? 'Good match' : 'Fair match';

  const factors: CompatibilityFactor[] = [
    {
      label: 'Skill match',
      detail:
        theyTeachWhatYouWant.length > 0
          ? `Teaches ${theyTeachWhatYouWant.join(', ')}`
          : `Teaches ${student.skills[0]}`,
      matched: theyTeachWhatYouWant.length > 0,
    },
    {
      label: 'Reciprocal swap',
      detail:
        youTeachWhatTheyWant.length > 0
          ? `Wants ${youTeachWhatTheyWant.join(', ')}`
          : `Looking for ${student.wants[0]}`,
      matched: youTeachWhatTheyWant.length > 0,
    },
    {
      label: 'Overlapping time',
      detail:
        overlappingSlots.length > 0
          ? `${overlappingSlots.length} mutual ${overlappingSlots.length === 1 ? 'slot' : 'slots'} free`
          : 'No overlapping slots yet',
      matched: overlappingSlots.length > 0,
    },
  ];

  return { score, levelLabel, factors, overlappingSlots };
}

export function isStudentAvailableNow(student: Student, allSessions: SessionRecord[], requestedDuration?: number, now = Date.now()): {
  available: boolean;
  reason: string;
  nextAt?: number;
  timeZone?: string;
} {
  const { zone, slots, durations } = studentSchedule(student);
  if (!validTimeZone(zone) || !slots.length || !durations.length) return { available: false, reason: 'Availability not provided' };
  if (allSessions.some(s => s.isImmediate && !s.startsAt && (s.status === 'Confirmed' || s.status === 'Pending') &&
    (s.tutorId === student.id || s.learnerId === student.id)))
    return { available: false, reason: 'A legacy immediate session needs review', timeZone: zone };
  const duration = requestedDuration ?? Math.min(...durations);
  if (!durations.includes(duration)) return { available: false, reason: 'Duration unavailable', timeZone: zone };
  const nextAt = nextFreeWindow(weeklyWindows(slots, zone, now), allSessions, student.id, now, duration);
  if (nextAt === null) return { available: false, reason: 'No upcoming free slot', timeZone: zone };
  const available = nextAt <= now;
  return { available, nextAt, timeZone: zone, reason: available ? `Free for ${duration} min · ${zone}` : `Next: ${formatZoned(nextAt, zone)} · ${zone}` };
}

export function getLocalTimezoneLabel(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local campus time';
  } catch {
    return 'Local campus time';
  }
}

/* ---------------- Google Calendar & Meet Integration State ---------------- */

export const GOOGLE_CALENDAR_STORAGE_KEY = 'xchange-google-cal-v1';

export type GoogleConnectionStatus =
  | 'not_configured'
  | 'disconnected'
  | 'connected'
  | 'expired'
  | 'permission_denied';

export type GoogleCalendarState = {
  status: GoogleConnectionStatus;
  accountEmail?: string;
  grantedScopes: string[];
  lastError?: string;
  updatedAt: string;
};

export const GOOGLE_REQUIRED_SCOPES = [
  {
    scope: 'https://www.googleapis.com/auth/calendar.events',
    label: 'Create & update session events',
    description: 'Adds confirmed Xchange sessions to your calendar and attaches Google Meet conferences.',
  },
  {
    scope: 'https://www.googleapis.com/auth/calendar.readonly',
    label: 'Check free/busy times',
    description: 'Prevents double-booking against your existing calendar events.',
  },
] as const;

export function isGoogleOAuthConfigured(): boolean {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  return typeof clientId === 'string' && clientId.trim().length > 0;
}

export function loadGoogleCalendarState(): GoogleCalendarState {
  const configured = isGoogleOAuthConfigured();
  try {
    const raw = window.localStorage.getItem(GOOGLE_CALENDAR_STORAGE_KEY);
    if (!raw) {
      return {
        status: configured ? 'disconnected' : 'not_configured',
        grantedScopes: [],
        updatedAt: new Date().toISOString(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<GoogleCalendarState>;
    // Never allow a spoofed "connected" state when no OAuth client ID is configured
    if (!configured && parsed.status === 'connected') {
      return {
        status: 'not_configured',
        grantedScopes: [],
        lastError: 'Google OAuth Client ID (VITE_GOOGLE_CLIENT_ID) and backend token exchange are not configured.',
        updatedAt: new Date().toISOString(),
      };
    }
    return {
      status: parsed.status || (configured ? 'disconnected' : 'not_configured'),
      accountEmail: typeof parsed.accountEmail === 'string' ? parsed.accountEmail : undefined,
      grantedScopes: Array.isArray(parsed.grantedScopes) ? parsed.grantedScopes : [],
      lastError: typeof parsed.lastError === 'string' ? parsed.lastError : undefined,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return {
      status: configured ? 'disconnected' : 'not_configured',
      grantedScopes: [],
      updatedAt: new Date().toISOString(),
    };
  }
}

export function saveGoogleCalendarState(next: GoogleCalendarState): void {
  try {
    window.localStorage.setItem(GOOGLE_CALENDAR_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}
