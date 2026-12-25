import {
  initialBounties,
  initialStudyBuddyContracts,
  sessions as mockSessions,
  students,
  type BountyItem,
  type StudyBuddyContract,
} from '@/data/mock';
import {
  LEARNING_GOAL_OPTIONS,
  type DemoAccount,
  type LearningGoalType,
  type SessionRecord,
  type SessionStatus,
} from '@/lib/types';

/**
 * IMPORTANT (Prototype Notice):
 * This app currently uses browser localStorage for demo purposes (Option B).
 * Before production / real Supabase migration, the following MUST be enforced
 * on the server/database (e.g., Postgres RLS + server RPCs), never only in the UI:
 *   1. Privacy & participant-only access control for sessions, agendas, notes, quizzes, and favourites.
 *   2. Quiz grading and withholding correct answers until after submission.
 *   3. Atomic double-booking prevention for scheduled and instant ("Available now") requests.
 *   4. Atomic wallet point deductions/credits for streak multipliers and bounty claims/payouts.
 */

export const STORAGE_KEYS = {
  sessions: 'xchange-sessions-v2',
  points: 'xchange-points',
  streaks: 'xchange-streaks',
  bounties: 'xchange-bounties',
} as const;

export const DEFAULT_POINTS = 275;

// One signed-in person can tutor some courses and learn other courses.
export const CURRENT_ACCOUNT: DemoAccount = {
  id: 0,
  name: 'Jordan Davis',
  initials: 'JD',
  email: 'jordan@northbridge.edu',
  branch: 'Computer Science',
  year: '3rd year',
  college: 'Northbridge University',
  accent: 'cola',
  teach: ['React & TypeScript', 'Data structures'],
  want: ['Figma product design', 'Public speaking'],
};

const mayaMock = students.find((student) => student.id === 2) || students[0];

const VALID_GOALS = new Set<string>(LEARNING_GOAL_OPTIONS.map((item) => item.value));
const VALID_STATUSES = new Set<string>(['Confirmed', 'Pending', 'Completed', 'Cancelled']);
const VALID_DURATIONS = new Set<number>([15, 30, 60]);

