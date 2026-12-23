export type Skill = {
  id: number;
  name: string;
  category: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  color: 'cream' | 'pink' | 'cola';
};

export type Student = {
  id: number;
  name: string;
  initials: string;
  branch: string;
  year: string;
  college: string;
  role: string;
  rating: number;
  sessions: number;
  points: number;
  tier: string;
  skills: string[];
  wants: string[];
  availability: string;
  verified: boolean;
  accent: 'cream' | 'pink' | 'cola';
  online?: boolean;
};

export type Session = {
  id: number;
  tutor: string;
  initials: string;
  skill: string;
  date: string;
  time: string;
  mode: 'Online' | 'Campus';
  points: number;
  status: 'Confirmed' | 'Pending' | 'Completed' | 'Cancelled';
  location: string;
};

export type StudyBuddyContract = {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerAvatar?: string;
  skills: string[];
  completedSessions: number;
  targetSessions: number;
  streakActive: boolean;
  bonusMultiplier: number;
  lastSessionDate: string;
};

export type BountyItem = {
  id: string;
  title: string;
  courseCode?: string;
  topic: string;
  description: string;
  postedBy: string;
  rewardPoints: number;
  urgency: 'urgent' | 'exam-week' | 'standard';
  deadline: string;
  status: 'open' | 'claimed' | 'solved';
  claimedBy?: string;
};

export const categories = ['All skills', 'Programming', 'Design', 'AI & ML', 'Business', 'Languages', 'Music'];

export const skills: Skill[] = [
  { id: 1, name: 'React & TypeScript', category: 'Programming', level: 'Advanced', color: 'cola' },
  { id: 2, name: 'Figma product design', category: 'Design', level: 'Intermediate', color: 'pink' },
  { id: 3, name: 'Python for ML', category: 'AI & ML', level: 'Advanced', color: 'cream' },
  { id: 4, name: 'Public speaking', category: 'Business', level: 'Intermediate', color: 'pink' },
  { id: 5, name: 'Spanish conversation', category: 'Languages', level: 'Beginner', color: 'cream' },
  { id: 6, name: 'Guitar basics', category: 'Music', level: 'Intermediate', color: 'cola' },
  { id: 7, name: 'Data structures', category: 'Programming', level: 'Advanced', color: 'cola' },
  { id: 8, name: 'Motion design', category: 'Design', level: 'Intermediate', color: 'pink' },
];

export const students: Student[] = [
  { id: 1, name: 'Aarav Mehta', initials: 'AM', branch: 'Computer Science', year: '3rd year', college: 'Northbridge University', role: 'Product-minded engineer', rating: 4.9, sessions: 38, points: 240, tier: 'Gold tutor', skills: ['React & TypeScript', 'Data structures'], wants: ['Figma product design'], availability: 'Today, 6:00 PM', verified: true, accent: 'cream', online: true },
  { id: 2, name: 'Maya Shah', initials: 'MS', branch: 'Visual Communication', year: '2nd year', college: 'Northbridge University', role: 'Designer & illustrator', rating: 4.8, sessions: 26, points: 180, tier: 'Rising tutor', skills: ['Figma product design', 'Motion design'], wants: ['React & TypeScript'], availability: 'Tomorrow, 4:30 PM', verified: true, accent: 'pink', online: true },
  { id: 3, name: 'Ishaan Rao', initials: 'IR', branch: 'Data Science', year: '4th year', college: 'Northbridge University', role: 'ML researcher', rating: 4.9, sessions: 52, points: 420, tier: 'Top tutor', skills: ['Python for ML', 'Data structures'], wants: ['Public speaking'], availability: 'Thu, 7:00 PM', verified: true, accent: 'cola', online: false },
  { id: 4, name: 'Zoya Khan', initials: 'ZK', branch: 'Business Analytics', year: '3rd year', college: 'Northbridge University', role: 'Community builder', rating: 4.7, sessions: 19, points: 130, tier: 'Rising tutor', skills: ['Public speaking', 'Spanish conversation'], wants: ['Python for ML'], availability: 'Fri, 5:00 PM', verified: true, accent: 'cream', online: true },
];

export const sessions: Session[] = [
  { id: 1, tutor: 'Maya Shah', initials: 'MS', skill: 'Figma product design', date: 'Wed, 18 Sep', time: '4:30 – 5:30 PM', mode: 'Campus', points: 30, status: 'Confirmed', location: 'Design Studio 2' },
  { id: 2, tutor: 'Ishaan Rao', initials: 'IR', skill: 'Python for ML', date: 'Thu, 19 Sep', time: '7:00 – 8:00 PM', mode: 'Online', points: 45, status: 'Pending', location: 'Meet link unlocks after confirmation' },
  { id: 3, tutor: 'Zoya Khan', initials: 'ZK', skill: 'Public speaking', date: 'Mon, 9 Sep', time: '5:00 – 6:00 PM', mode: 'Campus', points: 25, status: 'Completed', location: 'Student Commons' },
];

