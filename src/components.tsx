import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Check, ChevronDown, CircleAlert, Clock3, Compass, Flame, Plus, RotateCw, Sparkles, Star, Trophy, X, Zap } from 'lucide-react';
import type { BountyItem, Session, Student, StudyBuddyContract } from '@/data/mock';

type Tone = 'cola' | 'pink' | 'cream' | 'dark' | 'white';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className={`brand-mark ${light ? 'brand-mark-light' : ''}`}>
      <span className="brand-mark-dot" />
      Xchange
    </span>
  );
}

export function Avatar({ initials, tone = 'cola', size = 'md' }: { initials: string; tone?: Tone; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  return <span className={`avatar avatar-${tone} avatar-${size}`}>{initials}</span>;
}

export function Button({ children, onClick, variant = 'primary', size = 'md', icon, type = 'button', disabled = false }: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'soft' | 'outline' | 'ghost' | 'dark'; size?: 'sm' | 'md' | 'lg'; icon?: ReactNode; type?: 'button' | 'submit'; disabled?: boolean }) {
  return <button className={`button button-${variant} button-${size}`} onClick={onClick} type={type} disabled={disabled}>{children}{icon}</button>;
}

export function Badge({ children, tone = 'cola', dot = false }: { children: ReactNode; tone?: Tone; dot?: boolean }) {
  return <span className={`badge badge-${tone}`}>{dot && <span className="badge-dot" />}{children}</span>;
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return <div className={`card ${className}`} onClick={onClick}>{children}</div>;
}

export function PageTitle({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="page-title-row"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}

export function SectionHeading({ title, link, onLink }: { title: string; link?: string; onLink?: () => void }) {
  return <div className="section-heading"><h2>{title}</h2>{link && <button onClick={onLink}>{link}<ArrowRight size={15} /></button>}</div>;
}

export function Stars({ rating }: { rating: number }) {
  return <span className="stars"><Star size={14} fill="currentColor" /> {rating.toFixed(1)}</span>;
}

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal" onMouseDown={(event) => event.stopPropagation()}><div className="modal-head"><h3>{title}</h3><button className="icon-button" onClick={onClose}><X size={18} /></button></div>{children}</div></div>;
}

