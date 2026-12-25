import { useCallback, useEffect, useId, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { ArrowRight, Bookmark, Check, ChevronDown, CircleAlert, Clock3, Flame, Plus, RotateCw, ShieldCheck, Sparkles, Star, Trophy, X, Zap } from 'lucide-react';
import type { BountyItem, Session, Student, StudyBuddyContract } from '@/data/mock';
import { WorldIcon } from '@/WorldIcon';
import SpotlightCard from '@/vendor/react-bits/SpotlightCard/SpotlightCard';
import { useMotionPreferences } from '@/motion/preferences';
import { playSound } from '@/audio/soundManager';

type Tone = 'cola' | 'pink' | 'cream' | 'dark' | 'white';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className={`brand-mark ${light ? 'brand-mark-light' : ''}`}>
      <WorldIcon name="block" size={30} />
      Xchange
    </span>
  );
}

export function Avatar({ initials, tone = 'cola', size = 'md' }: { initials: string; tone?: Tone; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  return <span className={`avatar avatar-${tone} avatar-${size} inline-flex items-center justify-center rounded-full shrink-0`}>{initials}</span>;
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
  const label = title.toLowerCase();
  const icon = label.includes('wallet') ? 'emerald' : label.includes('pod') || label.includes('communit') ? 'tree'
    : label.includes('session') || label.includes('note') ? 'book' : label.includes('leader') ? 'crystal'
      : label.includes('match') || label.includes('explore') ? 'map' : 'block';
  return <div className="page-title-row"><div><div className="eyebrow"><WorldIcon name={icon} size={18} />{eyebrow || 'Xchange'}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}

export function SectionHeading({ title, link, onLink }: { title: string; link?: string; onLink?: () => void }) {
  return <div className="section-heading"><h2>{title}</h2>{link && <button onClick={onLink}>{link}<ArrowRight size={15} /></button>}</div>;
}

export function Stars({ rating }: { rating: number }) {
  return <span className="stars"><Star size={14} fill="currentColor" /> {rating.toFixed(1)}</span>;
}

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    mounted.current = true;
    playSound('chestOpen');
    return () => {
      mounted.current = false;
      queueMicrotask(() => { if (!mounted.current) playSound('chestClose'); });
    };
  }, []);
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusable = () => Array.from(dialog.current?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
    ) || []).filter(element => element.getClientRects().length > 0);
    (focusable()[0] || dialog.current)?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeRef.current(); }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (!items.length) { event.preventDefault(); dialog.current?.focus(); return; }
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault(); items[items.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === items[items.length - 1]) {
        event.preventDefault(); items[0].focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, []);
  return <div className="modal-backdrop" onMouseDown={onClose}>
    <div ref={dialog} className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
      onMouseDown={(event) => event.stopPropagation()}>
      <div className="modal-head"><h3 id={titleId}>{title}</h3>
        <button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button>
      </div>{children}
    </div>
  </div>;
}