export const communities: { id: number; name: string; members: string; description: string; icon: string; accent: 'cream' | 'pink' | 'cola'; posts: number }[] = [
  { id: 1, name: 'Coding & Development', members: '1.2k', description: 'Build in public, debug together, and share the small wins.', icon: 'Code2', accent: 'cola', posts: 86 },
  { id: 2, name: 'UI/UX & Design', members: '840', description: 'A generous corner for visual thinkers, makers, and critics.', icon: 'PenTool', accent: 'pink', posts: 54 },
  { id: 3, name: 'Artificial Intelligence', members: '720', description: 'Make complex ideas feel a little more approachable.', icon: 'BrainCircuit', accent: 'cream', posts: 41 },
  { id: 4, name: 'Entrepreneurship', members: '560', description: 'From first pitch to first customer, together.', icon: 'Lightbulb', accent: 'pink', posts: 38 },
  { id: 5, name: 'Music & Arts', members: '410', description: 'Find your rhythm, share your work, and stay curious.', icon: 'Music2', accent: 'cream', posts: 29 },
  { id: 6, name: 'Competitive Programming', members: '390', description: 'A focused space for practice, patterns, and accountability.', icon: 'Trophy', accent: 'cola', posts: 62 },
];

export const pods: { id: number; name: string; skill: string; members: number; max: number; level: string; progress: number; availability: string; accent: 'cream' | 'pink' | 'cola'; goal: string }[] = [
  { id: 1, name: 'Ship your first portfolio', skill: 'Product design', members: 5, max: 8, level: 'Beginner friendly', progress: 68, availability: 'Sundays · 11 AM', accent: 'pink', goal: 'Publish one polished portfolio case study by October.' },
  { id: 2, name: 'DSA before placements', skill: 'Data structures', members: 7, max: 10, level: 'Intermediate', progress: 42, availability: 'Tue & Thu · 8 PM', accent: 'cola', goal: 'Complete 60 curated problems with peer reviews.' },
  { id: 3, name: 'Spanish in 30 days', skill: 'Languages', members: 4, max: 6, level: 'All levels', progress: 81, availability: 'Weekdays · 6 PM', accent: 'cream', goal: 'Have a confident ten-minute conversation.' },
];

export const questions: { id: number; title: string; body: string; author: string; initials: string; tag: string; answers: number; votes: number; time: string; accent: 'cream' | 'pink' | 'cola' }[] = [
  { id: 1, title: 'Why does my React list re-render on every keystroke?', body: 'I am building a search input and the list feels sluggish even with only 50 items. I have tried memoising the row but it did not help.', author: 'Nisha Patel', initials: 'NP', tag: 'React', answers: 4, votes: 18, time: '12 min ago', accent: 'cola' },
  { id: 2, title: 'How do I choose the right type scale for a mobile app?', body: 'I understand the basics of hierarchy, but my screens still feel flat. Looking for a simple way to make the content breathe.', author: 'Rohan Das', initials: 'RD', tag: 'Typography', answers: 7, votes: 31, time: '1 hr ago', accent: 'pink' },
  { id: 3, title: 'What is the intuition behind gradient descent?', body: 'The math makes sense on paper, but I cannot explain why the steps move toward a useful answer.', author: 'Leena Roy', initials: 'LR', tag: 'Machine learning', answers: 3, votes: 12, time: '3 hrs ago', accent: 'cream' },
];

export const transactions: { id: number; label: string; date: string; amount: string; type: 'earned' | 'spent' }[] = [
  { id: 1, label: 'Taught React foundations', date: 'Today, 10:40 AM', amount: '+45', type: 'earned' },
  { id: 2, label: 'Figma critique with Maya', date: 'Yesterday, 6:20 PM', amount: '-30', type: 'spent' },
  { id: 3, label: 'Helpful answer bonus', date: 'Mon, 16 Sep', amount: '+10', type: 'earned' },
  { id: 4, label: 'Welcome bonus', date: 'Mon, 16 Sep', amount: '+50', type: 'earned' },
];