export function safeReadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeWriteJSON(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function findStudentIdByName(name: string): number {
  const match = students.find((student) => student.name === name);
  return match ? match.id : 1;
}

function getInitialSessions(): SessionRecord[] {
  const seededFromMock: SessionRecord[] = mockSessions.map((session, index) => {
    const tutorId = findStudentIdByName(session.tutor);
    const defaultGoals: {
      goal: LearningGoalType;
      topic: string;
      description?: string;
      note?: string;
    }[] = [
      {
        goal: 'Learn from scratch',
        topic: 'Auto layout & responsive components',
        description: 'Want to build one clean mobile screen using Figma auto layout and constraints.',
        note: 'Bringing my mobile app wireframe to the studio.',
      },
      {
        goal: 'Clear a particular doubt',
        topic: 'Feature scaling before gradient descent',
        description: 'Not sure when to use standardization vs min-max normalization on skewed features.',
        note: 'Will share my notebook link once confirmed.',
      },
      {
        goal: 'Practice a skill',
        topic: 'Opening hook for a 5-minute pitch',
        description: 'Rehearsing delivery, pacing, and transitions for my capstone presentation.',
      },
    ];
    const preset = defaultGoals[index] || {
      goal: 'Learn from scratch' as LearningGoalType,
      topic: session.skill,
    };

    return {
      id: session.id,
      learnerId: CURRENT_ACCOUNT.id,
      learnerName: CURRENT_ACCOUNT.name,
      learnerInitials: CURRENT_ACCOUNT.initials,
      tutorId,
      tutor: session.tutor,
      initials: session.initials,
      skill: session.skill,
      date: session.date,
      time: session.time,
      durationMinutes: 60,
      mode: session.mode,
      points: session.points,
      status: session.status,
      location: session.location,
      learningGoal: preset.goal,
      topic: preset.topic,
      goalDescription: preset.description,
      bookingNote: preset.note,
      createdAt: new Date(Date.now() - (index + 1) * 86_400_000).toISOString(),
    };
  });

  // Seed one pending request from Jordan to Maya so the learning side has a request.
  const incomingForMaya: SessionRecord = {
    id: 4,
    learnerId: CURRENT_ACCOUNT.id,
    learnerName: CURRENT_ACCOUNT.name,
    learnerInitials: CURRENT_ACCOUNT.initials,
    tutorId: mayaMock.id,
    tutor: mayaMock.name,
    initials: mayaMock.initials,
    skill: 'Motion design',
    date: 'Fri, 20 Sep',
    time: '5:00 – 5:30 PM',
    durationMinutes: 30,
    mode: 'Campus',
    points: Math.round((mayaMock.points * 30) / 60),
    status: 'Pending',
    location: 'Design Studio 2',
    learningGoal: 'Clear a particular doubt',
    topic: 'Spring easing curves for card transitions',
    goalDescription: 'My prototype card transition feels abrupt and bouncy. Would love feedback on easing settings.',
    bookingNote: 'I have the Figma file ready on my laptop.',
    createdAt: new Date(Date.now() - 3_600_000).toISOString(),
  };

  // Seed one confirmed session where Jordan is the tutor.
  const tutoringSession: SessionRecord = {
    id: 6,
    learnerId: 4,
    learnerName: 'Zoya Khan',
    learnerInitials: 'ZK',
    tutorId: CURRENT_ACCOUNT.id,
    tutor: CURRENT_ACCOUNT.name,
    initials: CURRENT_ACCOUNT.initials,
    skill: 'React & TypeScript',
    date: 'Tue, 17 Sep',
    time: '6:00 – 7:00 PM',
    durationMinutes: 60,
    mode: 'Online',
    points: 45,
    status: 'Confirmed',
    location: 'Google Meet',
    learningGoal: 'Learn from scratch',
    topic: 'Components, props, and state',
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
  };

  // Seed one pending request where Jordan is the tutor.
  const incomingForJordan: SessionRecord = {
    id: 7,
    learnerId: mayaMock.id,
    learnerName: mayaMock.name,
    learnerInitials: mayaMock.initials,
    tutorId: CURRENT_ACCOUNT.id,
    tutor: CURRENT_ACCOUNT.name,
    initials: CURRENT_ACCOUNT.initials,
    skill: 'React & TypeScript',
    date: 'Sat, 21 Sep',
    time: '1:00 – 1:30 PM',
    durationMinutes: 30,
    mode: 'Campus',
    points: 25,
    status: 'Pending',
    location: 'Library Room 3',
    learningGoal: 'Clear a particular doubt',
    topic: 'Why does my React list re-render on every keystroke?',
    goalDescription: 'I want to keep a search input smooth and understand when memoising helps.',
    bookingNote: 'I can bring my laptop with the component code.',
    createdAt: new Date(Date.now() - 1_800_000).toISOString(),
  };

  return [...seededFromMock, incomingForMaya, tutoringSession, incomingForJordan];
}

function normalizeSession(raw: unknown): SessionRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const id = typeof item.id === 'number' && Number.isFinite(item.id) ? item.id : null;
  const skill = typeof item.skill === 'string' && item.skill.trim() ? item.skill.trim() : null;
  const tutor = typeof item.tutor === 'string' && item.tutor.trim() ? item.tutor.trim() : null;
  if (id === null || !skill || !tutor) return null;

  const status: SessionStatus =
    typeof item.status === 'string' && VALID_STATUSES.has(item.status)
      ? (item.status as SessionStatus)
      : 'Pending';
  const durationMinutes =
    typeof item.durationMinutes === 'number' && VALID_DURATIONS.has(item.durationMinutes)
      ? (item.durationMinutes as 15 | 30 | 60)
      : 30;
  const learningGoal: LearningGoalType =
    typeof item.learningGoal === 'string' && VALID_GOALS.has(item.learningGoal)
      ? (item.learningGoal as LearningGoalType)
      : 'Learn from scratch';

  const tutorId =
    typeof item.tutorId === 'number' && Number.isFinite(item.tutorId)
      ? item.tutorId
      : findStudentIdByName(tutor);

  return {
    id,
    learnerId:
      typeof item.learnerId === 'number' && Number.isFinite(item.learnerId)
        ? item.learnerId
        : CURRENT_ACCOUNT.id,
    learnerName:
      typeof item.learnerName === 'string' && item.learnerName.trim()
        ? item.learnerName.trim()
        : CURRENT_ACCOUNT.name,
    learnerInitials:
      typeof item.learnerInitials === 'string' && item.learnerInitials.trim()
        ? item.learnerInitials.trim()
        : CURRENT_ACCOUNT.initials,
    tutorId,
    tutor,
    initials:
      typeof item.initials === 'string' && item.initials.trim()
        ? item.initials.trim()
        : tutor
            .split(' ')
            .map((part) => part[0])
            .join('')
            .slice(0, 2)
            .toUpperCase(),
    skill,
    date: typeof item.date === 'string' && item.date.trim() ? item.date : 'TBD',
    time: typeof item.time === 'string' && item.time.trim() ? item.time : 'Time TBD',
    durationMinutes,
    mode: item.mode === 'Online' ? 'Online' : 'Campus',
    points:
      typeof item.points === 'number' && Number.isFinite(item.points) && item.points >= 0
        ? item.points
        : 30,
    status,
    location:
      typeof item.location === 'string' && item.location.trim()
        ? item.location
        : 'Campus space TBD',
    learningGoal,
    topic:
      typeof item.topic === 'string' && item.topic.trim() ? item.topic.trim() : skill,
    goalDescription:
      typeof item.goalDescription === 'string' && item.goalDescription.trim()
        ? item.goalDescription.trim()
        : undefined,
    bookingNote:
      typeof item.bookingNote === 'string' && item.bookingNote.trim()
        ? item.bookingNote.trim()
        : undefined,
    partNumber:
      typeof item.partNumber === 'number' && Number.isFinite(item.partNumber) && item.partNumber >= 1
        ? Math.round(item.partNumber)
        : undefined,
    totalParts:
      typeof item.totalParts === 'number' && Number.isFinite(item.totalParts) && item.totalParts >= 1
        ? Math.round(item.totalParts)
        : undefined,
    slotKey: typeof item.slotKey === 'string' && item.slotKey.trim() ? item.slotKey.trim() : undefined,
    startsAt: typeof item.startsAt === 'string' && Number.isFinite(Date.parse(item.startsAt)) ? item.startsAt : undefined,
    timeZone: typeof item.timeZone === 'string' ? item.timeZone : undefined,
    tutorTimeZone: typeof item.tutorTimeZone === 'string' ? item.tutorTimeZone : undefined,
    isImmediate: item.isImmediate === true ? true : undefined,
    meetRequested: item.meetRequested === true ? true : undefined,
    meetUrl: typeof item.meetUrl === 'string' && item.meetUrl.trim() ? item.meetUrl.trim() : undefined,
    meetStatus:
      item.meetStatus === 'not_connected' ||
      item.meetStatus === 'not_requested' ||
      item.meetStatus === 'ready' ||
      item.meetStatus === 'failed'
        ? item.meetStatus
        : undefined,
    meetError: typeof item.meetError === 'string' && item.meetError.trim() ? item.meetError.trim() : undefined,
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt.trim()
        ? item.createdAt
        : new Date().toISOString(),
  };
}

