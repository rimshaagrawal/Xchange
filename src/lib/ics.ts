import { CALENDAR_DAYS, CALENDAR_SLOTS } from '@/components';

export const ICS_BUSY_STORAGE_KEY = 'xchange-ics-busy-v1';

export type ImportedBusyEvent = {
  id: string;
  uid: string;
  summary: string;
  days: string[];
  startTime: string;
  endTime: string;
  recurring: boolean;
  slots: string[];
};

const ICS_DAY_MAP: Record<string, string> = {
  MO: 'Mon',
  TU: 'Tue',
  WE: 'Wed',
  TH: 'Thu',
  FR: 'Fri',
  SA: 'Sat',
  SU: 'Sun',
};

const JS_DAY_TO_KEY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function slotLabelToMinutes(label: string): number {
  const match = label.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return -1;
  const hour = Number(match[1]);
  const min = Number(match[2]);
  const meridiem = match[3].toUpperCase();
  return ((hour % 12) + (meridiem === 'PM' ? 12 : 0)) * 60 + min;
}

function formatMinutes(totalMinutes: number): string {
  const normalized = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const hour24 = Math.floor(normalized / 60);
  const min = normalized % 60;
  const meridiem = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${String(min).padStart(2, '0')} ${meridiem}`;
}

function parseIcsDateTime(raw: string): { date: Date; isAllDay: boolean } | null {
  const cleaned = raw.trim();
  const dateOnly = cleaned.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    return { date: new Date(Number(y), Number(m) - 1, Number(d), 9, 0, 0), isAllDay: true };
  }
  const dtMatch = cleaned.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/i);
  if (!dtMatch) return null;
  const [, y, m, d, hh, mm, ss = '00', z] = dtMatch;
  if (z) {
    return {
      date: new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss))),
      isAllDay: false,
    };
  }
  return {
    date: new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss)),
    isAllDay: false,
  };
}

function unfoldIcsLines(raw: string): string[] {
  return raw.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
}

function mapRangeToCalendarSlots(days: string[], startMin: number, endMin: number): string[] {
  const effectiveEnd = endMin > startMin ? endMin : startMin + 60;
  const matched: string[] = [];
  for (const day of days) {
    for (const slotLabel of CALENDAR_SLOTS) {
      const slotStart = slotLabelToMinutes(slotLabel);
      const slotEnd = slotStart + 60;
      if (startMin < slotEnd && effectiveEnd > slotStart) {
        matched.push(`${day}|${slotLabel}`);
      }
    }
  }
  return matched;
}

export function parseIcsTimetable(rawContent: string): {
  ok: true;
  events: ImportedBusyEvent[];
} | {
  ok: false;
  error: string;
} {
  if (!rawContent || !rawContent.trim()) {
    return { ok: false, error: 'The selected .ics file is empty.' };
  }
  if (!rawContent.includes('BEGIN:VCALENDAR')) {
    return { ok: false, error: 'Invalid calendar file: missing BEGIN:VCALENDAR header.' };
  }

  const lines = unfoldIcsLines(rawContent);
  const events: ImportedBusyEvent[] = [];
  let inEvent = false;
  let props: Record<string, string> = {};

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === 'BEGIN:VEVENT') {
      inEvent = true;
      props = {};
      continue;
    }
    if (trimmed === 'END:VEVENT') {
      inEvent = false;
      const dtStartRaw = props.DTSTART;
      if (!dtStartRaw) continue;
      const startParsed = parseIcsDateTime(dtStartRaw);
      if (!startParsed) continue;

      const endParsed = props.DTEND ? parseIcsDateTime(props.DTEND) : null;
      const startMin = startParsed.isAllDay
        ? 9 * 60
        : startParsed.date.getHours() * 60 + startParsed.date.getMinutes();
      const endMin = startParsed.isAllDay
        ? 17 * 60
        : endParsed
          ? endParsed.date.getHours() * 60 + endParsed.date.getMinutes()
          : startMin + 60;

      const rrule = props.RRULE || '';
      const recurring = /FREQ=WEEKLY/i.test(rrule);
      let days: string[] = [];
      const byDayMatch = rrule.match(/BYDAY=([A-Z,]+)/i);
      if (byDayMatch) {
        days = byDayMatch[1]
          .split(',')
          .map((code) => ICS_DAY_MAP[code.trim().toUpperCase()])
          .filter((day): day is string => Boolean(day));
      }
      if (days.length === 0) {
        days = [JS_DAY_TO_KEY[startParsed.date.getDay()]];
      }
      days = CALENDAR_DAYS.map((d) => d.key).filter((key) => days.includes(key));

      const slots = mapRangeToCalendarSlots(days, startMin, endMin);
      if (slots.length === 0) continue;

      const summary = (props.SUMMARY || 'Busy timetable block').replace(/\\,/g, ',').replace(/\\n/g, ' ').trim();
      const uid = (props.UID || `${summary}-${days.join(',')}-${startMin}`).trim();
      const id = `${uid}::${days.join(',')}::${startMin}-${endMin}`;

      events.push({
        id,
        uid,
        summary,
        days,
        startTime: formatMinutes(startMin),
        endTime: formatMinutes(endMin > startMin ? endMin : startMin + 60),
        recurring,
        slots,
      });
      continue;
    }

    if (inEvent && trimmed.includes(':')) {
      const colonIdx = trimmed.indexOf(':');
      const rawKey = trimmed.slice(0, colonIdx);
      const value = trimmed.slice(colonIdx + 1);
      const propName = rawKey.split(';')[0].toUpperCase();
      props[propName] = value;
    }
  }

  if (events.length === 0) {
    return {
      ok: false,
      error: 'No valid timetable events overlapping campus hours (9:00 AM – 9:00 PM) were found in this .ics file.',
    };
  }

  return { ok: true, events };
}

export function loadImportedBusyEvents(): ImportedBusyEvent[] {
  try {
    const raw = window.localStorage.getItem(ICS_BUSY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ImportedBusyEvent =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.summary === 'string' &&
        Array.isArray(item.slots)
    );
  } catch {
    return [];
  }
}

export function saveImportedBusyEvents(events: ImportedBusyEvent[]): boolean {
  try {
    window.localStorage.setItem(ICS_BUSY_STORAGE_KEY, JSON.stringify(events));
    return true;
  } catch {
    return false;
  }
}

export function clearImportedBusyEvents(): boolean {
  try {
    window.localStorage.removeItem(ICS_BUSY_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function getImportedBusySlotSet(): Set<string> {
  const events = loadImportedBusyEvents();
  const busy = new Set<string>();
  events.forEach((ev) => ev.slots.forEach((slot) => busy.add(slot)));
  return busy;
}

export function previewIcsImport(rawContent: string, existing: ImportedBusyEvent[]): {
  ok: true;
  newEvents: ImportedBusyEvent[];
  duplicateCount: number;
} | {
  ok: false;
  error: string;
} {
  const parsed = parseIcsTimetable(rawContent);
  if (!parsed.ok) return parsed;
  const existingKeys = new Set(existing.map((item) => item.id));
  const seenInFile = new Set<string>();
  const newEvents: ImportedBusyEvent[] = [];
  let duplicateCount = 0;

  for (const ev of parsed.events) {
    if (existingKeys.has(ev.id) || seenInFile.has(ev.id)) {
      duplicateCount += 1;
      continue;
    }
    seenInFile.add(ev.id);
    newEvents.push(ev);
  }

  return { ok: true, newEvents, duplicateCount };
}