export const leaderboard = [
  { rank: 1, name: 'Ishaan Rao', initials: 'IR', hours: 52, answers: 48, sessions: 18, points: 420 },
  { rank: 2, name: 'Aarav Mehta', initials: 'AM', hours: 38, answers: 36, sessions: 14, points: 240 },
  { rank: 3, name: 'Maya Shah', initials: 'MS', hours: 26, answers: 29, sessions: 11, points: 180 },
  { rank: 4, name: 'Zoya Khan', initials: 'ZK', hours: 19, answers: 24, sessions: 9, points: 130 },
];

export const notifications = [
  { id: 1, icon: 'CalendarCheck', title: 'Maya accepted your session request', body: 'Figma product design · Wed, 18 Sep at 4:30 PM', time: '8m', unread: true },
  { id: 2, icon: 'Sparkles', title: 'A new match is ready for you', body: 'Ishaan can help with Python for ML', time: '2h', unread: true },
  { id: 3, icon: 'MessageCircle', title: 'Rohan replied to your doubt', body: 'Why does my React list re-render...', time: '5h', unread: false },
  { id: 4, icon: 'Coins', title: 'You earned 10 points', body: 'Your answer was marked helpful', time: 'Yesterday', unread: false },
];

export const initialStudyBuddyContracts: StudyBuddyContract[] = [
  {
    id: 'buddy-maya-2',
    partnerId: '2',
    partnerName: 'Maya Shah',
    partnerAvatar: 'MS',
    skills: ['Figma product design', 'React & TypeScript'],
    completedSessions: 4,
    targetSessions: 3,
    streakActive: true,
    bonusMultiplier: 1.1,
    lastSessionDate: 'Yesterday',
  },
  {
    id: 'buddy-aarav-1',
    partnerId: '1',
    partnerName: 'Aarav Mehta',
    partnerAvatar: 'AM',
    skills: ['React & TypeScript', 'Data structures'],
    completedSessions: 2,
    targetSessions: 3,
    streakActive: false,
    bonusMultiplier: 1.1,
    lastSessionDate: '2 days ago',
  },
  {
    id: 'buddy-ishaan-3',
    partnerId: '3',
    partnerName: 'Ishaan Rao',
    partnerAvatar: 'IR',
    skills: ['Python for ML', 'Data structures'],
    completedSessions: 1,
    targetSessions: 3,
    streakActive: false,
    bonusMultiplier: 1.1,
    lastSessionDate: 'Sep 11',
  },
];

export const initialBounties: BountyItem[] = [
  {
    id: 'bounty-1',
    title: 'Debug memoization table in bottom-up knapsack',
    courseCode: 'CS 201',
    topic: 'Dynamic programming',
    description: 'My transition loop passes tiny samples but returns off-by-one values when item weights repeat. Need a 15-min walkthrough before submission.',
    postedBy: 'Nisha Patel',
    rewardPoints: 60,
    urgency: 'urgent',
    deadline: 'Tonight 11:00 PM',
    status: 'open',
  },
  {
    id: 'bounty-2',
    title: 'Verify eigenvalue & diagonalization proof steps',
    courseCode: 'MATH 104',
    topic: 'Linear algebra',
    description: 'Stuck proving why algebraic multiplicity equals geometric multiplicity for a symmetric matrix case on the midterm review sheet.',
    postedBy: 'Rohan Das',
    rewardPoints: 75,
    urgency: 'exam-week',
    deadline: 'In 3h',
    status: 'open',
  },
  {
    id: 'bounty-3',
    title: 'Backpropagation Jacobian chain rule sanity check',
    courseCode: 'AI 302',
    topic: 'Machine learning',
    description: 'Need someone to verify matrix dimensions for the softmax + cross-entropy gradient derivation before tomorrow’s quiz.',
    postedBy: 'Leena Roy',
    rewardPoints: 90,
    urgency: 'exam-week',
    deadline: 'Tomorrow 5:00 PM',
    status: 'open',
  },
  {
    id: 'bounty-4',
    title: 'Interactive Figma variant states breaking on hover',
    courseCode: 'DES 210',
    topic: 'Figma prototyping',
    description: 'My card component resets scroll position when switching between default and expanded hover states.',
    postedBy: 'Maya Shah',
    rewardPoints: 45,
    urgency: 'urgent',
    deadline: 'Tomorrow 9:00 AM',
    status: 'claimed',
    claimedBy: 'Jordan Davis',
  },
  {
    id: 'bounty-5',
    title: 'Fix stale closure inside debounced React search hook',
    courseCode: 'CS 108',
    topic: 'React hooks',
    description: 'Search API fires with the previous query string whenever typing fast. Looking for the cleanest custom hook pattern.',
    postedBy: 'Kabir Sen',
    rewardPoints: 35,
    urgency: 'standard',
    deadline: 'Fri 6:00 PM',
    status: 'open',
  },
];