import { students, type BountyItem, type Student, type StudyBuddyContract } from '@/data/mock';
import {
  CURRENT_ACCOUNT,
  loadBountiesFromStore,
  loadPointsFromStore,
  loadSessionsFromStore,
  loadStreaksFromStore,
  resetAllDemoSessions,
  saveBountiesToStore,
  savePointsToStore,
  saveSessionsToStore,
  saveStreaksToStore,
} from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { formatSlotDisplay, getSessionSlotKeyFromRecord, loadGoogleCalendarState, isStudentAvailableNow, studentSchedule } from '@/lib/scheduling';
import { hasWindow, sessionConflict, weeklyWindows } from '@/world/availability';
import { formatZoned, validTimeZone } from '@/world/timezone';
import { nextSlotInstant } from '@/world/timezone';
import { loadAvailability } from '@/components';
import { getImportedBusySlotSet } from '@/lib/ics';
import type {
  CreateSessionInput,
  DemoAccount,
  SessionRecord,
} from '@/lib/types';

/**
 * Data-access layer (Option B: localStorage prototype).
 * All components call these functions instead of reading/writing localStorage directly,
 * so Supabase Auth/Postgres/RPCs can replace this implementation later.
 *
 * SECURITY NOTE: Participant privacy checks, quiz grading/answer hiding, and atomic
 * double-booking prevention are simulated here for demo UX only and MUST be enforced
 * on the server/database before real deployment.
 */

const SESSION_CHANGE_EVENT = 'xchange-data-changed';

function notifyChange() {
  window.dispatchEvent(new CustomEvent(SESSION_CHANGE_EVENT));
}

export function subscribeToDataChanges(listener: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith('xchange-')) listener();
  };
  window.addEventListener(SESSION_CHANGE_EVENT, listener);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(SESSION_CHANGE_EVENT, listener);
    window.removeEventListener('storage', handleStorage);
  };
}

export function getDemoAccount(): DemoAccount {
  return CURRENT_ACCOUNT;
}

export function listAllSessions(): SessionRecord[] {
  return loadSessionsFromStore();
}

export function listSessionsForAccount(account: DemoAccount): SessionRecord[] {
  const all = loadSessionsFromStore();
  // Prototype filter only — enforce via Postgres RLS (auth.uid() IN (learner_id, tutor_id)) in production.
  return all.filter(
    (session) => session.learnerId === account.id || session.tutorId === account.id
  );
}

export function getSessionById(id: number): SessionRecord | null {
  if (!Number.isFinite(id)) return null;
  const all = loadSessionsFromStore();
  return all.find((session) => session.id === id) || null;
}

function buildTimeRange(availability: string, durationMinutes: number): { date: string; time: string } {
  const parts = availability.split(',');
  const date = parts[0]?.trim() || 'Thu, Next slot';
  const startLabel = parts[1]?.trim() || '6:00 PM';
  const match = startLabel.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) {
    return { date, time: `${startLabel} (${durationMinutes} min)` };
  }
  const startHour = Number(match[1]);
  const startMin = Number(match[2]);
  const startMeridiem = match[3].toUpperCase();
  const totalStartMinutes =
    ((startHour % 12) + (startMeridiem === 'PM' ? 12 : 0)) * 60 + startMin;
  const totalEndMinutes = (totalStartMinutes + durationMinutes) % (24 * 60);
  const endHour24 = Math.floor(totalEndMinutes / 60);
  const endMin = totalEndMinutes % 60;
  const endMeridiem = endHour24 >= 12 ? 'PM' : 'AM';
  const endHour12 = endHour24 % 12 || 12;
  const formattedEnd = `${endHour12}:${String(endMin).padStart(2, '0')} ${endMeridiem}`;
  return { date, time: `${startLabel} – ${formattedEnd}` };
}

