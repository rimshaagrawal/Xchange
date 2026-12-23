export type AccountStatus = 'Active' | 'Cooldown' | 'Suspended';

export type StrikeRecord = {
  id: string;
  reason: 'No-show' | 'Late cancellation' | 'Conduct' | 'Points abuse';
  note: string;
  issuedAt: string;
  expiresAt: string;
  status: 'Active' | 'Expired' | 'Cleared';
  sessionId?: string;
};

export type ReliabilityEvent = {
  id: string;
  date: string;
  type: 'completed' | 'late_cancel' | 'no_show' | 'strike_issued' | 'strike_cleared' | 'reinstated' | 'suspended';
  title: string;
  detail: string;
};

export type AdminUser = {
  id: number;
  name: string;
  initials: string;
  email: string;
  branch: string;
  year: string;
  college: string;
  accent: 'cream' | 'pink' | 'cola';
  verified: boolean;
  joinedAt: string;
  status: AccountStatus;
  suspensionReason?: string;
  suspensionUntil?: string;
  rating: number;
  sessionsCompleted: number;
  onTimeRate: number;
  noShows: number;
  lateCancels: number;
  pointsBalance: number;
  strikes: StrikeRecord[];
  reliabilityHistory: ReliabilityEvent[];
};

export type DisputeStatus = 'Open' | 'Reviewing' | 'Resolved' | 'Dismissed';

export type AdminDispute = {
  id: string;
  category: 'Session no-show' | 'Conduct & safety' | 'Points dispute' | 'Profile concern';
  title: string;
  reportedUserId: number;
  reportedUserName: string;
  reportedUserInitials: string;
  reporterName: string;
  sessionTitle?: string;
  sessionDate?: string;
  pointsInEscrow: number;
  createdAt: string;
  status: DisputeStatus;
  reporterStatement: string;
  respondentStatement?: string;
  evidenceSummary: string;
  resolutionNote?: string;
  resolutionOutcome?: string;
};

export type ModerationActionType =
  | 'Strike issued'
  | 'Strike cleared'
  | 'Dispute resolved'
  | 'Account suspended'
  | 'Account reinstated'
  | 'Transaction flagged';

export type ModerationLogEntry = {
  id: string;
  timestamp: string;
  actor: string;
  actionType: ModerationActionType;
  targetUser: string;
  summary: string;
  rationale: string;
};

export type SuspiciousTxStatus = 'Flagged' | 'Investigating' | 'Frozen' | 'Cleared';

export type SuspiciousTransaction = {
  id: string;
  risk: 'High' | 'Medium' | 'Low';
  pattern: 'Circular point trading' | 'Rapid back-to-back sessions' | 'Shared device / IP pair' | 'Abnormal hourly rate';
  fromUser: string;
  fromInitials: string;
  toUser: string;
  toInitials: string;
  points: number;
  occurrences: number;
  detectedAt: string;
  status: SuspiciousTxStatus;
  signalDetail: string;
  adminNote?: string;
};