export function loadSessionsFromStore(): SessionRecord[] {
  const raw = safeReadJSON<unknown>(STORAGE_KEYS.sessions, null);
  if (!Array.isArray(raw)) {
    const seeded = getInitialSessions();
    safeWriteJSON(STORAGE_KEYS.sessions, seeded);
    return seeded;
  }
  const normalized = raw
    .map((entry) => normalizeSession(entry))
    .filter((entry): entry is SessionRecord => entry !== null);
  if (normalized.length === 0 && raw.length > 0) {
    // Old or corrupted schema: recover safely with seed data.
    const seeded = getInitialSessions();
    safeWriteJSON(STORAGE_KEYS.sessions, seeded);
    return seeded;
  }
  return normalized;
}

export function saveSessionsToStore(nextSessions: SessionRecord[]): boolean {
  return safeWriteJSON(STORAGE_KEYS.sessions, nextSessions);
}

export function resetAllDemoSessions(): SessionRecord[] {
  const seeded = getInitialSessions();
  safeWriteJSON(STORAGE_KEYS.sessions, seeded);
  return seeded;
}

export function loadPointsFromStore(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.points);
    if (raw === null || raw.trim() === '') return DEFAULT_POINTS;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_POINTS;
    return Math.round(parsed);
  } catch {
    return DEFAULT_POINTS;
  }
}

export function savePointsToStore(nextPoints: number): boolean {
  const safeValue = Math.max(0, Math.round(nextPoints));
  try {
    window.localStorage.setItem(STORAGE_KEYS.points, String(safeValue));
    return true;
  } catch {
    return false;
  }
}