export function createSessionRequest(
  input: CreateSessionInput,
  learner: DemoAccount = CURRENT_ACCOUNT
): { ok: true; session: SessionRecord } | { ok: false; error: string } {
  const tutor = students.find((student) => student.id === input.tutorId);
  if (!tutor) {
    return { ok: false, error: 'Selected tutor could not be found.' };
  }
  const trimmedTopic = input.topic.trim();
  if (!trimmedTopic) {
    return { ok: false, error: 'Please enter the topic you want to focus on.' };
  }
  if (!input.learningGoal) {
    return { ok: false, error: 'Please select a learning goal for this session.' };
  }

  const all = loadSessionsFromStore();

  const start = input.isImmediate ? Date.now() : input.startsAt ? Date.parse(input.startsAt) : NaN;
  if (input.startsAt && (!Number.isFinite(start) || start <= Date.now()))
    return { ok: false, error: 'That session time has passed or is invalid. Choose another slot.' };
  if (input.timeZone && !validTimeZone(input.timeZone)) return { ok: false, error: 'Invalid session time zone.' };
  if (input.isImmediate && (!isStudentAvailableNow(tutor, all, input.durationMinutes).available ||
    !studentSchedule(tutor).durations.includes(input.durationMinutes)))
    return { ok: false, error: 'The tutor is not currently available for this duration.' };
  if (!input.isImmediate && Number.isFinite(start)) {
    if (!input.slotKey || !input.timeZone || !(input.viewerSlots || loadAvailability()).includes(input.slotKey) ||
      getImportedBusySlotSet().has(input.slotKey) || nextSlotInstant(input.slotKey, input.timeZone) !== start)
      return { ok: false, error: 'Your selected time is no longer available.' };
    const schedule = studentSchedule(tutor);
    if (!schedule.durations.includes(input.durationMinutes) ||
      !hasWindow(weeklyWindows(schedule.slots, schedule.zone, start), start, input.durationMinutes))
      return { ok: false, error: 'The tutor is unavailable at that time.' };
  }
  if (Number.isFinite(start) && sessionConflict(all, [tutor.id, learner.id], start, input.durationMinutes, input.slotKey))
    return { ok: false, error: 'This time overlaps an existing session. Choose another slot.' };
  // Prevent double-booking on the same slot or duplicate immediate requests
  if (input.isImmediate) {
    const activeImmediate = all.find(
      (s) =>
        (s.status === 'Confirmed' || s.status === 'Pending') &&
        s.isImmediate &&
        !s.startsAt &&
        (s.tutorId === tutor.id || s.learnerId === learner.id)
    );
    if (activeImmediate) {
      return {
        ok: false,
        error: `An immediate session with ${activeImmediate.tutor} is already active.`,
      };
    }
  } else if (input.slotKey && !Number.isFinite(start)) {
    const conflict = all.find((s) => {
      if (s.status === 'Cancelled' || s.status === 'Completed') return false;
      const existingSlot = getSessionSlotKeyFromRecord(s);
      return existingSlot === input.slotKey && (s.tutorId === tutor.id || s.learnerId === learner.id || s.tutorId === learner.id);
    });
    if (conflict) {
      return {
        ok: false,
        error: `That time slot conflicts with an existing ${conflict.status.toLowerCase()} session (${conflict.skill}). Please pick another overlapping slot.`,
      };
    }
  }

  const nextId = all.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  const estimatedPoints = Math.round((tutor.points * input.durationMinutes) / 60);
  const { date, time } = input.isImmediate
    ? { date: 'Today, Now', time: `Starts immediately (${input.durationMinutes} min)` }
      : Number.isFinite(start) && input.timeZone
        ? { date: new Intl.DateTimeFormat('en', { timeZone: input.timeZone, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(start),
          time: formatZoned(start, input.timeZone) }
      : input.slotKey
      ? formatSlotDisplay(input.slotKey, input.durationMinutes)
      : buildTimeRange(tutor.availability, input.durationMinutes);
  const mode = input.mode || 'Campus';
  const gcalState = loadGoogleCalendarState();
  const meetStatus =
    mode === 'Online' && input.meetRequested
      ? gcalState.status === 'connected'
        ? 'ready'
        : 'not_connected'
      : 'not_requested';

  const newSession: SessionRecord = {
    id: nextId,
    learnerId: learner.id,
    learnerName: learner.name,
    learnerInitials: learner.initials,
    tutorId: tutor.id,
    tutor: tutor.name,
    initials: tutor.initials,
    skill: input.skill,
    date,
    time,
    durationMinutes: input.durationMinutes,
    mode,
    points: estimatedPoints,
    status: 'Pending',
    location:
      mode === 'Online'
        ? 'Xchange Session Room (unlocks on confirmation)'
        : 'Campus space unlocks after confirmation',
    learningGoal: input.learningGoal,
    topic: trimmedTopic,
    goalDescription: input.goalDescription?.trim() || undefined,
    bookingNote: input.bookingNote?.trim() || undefined,
    slotKey: input.slotKey,
    startsAt: Number.isFinite(start) ? new Date(start).toISOString() : undefined,
    timeZone: input.timeZone,
    tutorTimeZone: input.tutorTimeZone,
    isImmediate: input.isImmediate,
    meetRequested: input.meetRequested,
    meetStatus,
    meetError:
      meetStatus === 'not_connected'
        ? 'Google Calendar is not connected. Sessions use the built-in Xchange Room unless Google OAuth is configured.'
        : undefined,
    createdAt: new Date().toISOString(),
  };

  const saved = saveSessionsToStore([newSession, ...all]);
  if (!saved) {
    return { ok: false, error: 'Could not save your request in this browser. Please check storage permissions.' };
  }
  notifyChange();
  return { ok: true, session: newSession };
}

export function respondToSessionRequest(
  sessionId: number,
  action: 'accept' | 'decline',
  actor: DemoAccount
): { ok: true; session: SessionRecord } | { ok: false; error: string } {
  const all = loadSessionsFromStore();
  const index = all.findIndex((session) => session.id === sessionId);
  if (index === -1) {
    return { ok: false, error: 'Session request not found.' };
  }
  const target = all[index];
  // Prototype guard only — MUST be enforced server-side in a database transaction / RPC later.
  if (target.tutorId !== actor.id) {
    return { ok: false, error: 'Only the tutor assigned to this request can accept or decline it.' };
  }
  if (target.status !== 'Pending') {
    return { ok: false, error: 'This request has already been responded to.' };
  }

  const gcalState = loadGoogleCalendarState();
  const isOnline = target.mode === 'Online';
  const meetFailed = isOnline && target.meetRequested && gcalState.status !== 'connected';

  const updated: SessionRecord = {
    ...target,
    status: action === 'accept' ? 'Confirmed' : 'Cancelled',
    location:
      action === 'accept' && target.location.toLowerCase().includes('unlocks')
        ? isOnline
          ? 'Xchange Session Room'
          : 'Student Commons · Table 4'
        : target.location,
    meetStatus:
      action === 'accept' && isOnline && target.meetRequested
        ? meetFailed
          ? 'failed'
          : 'ready'
        : target.meetStatus,
    meetError:
      action === 'accept' && meetFailed
        ? 'Google Meet link could not be generated because Google Calendar OAuth is not connected. Use the built-in Xchange Session Room instead.'
        : target.meetError,
  };

  const next = [...all];
  next[index] = updated;
  const saved = saveSessionsToStore(next);
  if (!saved) {
    return { ok: false, error: 'Could not update session status. Please try again.' };
  }
  notifyChange();
  return { ok: true, session: updated };
}

export function resetDemoSessions(): SessionRecord[] {
  const seeded = resetAllDemoSessions();
  notifyChange();
  return seeded;
}

export function completeSessionRecord(
  sessionId: number
): { ok: true; session: SessionRecord } | { ok: false; error: string } {
  const all = loadSessionsFromStore();
  const index = all.findIndex((session) => session.id === sessionId);
  if (index === -1) {
    return { ok: false, error: 'Session not found.' };
  }
  const updated: SessionRecord = {
    ...all[index],
    status: 'Completed',
  };
  const next = [...all];
  next[index] = updated;
  if (!saveSessionsToStore(next)) {
    return { ok: false, error: 'Could not update session status.' };
  }
  notifyChange();
  return { ok: true, session: updated };
}

/* ---------------- Points (synced via localStorage key: xchange-points) ---------------- */

export function getPointsBalance(): number {
  return loadPointsFromStore();
}

export function adjustPointsBalance(delta: number): number {
  const current = loadPointsFromStore();
  const next = Math.max(0, Math.round(current + delta));
  savePointsToStore(next);
  notifyChange();
  return next;
}

/* ---------------- Study Buddy Contracts & Swap Streaks (xchange-streaks) ---------------- */

export function listStudyBuddyContracts(): StudyBuddyContract[] {
  return loadStreaksFromStore();
}

export function getContractForPartner(partnerId: string | number): StudyBuddyContract | null {
  const target = String(partnerId);
  return loadStreaksFromStore().find((contract) => contract.partnerId === target) || null;
}

export function logStudyBuddySession(
  contractId: string,
  baseSessionPoints = 50
):
  | {
      ok: true;
      contract: StudyBuddyContract;
      unlockedNow: boolean;
      bonusAwarded: number;
      newBalance: number;
    }
  | { ok: false; error: string } {
  const contracts = loadStreaksFromStore();
  const index = contracts.findIndex((item) => item.id === contractId);
  if (index === -1) {
    return { ok: false, error: 'Study buddy contract not found.' };
  }
  const current = contracts[index];
  const nextCompleted = current.completedSessions + 1;
  const nowActive = nextCompleted >= current.targetSessions;
  const unlockedNow = !current.streakActive && nowActive;
  const updated: StudyBuddyContract = {
    ...current,
    completedSessions: nextCompleted,
    streakActive: nowActive,
    lastSessionDate: 'Just now',
  };
  const nextList = [...contracts];
  nextList[index] = updated;
  if (!saveStreaksToStore(nextList)) {
    return { ok: false, error: 'Could not save streak update.' };
  }

  // Prototype bonus calculation — enforce atomically in a server RPC later.
  const bonusAwarded = nowActive
    ? Math.round(baseSessionPoints * (updated.bonusMultiplier - 1))
    : 0;
  let newBalance = loadPointsFromStore();
  if (bonusAwarded > 0) {
    newBalance = Math.max(0, newBalance + bonusAwarded);
    savePointsToStore(newBalance);
  }
  notifyChange();
  return { ok: true, contract: updated, unlockedNow, bonusAwarded, newBalance };
}

export function startStudyBuddyContract(
  student: Student
):
  | { ok: true; contract: StudyBuddyContract; alreadyExists: boolean }
  | { ok: false; error: string } {
  const contracts = loadStreaksFromStore();
  const existing = contracts.find((item) => item.partnerId === String(student.id));
  if (existing) {
    return { ok: true, contract: existing, alreadyExists: true };
  }
  const created: StudyBuddyContract = {
    id: `buddy-${student.id}-${Date.now()}`,
    partnerId: String(student.id),
    partnerName: student.name,
    partnerAvatar: student.initials,
    skills: [...student.skills],
    completedSessions: 0,
    targetSessions: 3,
    streakActive: false,
    bonusMultiplier: 1.1,
    lastSessionDate: 'Started today',
  };
  if (!saveStreaksToStore([created, ...contracts])) {
    return { ok: false, error: 'Could not create study buddy contract.' };
  }
  notifyChange();
  return { ok: true, contract: created, alreadyExists: false };
}

/* ---------------- Exam-Week Bounty Board (xchange-bounties) ---------------- */

export function listBounties(): BountyItem[] {
  return loadBountiesFromStore();
}

export type CreateBountyInput = {
  title: string;
  courseCode?: string;
  topic: string;
  description: string;
  urgency: BountyItem['urgency'];
  deadline: string;
  rewardPoints: number;
};

export function createBounty(
  input: CreateBountyInput,
  authorName: string
):
  | { ok: true; bounty: BountyItem; newBalance: number }
  | { ok: false; error: string } {
  const title = input.title.trim();
  const topic = input.topic.trim();
  const description = input.description.trim();
  const rewardPoints = Math.round(input.rewardPoints);

  if (!title) return { ok: false, error: 'Please add a clear bounty title.' };
  if (!topic) return { ok: false, error: 'Please specify a topic.' };
  if (rewardPoints < 15 || rewardPoints > 150) {
    return { ok: false, error: 'Bounty reward must be between 15 and 150 points.' };
  }

  const currentBalance = loadPointsFromStore();
  if (rewardPoints > currentBalance) {
    return {
      ok: false,
      error: `Insufficient points (${currentBalance} pts available, ${rewardPoints} pts required).`,
    };
  }

  const bounties = loadBountiesFromStore();
  const created: BountyItem = {
    id: `bounty-${Date.now()}`,
    title,
    courseCode: input.courseCode?.trim() || undefined,
    topic,
    description: description || 'Looking for a quick, clear walkthrough before the deadline.',
    postedBy: authorName,
    rewardPoints,
    urgency: input.urgency,
    deadline: input.deadline.trim() || 'Tonight',
    status: 'open',
  };

  if (!saveBountiesToStore([created, ...bounties])) {
    return { ok: false, error: 'Could not save bounty in this browser.' };
  }
  // Prototype deduction — MUST run inside a single DB transaction in production.
  const newBalance = Math.max(0, currentBalance - rewardPoints);
  savePointsToStore(newBalance);
  notifyChange();
  return { ok: true, bounty: created, newBalance };
}

export function claimBounty(
  bountyId: string,
  claimantName: string
): { ok: true; bounty: BountyItem } | { ok: false; error: string } {
  const bounties = loadBountiesFromStore();
  const index = bounties.findIndex((item) => item.id === bountyId);
  if (index === -1) return { ok: false, error: 'Bounty not found.' };
  const target = bounties[index];
  if (target.status !== 'open') {
    return { ok: false, error: 'This bounty has already been claimed or solved.' };
  }
  const updated: BountyItem = {
    ...target,
    status: 'claimed',
    claimedBy: claimantName,
  };
  const next = [...bounties];
  next[index] = updated;
  if (!saveBountiesToStore(next)) {
    return { ok: false, error: 'Could not update bounty status.' };
  }
  notifyChange();
  return { ok: true, bounty: updated };
}

export function solveBounty(
  bountyId: string
): { ok: true; bounty: BountyItem; newBalance: number } | { ok: false; error: string } {
  const bounties = loadBountiesFromStore();
  const index = bounties.findIndex((item) => item.id === bountyId);
  if (index === -1) return { ok: false, error: 'Bounty not found.' };
  const target = bounties[index];
  if (target.status !== 'claimed') {
    return { ok: false, error: 'Claim this bounty first before marking it solved.' };
  }
  const updated: BountyItem = {
    ...target,
    status: 'solved',
  };
  const next = [...bounties];
  next[index] = updated;
  if (!saveBountiesToStore(next)) {
    return { ok: false, error: 'Could not save bounty completion.' };
  }
  // Prototype payout — MUST run inside a server RPC later.
  const newBalance = loadPointsFromStore() + updated.rewardPoints;
  savePointsToStore(newBalance);
  notifyChange();
  return { ok: true, bounty: updated, newBalance };
}
