export type LearningGoalType =
  | 'Learn from scratch'
  | 'Clear a particular doubt'
  | 'Revise a topic'
  | 'Practice a skill';

export const LEARNING_GOAL_OPTIONS: {
  value: LearningGoalType;
  hint: string;
}[] = [
  { value: 'Learn from scratch', hint: 'Start with the fundamentals' },
  { value: 'Clear a particular doubt', hint: 'Get unstuck on one question' },
  { value: 'Revise a topic', hint: 'Strengthen what you already know' },
  { value: 'Practice a skill', hint: 'Work through exercises or feedback' },
];

export type DemoRole = 'learner' | 'tutor';

export type DemoAccount = {
  id: number;
  role: DemoRole;
  name: string;
  initials: string;
  email: string;
  branch: string;
  year: string;
  college: string;
  accent: 'cream' | 'pink' | 'cola';
};

export type SessionStatus = 'Confirmed' | 'Pending' | 'Completed' | 'Cancelled';

export type SessionRecord = {
  id: number;
  learnerId: number;
  learnerName: string;
  learnerInitials: string;
  tutorId: number;
  tutor: string;
  initials: string;
  skill: string;
  date: string;
  time: string;
  durationMinutes: 15 | 30 | 60;
  mode: 'Online' | 'Campus';
  points: number;
  status: SessionStatus;
  location: string;
  learningGoal: LearningGoalType;
  topic: string;
  goalDescription?: string;
  bookingNote?: string;
  createdAt: string;
};

export type CreateSessionInput = {
  tutorId: number;
  skill: string;
  durationMinutes: 15 | 30 | 60;
  learningGoal: LearningGoalType;
  topic: string;
  goalDescription?: string;
  bookingNote?: string;
};