export const initialAdminUsers: AdminUser[] = [
  {
    id: 1,
    name: 'Aarav Mehta',
    initials: 'AM',
    email: 'aarav.m@northbridge.edu',
    branch: 'Computer Science',
    year: '3rd year',
    college: 'Northbridge University',
    accent: 'cream',
    verified: true,
    joinedAt: 'Aug 2025',
    status: 'Active',
    rating: 4.9,
    sessionsCompleted: 38,
    onTimeRate: 98,
    noShows: 0,
    lateCancels: 1,
    pointsBalance: 240,
    strikes: [],
    reliabilityHistory: [
      { id: 'rh-101', date: '17 Sep 2026', type: 'completed', title: 'Completed React & TS swap', detail: 'Checked in on time with Jordan Davis (+45 pts).' },
      { id: 'rh-102', date: '11 Sep 2026', type: 'completed', title: 'Completed Data structures session', detail: 'Rated 5.0 by learner.' },
      { id: 'rh-103', date: '29 Aug 2026', type: 'late_cancel', title: 'Late cancellation (3h before)', detail: 'Rescheduled within 24h; no strike issued.' },
    ],
  },
  {
    id: 2,
    name: 'Maya Shah',
    initials: 'MS',
    email: 'maya.s@northbridge.edu',
    branch: 'Visual Communication',
    year: '2nd year',
    college: 'Northbridge University',
    accent: 'pink',
    verified: true,
    joinedAt: 'Sep 2025',
    status: 'Active',
    rating: 4.8,
    sessionsCompleted: 26,
    onTimeRate: 96,
    noShows: 0,
    lateCancels: 1,
    pointsBalance: 180,
    strikes: [
      {
        id: 'st-201',
        reason: 'Late cancellation',
        note: 'Cancelled Figma critique 45 mins prior to start.',
        issuedAt: '02 Sep 2026',
        expiresAt: '02 Dec 2026',
        status: 'Active',
        sessionId: 'SES-412',
      },
    ],
    reliabilityHistory: [
      { id: 'rh-201', date: '16 Sep 2026', type: 'completed', title: 'Completed Motion design session', detail: 'Both sides checked in on time.' },
      { id: 'rh-202', date: '02 Sep 2026', type: 'strike_issued', title: 'Strike #1 issued · Late cancellation', detail: 'Cancelled 45 mins before SES-412.' },
    ],
  },
  {
    id: 3,
    name: 'Ishaan Rao',
    initials: 'IR',
    email: 'ishaan.r@northbridge.edu',
    branch: 'Data Science',
    year: '4th year',
    college: 'Northbridge University',
    accent: 'cola',
    verified: true,
    joinedAt: 'Jan 2025',
    status: 'Active',
    rating: 4.9,
    sessionsCompleted: 52,
    onTimeRate: 100,
    noShows: 0,
    lateCancels: 0,
    pointsBalance: 420,
    strikes: [],
    reliabilityHistory: [
      { id: 'rh-301', date: '15 Sep 2026', type: 'completed', title: 'Completed Python for ML session', detail: 'Rated 5.0 · 100% attendance streak.' },
    ],
  },
  {
    id: 4,
    name: 'Rohan Das',
    initials: 'RD',
    email: 'rohan.d@northbridge.edu',
    branch: 'Mechanical Eng.',
    year: '3rd year',
    college: 'Northbridge University',
    accent: 'pink',
    verified: true,
    joinedAt: 'Oct 2025',
    status: 'Cooldown',
    suspensionReason: 'Reached 2 active strikes following repeated no-shows.',
    suspensionUntil: '24 Sep 2026',
    rating: 4.1,
    sessionsCompleted: 14,
    onTimeRate: 79,
    noShows: 2,
    lateCancels: 2,
    pointsBalance: 95,
    strikes: [
      {
        id: 'st-401',
        reason: 'No-show',
        note: 'Did not check in for CAD basics session.',
        issuedAt: '14 Sep 2026',
        expiresAt: '14 Dec 2026',
        status: 'Active',
        sessionId: 'SES-489',
      },
      {
        id: 'st-402',
        reason: 'No-show',
        note: 'Missed Python debugging slot without notice.',
        issuedAt: '05 Sep 2026',
        expiresAt: '05 Dec 2026',
        status: 'Active',
        sessionId: 'SES-440',
      },
    ],
    reliabilityHistory: [
      { id: 'rh-401', date: '14 Sep 2026', type: 'strike_issued', title: 'Strike #2 issued · No-show', detail: 'Missed SES-489; 7-day booking cooldown applied.' },
      { id: 'rh-402', date: '05 Sep 2026', type: 'no_show', title: 'No-show reported (SES-440)', detail: 'Points refunded to learner.' },
      { id: 'rh-403', date: '22 Aug 2026', type: 'completed', title: 'Completed Linear algebra prep', detail: 'Checked in 4 mins late.' },
    ],
  },
  {
    id: 5,
    name: 'Kabir Verma',
    initials: 'KV',
    email: 'kabir.v@northbridge.edu',
    branch: 'Economics',
    year: '2nd year',
    college: 'Northbridge University',
    accent: 'cola',
    verified: true,
    joinedAt: 'Nov 2025',
    status: 'Suspended',
    suspensionReason: '3 active strikes & suspected circular point farming.',
    suspensionUntil: '18 Oct 2026',
    rating: 3.6,
    sessionsCompleted: 9,
    onTimeRate: 64,
    noShows: 3,
    lateCancels: 1,
    pointsBalance: 310,
    strikes: [
      {
        id: 'st-501',
        reason: 'Points abuse',
        note: 'Repeated 15-min back-to-back sessions with same peer.',
        issuedAt: '12 Sep 2026',
        expiresAt: '12 Dec 2026',
        status: 'Active',
      },
      {
        id: 'st-502',
        reason: 'No-show',
        note: 'Missed scheduled Excel modelling session.',
        issuedAt: '01 Sep 2026',
        expiresAt: '01 Dec 2026',
        status: 'Active',
      },
      {
        id: 'st-503',
        reason: 'No-show',
        note: 'Unexcused absence for microeconomics review.',
        issuedAt: '19 Aug 2026',
        expiresAt: '19 Nov 2026',
        status: 'Active',
      },
    ],
    reliabilityHistory: [
      { id: 'rh-501', date: '12 Sep 2026', type: 'suspended', title: 'Account suspended (30 days)', detail: 'Triggered by 3rd active strike + collusion flag.' },
      { id: 'rh-502', date: '01 Sep 2026', type: 'strike_issued', title: 'Strike #2 issued · No-show', detail: 'Missed Excel modelling session.' },
    ],
  },
];