export function StudentCard({
  student,
  onRequest,
  onView,
  streakBadge,
  favoriteControl,
}: {
  student: Student;
  onRequest: () => void;
  onView: () => void;
  streakBadge?: ReactNode;
  favoriteControl?: ReactNode;
}) {
  const { motion, finePointer } = useMotionPreferences();
  const content = <>
      <div className="student-top">
        <Avatar initials={student.initials} tone={student.accent} size="lg" />
        <div className="student-identity">
          <div className="student-name">{student.name}{student.verified && <span className="verified"><Check size={11} /></span>}</div>
          <div>{student.branch} · {student.year}</div>
          <Stars rating={student.rating} />
        </div>
        {favoriteControl || <button className="icon-button"><ChevronDown size={18} /></button>}
      </div>
      <div className="skill-row">{student.skills.map((skill) => <Badge key={skill} tone={student.accent}>{skill}</Badge>)}{streakBadge}</div>
      <p className="student-role">{student.role}</p>
      <div className="student-meta"><span><Clock3 size={14} /> {student.availability}</span><strong>{student.points} pts<span>/hr</span></strong></div>
      <div className="card-actions"><Button variant="outline" size="sm" onClick={onView}>View profile</Button><Button size="sm" onClick={onRequest}>Request session</Button></div>
  </>;
  return motion && finePointer
    ? <SpotlightCard className="card student-card" theme="light" spotlightColor="#78a94d"
        intensity={0.45} borderGlow={0.35} proximity={0} flare={false}>{content}</SpotlightCard>
    : <Card className="student-card">{content}</Card>;
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description: string; action?: ReactNode }) {
  return <div className="empty-state">{icon || <CircleAlert size={24} />}<h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function ProgressBar({ value, tone = 'cola' }: { value: number; tone?: Tone }) {
  const percentage = Math.max(0, Math.min(100, value));
  return <div className={`progress-track progress-${tone}`} role="progressbar" aria-label="Progress"
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage}>
    <span style={{ width: `${percentage}%` }} />
  </div>;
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
  busySlots,
  onToggleSlot,
  onToggleDay,
  onOpenSession,
  onClear,
}: {
  selectedSlots: string[];
  bookedSessions?: Session[];
  busySlots?: Set<string>;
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
  const busyCount = busySlots ? busySlots.size : 0;
  return (
    <div className="weekly-calendar">
      <div className="calendar-toolbar">
        <div className="calendar-summary">
          <strong>{visibleBookedCount}</strong> booked {visibleBookedCount === 1 ? 'session' : 'sessions'} · <strong>{selectedSlots.length}</strong> available {selectedSlots.length === 1 ? 'slot' : 'slots'} across <strong>{activeDayCount}</strong> {activeDayCount === 1 ? 'day' : 'days'}
          {busyCount > 0 && <> · <strong>{busyCount}</strong> busy (.ics)</>}
        </div>
        <div className="calendar-legend">
          <span><i className="legend-dot available" /> Available</span>
          <span><i className="legend-dot confirmed" /> Confirmed</span>
          <span><i className="legend-dot pending" /> Pending</span>
          <span><i className="legend-dot completed" /> Completed</span>
          {busyCount > 0 && <span><i className="legend-dot busy" /> Busy (.ics)</span>}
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
            const availCount = selectedSlots.filter((slot) => slot.startsWith(`${day.key}|`) && !sessionsBySlot.has(slot) && !busySlots?.has(slot)).length;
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
                if (busySlots?.has(slotKey)) {
                  return (
                    <button
                      key={slotKey}
                      type="button"
                      role="gridcell"
                      disabled
                      className="calendar-slot busy-ics"
                      title={`${day.label} at ${time} — Busy from imported .ics timetable`}
                    >
                      <span className="slot-busy-label">Busy</span>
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
                    onClick={() => { playSound('tabSelect'); onToggleSlot(slotKey); }}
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

export type OverlapCalendarCell = {
  slotKey: string;
  day: string;
  time: string;
  status: 'overlap' | 'viewer-only' | 'tutor-only' | 'busy' | 'booked' | 'unavailable';
  reason?: string;
};

export function OverlappingCalendar({
  cells,
  selectedSlot,
  tutorFirstName,
  timezoneLabel,
  onSelectSlot,
}: {
  cells: OverlapCalendarCell[];
  selectedSlot: string;
  tutorFirstName: string;
  timezoneLabel: string;
  onSelectSlot: (slotKey: string) => void;
}) {
  const cellMap = new Map(cells.map((c) => [c.slotKey, c]));
  const overlapCount = cells.filter((c) => c.status === 'overlap').length;

  return (
    <div className="weekly-calendar overlap-calendar">
      <div className="calendar-toolbar">
        <div className="calendar-summary">
          <strong>{overlapCount}</strong> mutual {overlapCount === 1 ? 'slot' : 'slots'} · <small>{timezoneLabel}</small>
        </div>
        <div className="calendar-legend">
          <span><i className="legend-dot overlap" /> Mutual</span>
          <span><i className="legend-dot tutor-only" /> {tutorFirstName} free</span>
          <span><i className="legend-dot viewer-only" /> You free</span>
          <span><i className="legend-dot busy" /> Busy/Booked</span>
        </div>
      </div>
      <div className="calendar-scroll">
        <div className="calendar-grid overlap-grid" role="grid" aria-label={`Overlapping availability with ${tutorFirstName}`}>
          <div className="calendar-corner" aria-hidden="true">Time</div>
          {CALENDAR_DAYS.map((day) => (
            <div key={day.key} className="calendar-day-head static">{day.key}</div>
          ))}
          {CALENDAR_SLOTS.map((time) => (
            <div className="calendar-row" key={time} role="row">
              <div className="calendar-time" role="rowheader">{time}</div>
              {CALENDAR_DAYS.map((day) => {
                const slotKey = `${day.key}|${time}`;
                const cell = cellMap.get(slotKey);
                const status = cell?.status || 'unavailable';
                const isOverlap = status === 'overlap';
                const isSelected = selectedSlot === slotKey;
                return (
                  <button
                    key={slotKey}
                    type="button"
                    role="gridcell"
                    disabled={!isOverlap}
                    aria-selected={isSelected}
                    aria-label={`${day.label} at ${time}: ${cell?.reason || status}`}
                    title={cell?.reason || status}
                    className={`calendar-slot overlap-cell status-${status} ${isSelected ? 'selected' : ''}`}
                    onClick={() => { if (isOverlap && !isSelected) { playSound('tabSelect'); onSelectSlot(slotKey); } }}
                  >
                    {isSelected ? (
                      <span className="slot-available-label"><Check size={12} /> Picked</span>
                    ) : isOverlap ? (
                      <span className="slot-overlap-label">Free</span>
                    ) : status === 'busy' || status === 'booked' ? (
                      <span className="slot-busy-label">{status === 'booked' ? 'Booked' : 'Busy'}</span>
                    ) : (
                      <span className="slot-dash">–</span>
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

const CURRENT_USER_TEACH_SKILLS = ['React & TypeScript', 'Data structures'];
const CURRENT_USER_WANT_SKILLS = ['Figma product design', 'Public speaking'];

function getPartnerTone(partnerId: string): Tone {
  if (partnerId === '1' || partnerId === '4') return 'cream';
  if (partnerId === '2') return 'pink';
  return 'cola';
}

export function StudyBuddyCard({
  contract,
  onLogSession,
  onViewProfile,
}: {
  contract: StudyBuddyContract;
  onLogSession: (contractId: string) => void;
  onViewProfile?: (partnerId: string) => void;
}) {
  const progress = Math.min(100, Math.round((contract.completedSessions / contract.targetSessions) * 100));
  const initials =
    contract.partnerAvatar ||
    contract.partnerName
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  const remaining = Math.max(0, contract.targetSessions - contract.completedSessions);

  return (
    <Card className={`buddy-card ${contract.streakActive ? 'buddy-card-active' : ''}`}>
      <div className="buddy-card-head">
        <button
          type="button"
          className="buddy-partner-btn"
          onClick={() => onViewProfile?.(contract.partnerId)}
        >
          <Avatar initials={initials} tone={getPartnerTone(contract.partnerId)} size="md" />
          <div>
            <strong>{contract.partnerName}</strong>
            <span>Last swap: {contract.lastSessionDate}</span>
          </div>
        </button>
        <Badge tone={contract.streakActive ? 'cream' : 'pink'} dot={contract.streakActive}>
          {contract.streakActive ? (
            <><Flame size={11} /> +10% Active</>
          ) : (
            `${contract.completedSessions}/${contract.targetSessions}`
          )}
        </Badge>
      </div>

      <div className="buddy-skills">
        {contract.skills.map((skill) => (
          <Badge key={skill} tone="cola">{skill}</Badge>
        ))}
      </div>

      <div className="buddy-progress-wrap">
        <div className="buddy-progress-meta">
          <span>
            {contract.streakActive
              ? `${contract.completedSessions}-Session Streak · +10% Bonus Active`
              : `${contract.completedSessions} / ${contract.targetSessions} sessions to unlock +10%`}
          </span>
          <strong>{contract.streakActive ? `${contract.bonusMultiplier}x` : `${remaining} left`}</strong>
        </div>
        <ProgressBar value={progress} tone={contract.streakActive ? 'cream' : 'pink'} />
      </div>

      <div className="buddy-card-foot">
        <span className="buddy-bonus-hint">
          {contract.streakActive ? '+5 bonus pts per logged swap' : 'Unlocks +10% bonus at 3 sessions'}
        </span>
        <Button
          size="sm"
          variant={contract.streakActive ? 'primary' : 'soft'}
          onClick={() => onLogSession(contract.id)}
        >
          <Plus size={14} /> Log Session (+1)
        </Button>
      </div>
    </Card>
  );
}

type OrbitFilter = 'all' | 'matching' | 'online';

export function StudyBuddyOrbitPicker({
  students,
  contracts,
  onStartContract,
  onRequestSession,
  isFavorite,
  onToggleFavorite,
}: {
  students: Student[];
  contracts: StudyBuddyContract[];
  onStartContract: (student: Student) => void;
  onRequestSession: (student: Student) => void;
  isFavorite?: (studentId: number) => boolean;
  onToggleFavorite?: (student: Student) => void;
}) {
  const [filter, setFilter] = useState<OrbitFilter>('all');
  const [rotation, setRotation] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [justLocked, setJustLocked] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const dialRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ active: boolean; startPointerAngle: number; startRotation: number }>({
    active: false,
    startPointerAngle: 0,
    startRotation: 0,
  });
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const candidates = students.filter((student) => {
    if (student.name === 'Jordan Davis') return false;
    if (filter === 'online') return Boolean(student.online);
    if (filter === 'matching') {
      return (
        student.skills.some((skill) => CURRENT_USER_WANT_SKILLS.includes(skill)) ||
        student.wants.some((skill) => CURRENT_USER_TEACH_SKILLS.includes(skill))
      );
    }
    return true;
  });

  const safeCount = candidates.length;
  const activeIndex = safeCount > 0 ? ((selectedIndex % safeCount) + safeCount) % safeCount : 0;
  const activePeer = safeCount > 0 ? candidates[activeIndex] : null;
  const existingContract = activePeer
    ? contracts.find((contract) => contract.partnerId === String(activePeer.id))
    : undefined;

  const angleStep = safeCount > 0 ? 360 / safeCount : 360;

  const selectFilter = (next: OrbitFilter) => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setFilter(next);
    setIsSpinning(false);
    setRotation(0);
    setSelectedIndex(0);
    setJustLocked(false);
  };

  const snapToIndex = (targetRotation: number) => {
    if (safeCount === 0) return;
    const rawIndex = Math.round(-targetRotation / angleStep);
    const normalized = ((rawIndex % safeCount) + safeCount) % safeCount;
    const snappedRotation = rawIndex * -angleStep;
    setRotation(snappedRotation);
    setSelectedIndex(normalized);
    setJustLocked(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setJustLocked(false), 650);
  };

  const getPointerAngle = (clientX: number, clientY: number) => {
    const rect = dialRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (safeCount <= 1 || isSpinning) return;
    if ((event.target as HTMLElement).closest('button')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      active: true,
      startPointerAngle: getPointerAngle(event.clientX, event.clientY),
      startRotation: rotation,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const currentAngle = getPointerAngle(event.clientX, event.clientY);
    const delta = currentAngle - dragRef.current.startPointerAngle;
    setRotation(dragRef.current.startRotation + delta);
  };

  const finishDrag = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDragging(false);
    snapToIndex(rotation);
  };

  const handleSpin = () => {
    if (safeCount === 0 || isSpinning) return;
    let nextIdx = Math.floor(Math.random() * safeCount);
    if (safeCount > 1 && nextIdx === activeIndex) {
      nextIdx = (nextIdx + 1 + Math.floor(Math.random() * (safeCount - 1))) % safeCount;
    }

    if (prefersReducedMotion) {
      setSelectedIndex(nextIdx);
      setRotation(-nextIdx * angleStep);
      setJustLocked(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setJustLocked(false), 500);
      return;
    }

    const turns = 2 + Math.floor(Math.random() * 2);
    const currentMod = ((rotation % 360) + 360) % 360;
    const targetMod = ((-nextIdx * angleStep) % 360 + 360) % 360;
    const forwardDelta = (targetMod - currentMod + 360) % 360;
    const nextRotation = rotation + turns * 360 + forwardDelta;

    setIsSpinning(true);
    setJustLocked(false);
    setRotation(nextRotation);
    setSelectedIndex(nextIdx);

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setIsSpinning(false);
      setJustLocked(true);
      timerRef.current = window.setTimeout(() => setJustLocked(false), 650);
    }, 1850);
  };

  const selectNode = (idx: number) => {
    if (isSpinning) return;
    if (prefersReducedMotion) {
      setSelectedIndex(idx);
      setRotation(-idx * angleStep);
      setJustLocked(true);
      return;
    }
    const targetMod = ((-idx * angleStep) % 360 + 360) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    let delta = targetMod - currentMod;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    setRotation(rotation + delta);
    setSelectedIndex(idx);
    setJustLocked(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setJustLocked(false), 600);
  };

  const sharedWant = activePeer?.wants.find((skill) => CURRENT_USER_TEACH_SKILLS.includes(skill));
  const sharedTeach = activePeer?.skills.find((skill) => CURRENT_USER_WANT_SKILLS.includes(skill));

  return (
    <Card className="orbit-picker-card">
      <div className="orbit-picker-top">
        <div>
          <span className="card-eyebrow">Discover a study buddy</span>
          <h3>Revolving Orbit Picker</h3>
        </div>
        <div className="orbit-filters" role="group" aria-label="Filter study buddy candidates">
          {([
            ['all', 'All'],
            ['matching', 'Matching Skills'],
            ['online', 'Online Now'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={filter === key ? 'active' : ''}
              onClick={() => selectFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {activePeer ? (
        <div className="orbit-picker-body">
          <div className="orbit-dial-stage">
            <div className="orbit-pointer" aria-hidden="true" />
            <div
              ref={dialRef}
              className={`orbit-dial ${isDragging ? 'dragging' : ''} ${isSpinning ? 'spinning' : ''} ${justLocked ? 'locked' : ''}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              aria-label="Drag to rotate study buddy dial"
            >
              <div className="orbit-arc-inner" aria-hidden="true" />
              <div className="orbit-ticks" aria-hidden="true">
                {['0°', '90°', '180°', '270°'].map((deg, idx) => (
                  <span key={deg} className={`orbit-tick tick-${idx}`}>{deg}</span>
                ))}
              </div>

              <div
                className="orbit-ring"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: isDragging || prefersReducedMotion
                    ? 'none'
                    : isSpinning
                      ? 'transform 1.8s cubic-bezier(0.16, 1, 0.3, 1)'
                      : 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {candidates.map((student, idx) => {
                  const angleDeg = idx * angleStep - 90;
                  const angleRad = (angleDeg * Math.PI) / 180;
                  const x = 50 + 40 * Math.cos(angleRad);
                  const y = 50 + 40 * Math.sin(angleRad);
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={student.id}
                      type="button"
                      className={`orbit-node ${isActive ? 'active' : ''}`}
                      style={{
                        left: `${x}%`,
                        top: `${y}%`,
                        transform: `translate(-50%, -50%) rotate(${-rotation}deg)`,
                      }}
                      onClick={() => selectNode(idx)}
                      aria-label={`Select ${student.name}`}
                    >
                      <Avatar initials={student.initials} tone={student.accent} size="sm" />
                      {student.online && <span className="orbit-online-dot" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>

              <div className="orbit-hub">
                <Avatar initials={activePeer.initials} tone={activePeer.accent} size="md" />
                <strong>{activePeer.name.split(' ')[0]}</strong>
                <span>{activePeer.skills[0]}</span>
              </div>
            </div>

            <div className="orbit-dial-actions">
              <Button size="sm" onClick={handleSpin} disabled={isSpinning}>
                <RotateCw size={14} className={isSpinning ? 'orbit-spin-icon' : ''} />
                {isSpinning ? 'Spinning...' : 'Spin for Buddy'}
              </Button>
              <span className="orbit-hint">Drag ring or spin</span>
            </div>
          </div>

          <div className={`orbit-result ${justLocked ? 'result-pulse' : ''}`}>
            <div className="orbit-result-head">
              <Avatar initials={activePeer.initials} tone={activePeer.accent} size="lg" />
              <div className="orbit-result-info">
                <div className="orbit-result-name">
                  <strong>{activePeer.name}</strong>
                  {activePeer.verified && <span className="verified"><Check size={11} /></span>}
                  {activePeer.online && <Badge tone="cream" dot>Online</Badge>}
                </div>
                <span>{activePeer.branch} · {activePeer.year}</span>
                <div className="orbit-result-stats">
                  <Stars rating={activePeer.rating} />
                  <span><ShieldCheck size={13} /> {activePeer.sessions} swaps</span>
                </div>
              </div>
              {onToggleFavorite && (
                <FavoriteButton
                  active={Boolean(isFavorite?.(activePeer.id))}
                  label={activePeer.name}
                  onToggle={() => onToggleFavorite(activePeer)}
                />
              )}
            </div>

            <div className="orbit-skill-rows">
              <div>
                <span className="card-eyebrow">Teaches</span>
                <div className="orbit-chip-row">
                  {activePeer.skills.map((skill) => <Badge key={skill} tone="cola">{skill}</Badge>)}
                </div>
              </div>
              <div>
                <span className="card-eyebrow">Wants to learn</span>
                <div className="orbit-chip-row">
                  {activePeer.wants.map((skill) => <Badge key={skill} tone="pink">{skill}</Badge>)}
                </div>
              </div>
            </div>

            <div className="orbit-availability-hint">
              <Clock3 size={14} />
              <span>
                {activePeer.availability}
                {sharedTeach && sharedWant ? ` · Swap ${sharedTeach} for ${sharedWant}` : ''}
              </span>
            </div>

            <div className="orbit-result-actions">
              {existingContract ? (
                <Button variant="soft" size="sm" onClick={() => onStartContract(activePeer)}>
                  <Flame size={14} />
                  {existingContract.streakActive
                    ? `Streak Active (${existingContract.completedSessions} swaps)`
                    : `Contract Active · ${existingContract.completedSessions}/${existingContract.targetSessions}`}
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={() => onStartContract(activePeer)}>
                  <Plus size={14} /> Start Buddy Contract
                </Button>
              )}
              <Button size="sm" onClick={() => onRequestSession(activePeer)}>
                Request Session <ArrowRight size={14} />
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <EmptyState
          title="No buddies match this filter"
          description="Try switching back to All to spin the full campus circle."
          action={<Button variant="outline" size="sm" onClick={() => selectFilter('all')}>Show all buddies</Button>}
        />
      )}
    </Card>
  );
}

export function BountyCard({
  bounty,
  onClaim,
  onSolve,
}: {
  bounty: BountyItem;
  onClaim: (bountyId: string) => void;
  onSolve: (bountyId: string) => void;
}) {
  const urgencyLabel =
    bounty.urgency === 'exam-week'
      ? 'Exam Week'
      : bounty.urgency === 'urgent'
        ? 'Urgent'
        : 'Standard';
  const urgencyTone: Tone =
    bounty.urgency === 'urgent'
      ? 'cola'
      : bounty.urgency === 'exam-week'
        ? 'pink'
        : 'cream';

  return (
    <Card className={`bounty-card bounty-${bounty.urgency} bounty-status-${bounty.status}`}>
      <div className="bounty-card-top">
        <div className="bounty-badges">
          {bounty.courseCode && <span className="bounty-course-pill">{bounty.courseCode}</span>}
          <Badge tone={urgencyTone} dot={bounty.urgency !== 'standard'}>
            {bounty.urgency === 'urgent' && <Zap size={10} />}
            {bounty.urgency === 'exam-week' && <Trophy size={10} />}
            {urgencyLabel}
          </Badge>
          <Badge tone="white">{bounty.topic}</Badge>
        </div>
        <div className="bounty-reward-pill" aria-label={`Bounty reward ${bounty.rewardPoints} points`}>
          <strong>+{bounty.rewardPoints}</strong>
          <span>pts</span>
        </div>
      </div>

      <h3 className="bounty-title">{bounty.title}</h3>
      <p className="bounty-desc">{bounty.description}</p>

      <div className="bounty-meta-row">
        <span>Posted by <strong>{bounty.postedBy}</strong></span>
        <span className="bounty-deadline">
          <Clock3 size={12} /> {bounty.deadline}
        </span>
      </div>

      <div className="bounty-card-foot">
        <div className="bounty-status-copy">
          {bounty.status === 'open' && <span className="bounty-open-hint">Open · First solver claims</span>}
          {bounty.status === 'claimed' && (
            <span className="bounty-claimed-hint">
              Claimed by <strong>{bounty.claimedBy || 'Jordan Davis'}</strong>
            </span>
          )}
          {bounty.status === 'solved' && (
            <span className="bounty-solved-hint">
              <Check size={13} /> Solved · +{bounty.rewardPoints} pts awarded
            </span>
          )}
        </div>

        {bounty.status === 'open' && (
          <Button size="sm" onClick={() => onClaim(bounty.id)}>
            Claim Bounty <ArrowRight size={14} />
          </Button>
        )}
        {bounty.status === 'claimed' && (
          <Button size="sm" variant="dark" onClick={() => onSolve(bounty.id)}>
            <Check size={14} /> Mark Solved & Collect
          </Button>
        )}
        {bounty.status === 'solved' && (
          <span className="bounty-solved-pill" aria-disabled="true">
            Solved · +{bounty.rewardPoints} pts awarded
          </span>
        )}
      </div>
    </Card>
  );
}

/* ---------------- Favourite Tutors (localStorage: xchange-favorites) ---------------- */

export const FAVORITES_STORAGE_KEY = 'xchange-favorites';
const FAVORITES_CHANGE_EVENT = 'xchange-favorites-changed';

function normalizeFavoriteIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const result: number[] = [];
  for (const item of raw) {
    const id = typeof item === 'number' ? item : typeof item === 'string' && /^\d+$/.test(item) ? Number(item) : NaN;
    if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

function readFavorites(): number[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    return normalizeFavoriteIds(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeFavorites(ids: number[]): void {
  const safe = normalizeFavoriteIds(ids);
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // Ignore storage quota or private-mode errors
  }
  window.dispatchEvent(new CustomEvent(FAVORITES_CHANGE_EVENT, { detail: safe }));
}

export function useFavorites(): {
  favorites: number[];
  isFavorite: (studentId: number) => boolean;
  toggleFavorite: (studentId: number) => { added: boolean; previousIndex: number };
  restoreFavorite: (studentId: number, index?: number) => void;
} {
  const [favorites, setFavorites] = useState<number[]>(() => readFavorites());

  useEffect(() => {
    const handleLocal = (event: Event) => {
      const detail = (event as CustomEvent<number[]>).detail;
      setFavorites(Array.isArray(detail) ? detail : readFavorites());
    };
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === FAVORITES_STORAGE_KEY) {
        setFavorites(readFavorites());
      }
    };
    window.addEventListener(FAVORITES_CHANGE_EVENT, handleLocal);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(FAVORITES_CHANGE_EVENT, handleLocal);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const isFavorite = useCallback(
    (studentId: number) => favorites.includes(studentId),
    [favorites]
  );

  const toggleFavorite = useCallback((studentId: number) => {
    const current = readFavorites();
    const existingIndex = current.indexOf(studentId);
    if (existingIndex !== -1) {
      const next = current.filter((id) => id !== studentId);
      writeFavorites(next);
      return { added: false, previousIndex: existingIndex };
    }
    const next = [studentId, ...current];
    writeFavorites(next);
    return { added: true, previousIndex: -1 };
  }, []);

  const restoreFavorite = useCallback((studentId: number, index = 0) => {
    const current = readFavorites().filter((id) => id !== studentId);
    const insertAt = Math.min(Math.max(0, index), current.length);
    const next = [...current.slice(0, insertAt), studentId, ...current.slice(insertAt)];
    writeFavorites(next);
  }, []);

  return { favorites, isFavorite, toggleFavorite, restoreFavorite };
}

export function FavoriteButton({
  active,
  label,
  onToggle,
  size = 'md',
  className = '',
}: {
  active: boolean;
  label: string;
  onToggle: () => void;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const [popping, setPopping] = useState(false);
  const popTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
  }, []);

  const handleClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    event.preventDefault();
    if (!active) {
      setPopping(true);
      if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
      popTimerRef.current = window.setTimeout(() => setPopping(false), 320);
    }
    onToggle();
  };

  const actionLabel = active
    ? `Remove ${label} from favourite tutors`
    : `Save ${label} to favourite tutors`;

  return (
    <button
      type="button"
      className={`favorite-btn favorite-btn-${size} ${active ? 'active' : ''} ${popping ? 'pop' : ''} ${className}`}
      aria-label={actionLabel}
      aria-pressed={active}
      title={active ? 'Saved in favourites' : 'Save to favourites'}
      onClick={handleClick}
    >
      <Bookmark size={size === 'sm' ? 15 : 17} fill={active ? 'currentColor' : 'none'} />
    </button>
  );
}
