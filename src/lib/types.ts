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

export type DemoAccount = {
  id: number;
  name: string;
  initials: string;
  email: string;
  branch: string;
  year: string;
  college: string;
  accent: 'cream' | 'pink' | 'cola';
  /** Courses this person tutors. */
  teach: string[];
  /** Courses this person is learning. */
  want: string[];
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
  partNumber?: number;
  totalParts?: number;
  slotKey?: string;
  startsAt?: string;
  timeZone?: string;
  tutorTimeZone?: string;
  isImmediate?: boolean;
  meetRequested?: boolean;
  meetUrl?: string;
  meetStatus?: 'not_connected' | 'not_requested' | 'ready' | 'failed';
  meetError?: string;
  createdAt: string;
};

export type QuizQuestionType =
  | 'mcq-concept'
  | 'scenario'
  | 'true-false-reason'
  | 'open-ended';

export type ConfidenceLevel = 'Sure' | 'Unsure' | 'Guessed';

export type UnderstandingLevel =
  | 'Needs Revision'
  | 'Getting There'
  | 'Nailed It';

export type Question = {
  id: string;
  type: QuizQuestionType;
  topic: string;
  prompt: string;
  scenario?: string;
  options?: string[];
  correctAnswer: string;
  expectedKeywords?: string[];
  explanation: string;
};

export type QuizAnswer = {
  questionId: string;
  selectedAnswer: string;
  reason?: string;
  confidence?: ConfidenceLevel;
};

export type GradedQuestionResult = {
  questionId: string;
  topic: string;
  type: QuizQuestionType;
  prompt: string;
  scenario?: string;
  learnerAnswer: string;
  learnerReason?: string;
  correctAnswer: string;
  isCorrect: boolean;
  score: number;
  confidence: ConfidenceLevel;
  isMisconception: boolean;
  explanation: string;
  feedback: string;
};

export type TopicBreakdown = {
  topic: string;
  earned: number;
  total: number;
  percentage: number;
  status: 'strong' | 'weak';
};

export type Result = {
  scorePercentage: number;
  earnedPoints: number;
  totalQuestions: number;
  understandingLevel: UnderstandingLevel;
  topicBreakdown: TopicBreakdown[];
  weakTopics: string[];
  misconceptions: GradedQuestionResult[];
  questionResults: GradedQuestionResult[];
  sharedWithTeacher: true;
  teacherName: string;
  gradedAt: string;
};

export type Attempt = {
  id: string;
  sessionId: number;
  learnerId: number;
  learnerName: string;
  tutorId: number;
  topics: string[];
  questions: Question[];
  answers: Record<string, QuizAnswer>;
  currentIndex: number;
  status: 'in-progress' | 'submitted';
  attemptNumber: number;
  isRetryWeakTopics: boolean;
  startedAt: string;
  updatedAt: string;
  submittedAt?: string;
  result?: Result;
};

export type QuizService = {
  generateQuiz: (input: {
    session: SessionRecord;
    topics: string[];
    variant?: number;
    focusWeakTopics?: boolean;
  }) => Promise<Question[]>;
  gradeAnswer: (
    question: Question,
    answer: QuizAnswer
  ) => Promise<{ isCorrect: boolean; score: number; feedback: string }>;
};

export type CreateSessionInput = {
  tutorId: number;
  skill: string;
  durationMinutes: 15 | 30 | 60;
  learningGoal: LearningGoalType;
  topic: string;
  goalDescription?: string;
  bookingNote?: string;
  slotKey?: string;
  startsAt?: string;
  timeZone?: string;
  tutorTimeZone?: string;
  viewerSlots?: string[];
  mode?: 'Online' | 'Campus';
  isImmediate?: boolean;
  meetRequested?: boolean;
};
