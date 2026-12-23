import {
  initialRecaps,
  type MeetingChatMessage,
  type RecapActionItem,
  type SessionRecap,
} from '@/data/mock';
import type { SessionRecord } from '@/lib/types';

export const RECAPS_STORAGE_KEY = 'xchange-recaps';
const RECAPS_CHANGE_EVENT = 'xchange-recaps-changed';

function notifyRecapsChanged() {
  window.dispatchEvent(new CustomEvent(RECAPS_CHANGE_EVENT));
}

export function subscribeToRecaps(listener: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (!event.key || event.key === RECAPS_STORAGE_KEY) listener();
  };
  window.addEventListener(RECAPS_CHANGE_EVENT, listener);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(RECAPS_CHANGE_EVENT, listener);
    window.removeEventListener('storage', handleStorage);
  };
}

function normalizeActionItems(raw: unknown): RecapActionItem[] {
  if (!Array.isArray(raw)) return [];
  const items: RecapActionItem[] = [];
  raw.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') return;
    const item = entry as Record<string, unknown>;
    const text = typeof item.text === 'string' ? item.text.trim() : '';
    if (!text) return;
    items.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `act-${index + 1}`,
      text,
      done: Boolean(item.done),
    });
  });
  return items;
}

function normalizeStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function normalizeRecap(raw: unknown): SessionRecap | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : null;
  const sessionId =
    typeof item.sessionId === 'number' && Number.isFinite(item.sessionId)
      ? item.sessionId
      : null;
  const skill = typeof item.skill === 'string' && item.skill.trim() ? item.skill.trim() : null;
  const tutor = typeof item.tutor === 'string' && item.tutor.trim() ? item.tutor.trim() : null;
  if (!id || sessionId === null || !skill || !tutor) return null;

  const tutorInitials =
    typeof item.tutorInitials === 'string' && item.tutorInitials.trim()
      ? item.tutorInitials.trim()
      : tutor
          .split(' ')
          .map((part) => part[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();

  return {
    id,
    sessionId,
    date: typeof item.date === 'string' && item.date.trim() ? item.date.trim() : 'Session date',
    duration: typeof item.duration === 'string' && item.duration.trim() ? item.duration.trim() : '0 min',
    tutor,
    tutorInitials,
    skill,
    summary: typeof item.summary === 'string' ? item.summary : '',
    keyConcepts: normalizeStringList(item.keyConcepts),
    studyNotes: typeof item.studyNotes === 'string' ? item.studyNotes : '',
    openQuestions: normalizeStringList(item.openQuestions),
    actionItems: normalizeActionItems(item.actionItems),
    isDemo: true,
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt.trim()
        ? item.createdAt
        : new Date().toISOString(),
    updatedAt:
      typeof item.updatedAt === 'string' && item.updatedAt.trim()
        ? item.updatedAt
        : new Date().toISOString(),
  };
}

function dedupeBySession(recaps: SessionRecap[]): SessionRecap[] {
  const bySession = new Map<number, SessionRecap>();
  for (const recap of recaps) {
    const existing = bySession.get(recap.sessionId);
    if (!existing || recap.updatedAt >= existing.updatedAt) {
      bySession.set(recap.sessionId, recap);
    }
  }
  return Array.from(bySession.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export function loadRecaps(): SessionRecap[] {
  try {
    const raw = window.localStorage.getItem(RECAPS_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(RECAPS_STORAGE_KEY, JSON.stringify(initialRecaps));
      return initialRecaps;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      window.localStorage.setItem(RECAPS_STORAGE_KEY, JSON.stringify(initialRecaps));
      return initialRecaps;
    }
    const normalized = parsed
      .map((entry) => normalizeRecap(entry))
      .filter((entry): entry is SessionRecap => entry !== null);
    if (normalized.length === 0 && parsed.length > 0) {
      window.localStorage.setItem(RECAPS_STORAGE_KEY, JSON.stringify(initialRecaps));
      return initialRecaps;
    }
    return dedupeBySession(normalized);
  } catch {
    return initialRecaps;
  }
}

function writeRecaps(recaps: SessionRecap[]): boolean {
  try {
    window.localStorage.setItem(RECAPS_STORAGE_KEY, JSON.stringify(dedupeBySession(recaps)));
    notifyRecapsChanged();
    return true;
  } catch {
    return false;
  }
}

export function saveRecap(recap: SessionRecap): SessionRecap {
  const current = loadRecaps();
  const next = [recap, ...current.filter((item) => item.sessionId !== recap.sessionId)];
  writeRecaps(next);
  return recap;
}

export function getRecapById(id: string): SessionRecap | null {
  return loadRecaps().find((recap) => recap.id === id) || null;
}

export function getRecapBySessionId(sessionId: number): SessionRecap | null {
  return loadRecaps().find((recap) => recap.sessionId === sessionId) || null;
}

export function updateRecap(
  id: string,
  patch: Partial<Pick<SessionRecap, 'studyNotes' | 'summary' | 'actionItems' | 'openQuestions'>>
): SessionRecap | null {
  const current = loadRecaps();
  const index = current.findIndex((recap) => recap.id === id);
  if (index === -1) return null;
  const updated: SessionRecap = {
    ...current[index],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  const next = [...current];
  next[index] = updated;
  writeRecaps(next);
  return updated;
}

export function formatDurationLabel(durationSeconds: number): string {
  const safe = Math.max(0, Math.round(durationSeconds));
  if (safe < 60) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  }
  return secs > 0 ? `${mins}m ${secs}s` : `${mins} min`;
}

function splitCleanLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•]\s*(\[\s*[xX]?\s*\]\s*)?/, '').trim())
    .filter(Boolean);
}