export function StudentCard({ student, onRequest, onView, streakBadge }: { student: Student; onRequest: () => void; onView: () => void; streakBadge?: ReactNode }) {
  return <Card className="student-card"><div className="student-top"><Avatar initials={student.initials} tone={student.accent} size="lg" /><div className="student-identity"><div className="student-name">{student.name}{student.verified && <span className="verified"><Check size={11} /></span>}</div><div>{student.branch} · {student.year}</div><Stars rating={student.rating} /></div><button className="icon-button"><ChevronDown size={18} /></button></div><div className="skill-row">{student.skills.map((skill) => <Badge key={skill} tone={student.accent}>{skill}</Badge>)}{streakBadge}</div><p className="student-role">{student.role}</p><div className="student-meta"><span><Clock3 size={14} /> {student.availability}</span><strong>{student.points} pts<span>/hr</span></strong></div><div className="card-actions"><Button variant="outline" size="sm" onClick={onView}>View profile</Button><Button size="sm" onClick={onRequest}>Request session</Button></div></Card>;
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description: string; action?: ReactNode }) {
  return <div className="empty-state">{icon || <CircleAlert size={24} />}<h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function ProgressBar({ value, tone = 'cola' }: { value: number; tone?: Tone }) {
  return <div className={`progress-track progress-${tone}`}><span style={{ width: `${value}%` }} /></div>;
}

export function Kicker({ children }: { children: ReactNode }) {
  return <span className="kicker"><Sparkles size={13} />{children}</span>;
}

export const CALENDAR_DAYS = [
  { key: 'Mon', label: 'Monday' },
  { key: 'Tue', label: 'Tuesday' },
  { key: 'Wed', label: 'Wednesday' },
  { key: 'Thu', label: 'Thursday' },
  { key: 'Fri', label: 'Friday' },
  { key: 'Sat', label: 'Saturday' },
  { key: 'Sun', label: 'Sunday' },
] as const;

export const CALENDAR_SLOTS = [
  '9:00 AM',
  '11:00 AM',
  '1:00 PM',
  '3:00 PM',
  '4:00 PM',
  '5:00 PM',
  '6:00 PM',
  '7:00 PM',
  '8:00 PM',
] as const;

export const AVAILABILITY_STORAGE_KEY = 'xchange-availability';

export const DEFAULT_AVAILABILITY: string[] = [
  'Tue|6:00 PM',
  'Tue|7:00 PM',
  'Thu|6:00 PM',
  'Sat|11:00 AM',
  'Sat|1:00 PM',
];

export function loadAvailability(): string[] {
  try {
    const raw = localStorage.getItem(AVAILABILITY_STORAGE_KEY);
    if (!raw) return DEFAULT_AVAILABILITY;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_AVAILABILITY;
    const validDays = new Set<string>(CALENDAR_DAYS.map((day) => day.key));
    const validTimes = new Set<string>(CALENDAR_SLOTS);
    return parsed.filter((item): item is string => {
      if (typeof item !== 'string') return false;
      const [day, time] = item.split('|');
      return validDays.has(day) && validTimes.has(time);
    });
  } catch {
    return DEFAULT_AVAILABILITY;
  }
}

export function formatAvailabilitySummary(selectedSlots: string[]): { days: string[]; summary: string } {
  const days = CALENDAR_DAYS.filter((day) => selectedSlots.some((slot) => slot.startsWith(`${day.key}|`))).map((day) => day.key);
  if (days.length === 0) return { days: [], summary: 'No slots selected yet' };
  const label = days.length === 1 ? days[0] : `${days.slice(0, -1).join(', ')} & ${days[days.length - 1]}`;
  return { days, summary: `${label} · ${selectedSlots.length} ${selectedSlots.length === 1 ? 'slot' : 'slots'}` };
}

function getSessionSlotKey(session: Session): string | null {
  const day = CALENDAR_DAYS.find((item) => session.date.startsWith(item.key))?.key;
  if (!day) return null;
  const match = session.time.match(/^(\d{1,2}):(\d{2})/);
  const meridiemMatch = session.time.match(/(AM|PM)/i);
  if (!match || !meridiemMatch) return null;
  const hour = Number(match[1]);
  const meridiem = meridiemMatch[1].toUpperCase();
  const target = `${hour}:00 ${meridiem}`;
  if ((CALENDAR_SLOTS as readonly string[]).includes(target)) return `${day}|${target}`;
  const isAfternoonStart = meridiem === 'PM' && hour === 4;
  if (isAfternoonStart) return `${day}|4:00 PM`;
  return null;
}

export function WeeklyCalendar({
  selectedSlots,
  bookedSessions = [],
  onToggleSlot,
  onToggleDay,
  onOpenSession,
  onClear,
}: {
  selectedSlots: string[];
  bookedSessions?: Session[];
  onToggleSlot: (slotKey: string) => void;
  onToggleDay: (dayKey: string) => void;
  onOpenSession?: (sessionId: number) => void;
  onClear: () => void;
}) {
  const sessionsBySlot = new Map<string, Session>();
  bookedSessions.forEach((session) => {
    if (session.status === 'Cancelled') return;
    const key = getSessionSlotKey(session);
    if (key) sessionsBySlot.set(key, session);
  });
  const activeDayCount = CALENDAR_DAYS.filter((day) => selectedSlots.some((slot) => slot.startsWith(`${day.key}|`))).length;
  const visibleBookedCount = sessionsBySlot.size;
  return (
    <div className="weekly-calendar">
      <div className="calendar-toolbar">
        <div className="calendar-summary">
          <strong>{visibleBookedCount}</strong> booked {visibleBookedCount === 1 ? 'session' : 'sessions'} · <strong>{selectedSlots.length}</strong> available {selectedSlots.length === 1 ? 'slot' : 'slots'} across <strong>{activeDayCount}</strong> {activeDayCount === 1 ? 'day' : 'days'}
        </div>
        <div className="calendar-legend">
          <span><i className="legend-dot available" /> Available</span>
          <span><i className="legend-dot confirmed" /> Confirmed</span>
          <span><i className="legend-dot pending" /> Pending</span>
          <span><i className="legend-dot completed" /> Completed</span>
          <span><i className="legend-dot unavailable" /> Unavailable</span>
          {selectedSlots.length > 0 && (
            <button type="button" className="calendar-clear" onClick={onClear}>Clear availability</button>
          )}
        </div>
      </div>
      <div className="calendar-scroll">
        <div className="calendar-grid" role="grid" aria-label="Weekly sessions and availability calendar">
          <div className="calendar-corner" aria-hidden="true">Time</div>
          {CALENDAR_DAYS.map((day) => {
            const availCount = selectedSlots.filter((slot) => slot.startsWith(`${day.key}|`) && !sessionsBySlot.has(slot)).length;
            const bookedCount = Array.from(sessionsBySlot.keys()).filter((slot) => slot.startsWith(`${day.key}|`)).length;
            const hasSlots = availCount > 0 || bookedCount > 0;
            return (
              <button
                key={day.key}
                type="button"
                className={`calendar-day-head ${hasSlots ? 'has-slots' : ''} ${bookedCount > 0 ? 'has-booked' : ''}`}
                onClick={() => onToggleDay(day.key)}
                title={availCount > 0 ? `Clear ${day.label} available slots` : `Mark open ${day.label} slots available`}
              >
                <span>{day.key}</span>
                {hasSlots && (
                  <small>
                    {bookedCount > 0 ? `${bookedCount} booked` : ''}
                    {bookedCount > 0 && availCount > 0 ? ' · ' : ''}
                    {availCount > 0 ? `${availCount} open` : ''}
                  </small>
                )}
              </button>
            );
          })}
          {CALENDAR_SLOTS.map((time) => (
            <div className="calendar-row" key={time} role="row">
              <div className="calendar-time" role="rowheader">{time}</div>
              {CALENDAR_DAYS.map((day) => {
                const slotKey = `${day.key}|${time}`;
                const booked = sessionsBySlot.get(slotKey);
                if (booked) {
                  const statusClass = booked.status.toLowerCase();
                  return (
                    <button
                      key={slotKey}
                      type="button"
                      role="gridcell"
                      className={`calendar-slot booked ${statusClass}`}
                      onClick={() => onOpenSession?.(booked.id)}
                      title={`${booked.skill} with ${booked.tutor} (${booked.status}) · ${booked.time}`}
                    >
                      <span className="booked-chip-title">{booked.skill}</span>
                      <span className="booked-chip-meta">{booked.tutor.split(' ')[0]} · {booked.time.split('–')[0].trim()}</span>
                    </button>
                  );
                }
                const selected = selectedSlots.includes(slotKey);
                return (
                  <button
                    key={slotKey}
                    type="button"
                    role="gridcell"
                    aria-selected={selected}
                    aria-label={`${day.label} at ${time} ${selected ? 'available' : 'unavailable'}`}
                    className={`calendar-slot ${selected ? 'selected' : ''}`}
                    onClick={() => onToggleSlot(slotKey)}
                  >
                    {selected ? (
                      <span className="slot-available-label"><Check size={12} /> Open</span>
                    ) : (
                      <span className="slot-plus">+</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