export const initialAdminDisputes: AdminDispute[] = [
  {
    id: 'DSP-104',
    category: 'Session no-show',
    title: 'Session no-show dispute · Figma critique',
    reportedUserId: 2,
    reportedUserName: 'Maya Shah',
    reportedUserInitials: 'MS',
    reporterName: 'Nisha Patel',
    sessionTitle: 'Figma product design',
    sessionDate: '17 Sep 2026 · 4:30 PM',
    pointsInEscrow: 30,
    createdAt: '2h ago',
    status: 'Open',
    reporterStatement: 'I waited in Design Studio 2 for 20 minutes and sent two messages, but Maya never checked in.',
    respondentStatement: 'My lab ran late and I messaged at 4:20 PM asking to move to 5:00 PM.',
    evidenceSummary: 'Check-in log: Nisha checked in at 4:29 PM. Chat timestamp shows message from Maya at 4:38 PM.',
  },
  {
    id: 'DSP-103',
    category: 'Conduct & safety',
    title: 'Unkind interaction during peer review',
    reportedUserId: 4,
    reportedUserName: 'Rohan Das',
    reportedUserInitials: 'RD',
    reporterName: 'Anonymous',
    sessionTitle: 'CAD portfolio review',
    sessionDate: '16 Sep 2026 · 6:00 PM',
    pointsInEscrow: 25,
    createdAt: '5h ago',
    status: 'Reviewing',
    reporterStatement: 'Peer made dismissive remarks instead of constructive feedback and ended the call early.',
    evidenceSummary: 'Session ended after 11 minutes (scheduled 30 mins). Reporter submitted chat transcript.',
  },
  {
    id: 'DSP-102',
    category: 'Profile concern',
    title: 'Unverified portfolio link on profile',
    reportedUserId: 5,
    reportedUserName: 'Kabir Verma',
    reportedUserInitials: 'KV',
    reporterName: 'Zoya Khan',
    pointsInEscrow: 0,
    createdAt: 'Yesterday',
    status: 'Open',
    reporterStatement: 'The external portfolio link on this profile points to a commercial tutoring ad rather than student work.',
    evidenceSummary: 'Flagged URL attached in profile Proof of Practice section.',
  },
];

export const initialModerationLog: ModerationLogEntry[] = [
  {
    id: 'MOD-904',
    timestamp: '17 Sep 2026 · 14:15',
    actor: 'Admin (Campus Ops)',
    actionType: 'Transaction flagged',
    targetUser: 'Kabir Verma',
    summary: 'Flagged 6 circular point transfers with Dev Malhotra',
    rationale: 'Automated collusion rule #3 triggered; points held pending review.',
  },
  {
    id: 'MOD-903',
    timestamp: '14 Sep 2026 · 19:40',
    actor: 'Admin (Campus Ops)',
    actionType: 'Strike issued',
    targetUser: 'Rohan Das',
    summary: 'Issued Strike #2 (No-show) for SES-489',
    rationale: 'Confirmed no check-in after 15-minute grace window; 7-day cooldown applied.',
  },
  {
    id: 'MOD-902',
    timestamp: '12 Sep 2026 · 11:05',
    actor: 'Admin (Campus Ops)',
    actionType: 'Account suspended',
    targetUser: 'Kabir Verma',
    summary: 'Suspended account until 18 Oct 2026',
    rationale: 'Reached 3 active strikes and triggered rapid back-to-back session alert.',
  },
  {
    id: 'MOD-901',
    timestamp: '09 Sep 2026 · 16:20',
    actor: 'Admin (Campus Ops)',
    actionType: 'Dispute resolved',
    targetUser: 'Aarav Mehta',
    summary: 'Dismissed DSP-098 and released 45 pts to tutor',
    rationale: 'Both check-in timestamps verified; learner acknowledged confusion over room number.',
  },
];

export const initialSuspiciousTransactions: SuspiciousTransaction[] = [
  {
    id: 'TXF-301',
    risk: 'High',
    pattern: 'Circular point trading',
    fromUser: 'Kabir Verma',
    fromInitials: 'KV',
    toUser: 'Dev Malhotra',
    toInitials: 'DM',
    points: 180,
    occurrences: 6,
    detectedAt: 'Today, 2:10 PM',
    status: 'Flagged',
    signalDetail: '6 alternating 15-min sessions between the same two accounts within 48 hours with zero chat messages.',
  },
  {
    id: 'TXF-302',
    risk: 'High',
    pattern: 'Shared device / IP pair',
    fromUser: 'Rohan Das',
    fromInitials: 'RD',
    toUser: 'Samar Sen',
    toInitials: 'SS',
    points: 90,
    occurrences: 3,
    detectedAt: 'Yesterday, 9:45 PM',
    status: 'Investigating',
    signalDetail: 'Both accounts checked in from identical campus subnet & device fingerprint within 4 seconds.',
  },
  {
    id: 'TXF-303',
    risk: 'Medium',
    pattern: 'Rapid back-to-back sessions',
    fromUser: 'Maya Shah',
    fromInitials: 'MS',
    toUser: 'Leena Roy',
    toInitials: 'LR',
    points: 60,
    occurrences: 2,
    detectedAt: '15 Sep 2026',
    status: 'Cleared',
    signalDetail: 'Two consecutive 30-min Figma sessions booked on the same evening.',
    adminNote: 'Verified as a legitimate 1-hour split critique.',
  },
];