function isActionLine(rawLine: string): boolean {
  const trimmed = rawLine.trim();
  return (
    /^[-*•]?\s*\[\s*[xX]?\s*\]\s+/.test(trimmed) ||
    /^(todo|action|next|follow[- ]?up|practice|review|try|homework|read)\s*:/i.test(trimmed)
  );
}

function cleanActionText(rawLine: string): string {
  return rawLine
    .trim()
    .replace(/^[-*•]?\s*\[\s*[xX]?\s*\]\s*/, '')
    .replace(/^(todo|action|next|follow[- ]?up|practice|review|try|homework|read)\s*:\s*/i, '')
    .trim();
}

/**
 * Generates a structured session recap strictly from the provided session agenda,
 * meeting chat messages, and shared notepad text — never inventing content when empty.
 *
 * Designed as an async service so a real transcription / AI summarization API can
 * drop in behind this exact signature later.
 */
export async function generateRecap(
  session: SessionRecord,
  chat: MeetingChatMessage[],
  notes: string,
  elapsedSeconds?: number
): Promise<SessionRecap> {
  // Simulated async processing delay for future AI/transcription integration
  await new Promise((resolve) => window.setTimeout(resolve, 1150));

  const trimmedNotes = notes.trim();
  const rawNoteLines = trimmedNotes ? trimmedNotes.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) : [];
  const validChat = chat.filter((message) => message.text.trim().length > 0);
  const hasAgendaTopic = Boolean(session.topic?.trim());
  const hasAgendaDescription = Boolean(session.goalDescription?.trim());
  const hasBookingNote = Boolean(session.bookingNote?.trim());

  const hasAnyContent =
    trimmedNotes.length > 0 ||
    validChat.length > 0 ||
    hasAgendaTopic ||
    hasAgendaDescription ||
    hasBookingNote;

  // Build summary strictly from real inputs
  const summaryParts: string[] = [];
  if (hasAgendaTopic) {
    summaryParts.push(`Session focused on "${session.topic.trim()}" (${session.learningGoal}).`);
  }
  if (hasAgendaDescription) {
    summaryParts.push(session.goalDescription!.trim());
  }
  if (rawNoteLines.length > 0) {
    const firstNoteSnippet = splitCleanLines(trimmedNotes).slice(0, 2).join(' · ');
    if (firstNoteSnippet) {
      summaryParts.push(`Captured notes highlight: ${firstNoteSnippet}.`);
    }
  }
  if (validChat.length > 0) {
    summaryParts.push(
      `${validChat.length} chat ${validChat.length === 1 ? 'message was' : 'messages were'} exchanged during the meeting.`
    );
  }
  if (hasBookingNote && summaryParts.length < 3) {
    summaryParts.push(`Pre-session note: ${session.bookingNote!.trim()}`);
  }

  const summary = hasAnyContent
    ? summaryParts.join(' ')
    : 'No agenda, chat messages, or notepad content were recorded during this session.';

  // Extract questions left open strictly from lines/messages containing '?'
  const openQuestionsSet = new Set<string>();
  for (const line of rawNoteLines) {
    const clean = line.replace(/^[-*•]\s*/, '').trim();
    if (clean.includes('?')) openQuestionsSet.add(clean);
  }
  for (const message of validChat) {
    const clean = message.text.trim();
    if (clean.includes('?')) openQuestionsSet.add(`${message.sender}: ${clean}`);
  }
  if (hasAgendaDescription && session.goalDescription!.includes('?')) {
    openQuestionsSet.add(session.goalDescription!.trim());
  }
  const openQuestions = Array.from(openQuestionsSet);

  // Extract action items strictly from explicit checklist/action prefixes
  const actionItems: RecapActionItem[] = [];
  const seenActions = new Set<string>();
  const maybeAddAction = (rawLine: string) => {
    if (!isActionLine(rawLine)) return;
    const text = cleanActionText(rawLine);
    if (!text || seenActions.has(text.toLowerCase())) return;
    seenActions.add(text.toLowerCase());
    actionItems.push({
      id: `act-${session.id}-${actionItems.length + 1}`,
      text,
      done: /^[-*•]?\s*\[\s*[xX]\s*\]/.test(rawLine.trim()),
    });
  };
  rawNoteLines.forEach(maybeAddAction);
  validChat.forEach((message) => maybeAddAction(message.text));

  // Extract key concepts strictly from notepad lines (non-question, non-action), agenda, and chat
  const keyConceptsSet = new Set<string>();
  if (hasAgendaTopic) {
    keyConceptsSet.add(session.topic.trim());
  }
  for (const line of rawNoteLines) {
    if (line.includes('?') || isActionLine(line)) continue;
    const clean = line.replace(/^#{1,4}\s*/, '').replace(/^[-*•]\s*/, '').trim();
    if (clean) keyConceptsSet.add(clean);
  }
  if (keyConceptsSet.size < 3) {
    for (const message of validChat) {
      if (message.text.includes('?') || isActionLine(message.text)) continue;
      const clean = message.text.trim();
      if (clean) keyConceptsSet.add(clean);
      if (keyConceptsSet.size >= 5) break;
    }
  }
  const keyConcepts = Array.from(keyConceptsSet).slice(0, 8);

  // Compose editable study notes strictly from provided agenda, notes, and chat
  const noteSections: string[] = [];
  if (hasAgendaTopic || hasAgendaDescription || hasBookingNote) {
    const agendaLines: string[] = ['## Session Agenda'];
    if (hasAgendaTopic) agendaLines.push(`- **Topic:** ${session.topic.trim()} (${session.learningGoal})`);
    if (hasAgendaDescription) agendaLines.push(`- **Goal details:** ${session.goalDescription!.trim()}`);
    if (hasBookingNote) agendaLines.push(`- **Pre-session note:** ${session.bookingNote!.trim()}`);
    noteSections.push(agendaLines.join('\n'));
  }
  if (trimmedNotes) {
    noteSections.push(`## Topics & Key Points\n${trimmedNotes}`);
  }
  if (validChat.length > 0) {
    const chatLines = validChat.map((message) => `- **${message.sender}** (${message.time}): ${message.text.trim()}`);
    noteSections.push(`## Meeting Chat Highlights\n${chatLines.join('\n')}`);
  }
  const studyNotes = noteSections.join('\n\n');

  const duration =
    typeof elapsedSeconds === 'number' && elapsedSeconds > 0
      ? formatDurationLabel(elapsedSeconds)
      : `${session.durationMinutes} min`;

  const now = new Date().toISOString();
  return {
    id: `recap-session-${session.id}`,
    sessionId: session.id,
    date: session.date,
    duration,
    tutor: session.tutor,
    tutorInitials: session.initials,
    skill: session.skill,
    summary,
    keyConcepts,
    studyNotes,
    openQuestions,
    actionItems,
    isDemo: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function formatRecapMarkdown(recap: SessionRecap): string {
  const lines: string[] = [
    `# ${recap.skill} — Session Recap`,
    '',
    `> **Demo summary** (generated from session agenda, chat, and notes; no real AI connected)`,
    '',
    `- **Date:** ${recap.date}`,
    `- **Duration:** ${recap.duration}`,
    `- **Tutor:** ${recap.tutor}`,
    `- **Skill:** ${recap.skill}`,
    '',
    '## Summary',
    recap.summary || '_No summary content was recorded._',
    '',
    '## Key Concepts',
    recap.keyConcepts.length > 0
      ? recap.keyConcepts.map((item) => `- ${item}`).join('\n')
      : '_No key concepts recorded._',
    '',
    '## Study Notes',
    recap.studyNotes.trim() || '_No study notes recorded._',
    '',
    '## Questions Left Open',
    recap.openQuestions.length > 0
      ? recap.openQuestions.map((item) => `- ${item}`).join('\n')
      : '_No open questions recorded._',
    '',
    '## Action Items',
    recap.actionItems.length > 0
      ? recap.actionItems.map((item) => `- [${item.done ? 'x' : ' '}] ${item.text}`).join('\n')
      : '_No action items recorded._',
    '',
  ];
  return lines.join('\n');
}