function normalizeContract(raw: unknown): StudyBuddyContract | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : null;
  const partnerId =
    typeof item.partnerId === 'string' && item.partnerId.trim()
      ? item.partnerId.trim()
      : typeof item.partnerId === 'number'
        ? String(item.partnerId)
        : null;
  const partnerName =
    typeof item.partnerName === 'string' && item.partnerName.trim()
      ? item.partnerName.trim()
      : null;
  if (!id || !partnerId || !partnerName) return null;

  const targetSessions =
    typeof item.targetSessions === 'number' && Number.isFinite(item.targetSessions) && item.targetSessions > 0
      ? Math.round(item.targetSessions)
      : 3;
  const completedSessions =
    typeof item.completedSessions === 'number' && Number.isFinite(item.completedSessions) && item.completedSessions >= 0
      ? Math.round(item.completedSessions)
      : 0;
  const skills = Array.isArray(item.skills)
    ? item.skills.filter((skill): skill is string => typeof skill === 'string' && skill.trim().length > 0)
    : [];

  return {
    id,
    partnerId,
    partnerName,
    partnerAvatar:
      typeof item.partnerAvatar === 'string' && item.partnerAvatar.trim()
        ? item.partnerAvatar.trim()
        : partnerName
            .split(' ')
            .map((part) => part[0])
            .join('')
            .slice(0, 2)
            .toUpperCase(),
    skills,
    completedSessions,
    targetSessions,
    streakActive: completedSessions >= targetSessions,
    bonusMultiplier:
      typeof item.bonusMultiplier === 'number' && Number.isFinite(item.bonusMultiplier) && item.bonusMultiplier >= 1
        ? item.bonusMultiplier
        : 1.1,
    lastSessionDate:
      typeof item.lastSessionDate === 'string' && item.lastSessionDate.trim()
        ? item.lastSessionDate.trim()
        : 'Not logged yet',
  };
}

export function loadStreaksFromStore(): StudyBuddyContract[] {
  const raw = safeReadJSON<unknown>(STORAGE_KEYS.streaks, null);
  if (!Array.isArray(raw)) {
    safeWriteJSON(STORAGE_KEYS.streaks, initialStudyBuddyContracts);
    return initialStudyBuddyContracts;
  }
  const normalized = raw
    .map((entry) => normalizeContract(entry))
    .filter((entry): entry is StudyBuddyContract => entry !== null);
  if (normalized.length === 0 && raw.length > 0) {
    safeWriteJSON(STORAGE_KEYS.streaks, initialStudyBuddyContracts);
    return initialStudyBuddyContracts;
  }
  return normalized;
}

export function saveStreaksToStore(contracts: StudyBuddyContract[]): boolean {
  return safeWriteJSON(STORAGE_KEYS.streaks, contracts);
}

const VALID_URGENCY = new Set<string>(['urgent', 'exam-week', 'standard']);
const VALID_BOUNTY_STATUS = new Set<string>(['open', 'claimed', 'solved']);

function normalizeBounty(raw: unknown): BountyItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : null;
  const title = typeof item.title === 'string' && item.title.trim() ? item.title.trim() : null;
  const topic = typeof item.topic === 'string' && item.topic.trim() ? item.topic.trim() : null;
  if (!id || !title || !topic) return null;

  const urgency: BountyItem['urgency'] =
    typeof item.urgency === 'string' && VALID_URGENCY.has(item.urgency)
      ? (item.urgency as BountyItem['urgency'])
      : 'standard';
  const status: BountyItem['status'] =
    typeof item.status === 'string' && VALID_BOUNTY_STATUS.has(item.status)
      ? (item.status as BountyItem['status'])
      : 'open';

  return {
    id,
    title,
    courseCode:
      typeof item.courseCode === 'string' && item.courseCode.trim()
        ? item.courseCode.trim()
        : undefined,
    topic,
    description:
      typeof item.description === 'string' && item.description.trim()
        ? item.description.trim()
        : '',
    postedBy:
      typeof item.postedBy === 'string' && item.postedBy.trim()
        ? item.postedBy.trim()
        : 'Campus Student',
    rewardPoints:
      typeof item.rewardPoints === 'number' && Number.isFinite(item.rewardPoints) && item.rewardPoints > 0
        ? Math.round(item.rewardPoints)
        : 25,
    urgency,
    deadline:
      typeof item.deadline === 'string' && item.deadline.trim()
        ? item.deadline.trim()
        : 'Tonight',
    status,
    claimedBy:
      typeof item.claimedBy === 'string' && item.claimedBy.trim()
        ? item.claimedBy.trim()
        : undefined,
  };
}

export function loadBountiesFromStore(): BountyItem[] {
  const raw = safeReadJSON<unknown>(STORAGE_KEYS.bounties, null);
  if (!Array.isArray(raw)) {
    safeWriteJSON(STORAGE_KEYS.bounties, initialBounties);
    return initialBounties;
  }
  const normalized = raw
    .map((entry) => normalizeBounty(entry))
    .filter((entry): entry is BountyItem => entry !== null);
  if (normalized.length === 0 && raw.length > 0) {
    safeWriteJSON(STORAGE_KEYS.bounties, initialBounties);
    return initialBounties;
  }
  return normalized;
}

export function saveBountiesToStore(bounties: BountyItem[]): boolean {
  return safeWriteJSON(STORAGE_KEYS.bounties, bounties);
}
