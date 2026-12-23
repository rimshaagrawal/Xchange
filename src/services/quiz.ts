import type {
  Attempt,
  ConfidenceLevel,
  GradedQuestionResult,
  Question,
  QuizAnswer,
  QuizService,
  Result,
  SessionRecord,
  TopicBreakdown,
  UnderstandingLevel,
} from '@/lib/types';

/**
 * Post-Session Quiz Service (Frontend Prototype — No API keys in frontend code).
 *
 * Question generation and grading are exposed behind the `QuizService` interface
 * (`generateQuiz`, `gradeAnswer`) so a backend AI endpoint can replace this mock
 * implementation later without changing UI components.
 */

export const QUIZ_TOPICS_STORAGE_KEY = 'xchange-quiz-topics';
export const QUIZ_ATTEMPTS_STORAGE_KEY = 'xchange-quiz-attempts';
const QUIZ_CHANGE_EVENT = 'xchange-quiz-changed';

function notifyQuizChanged() {
  window.dispatchEvent(new CustomEvent(QUIZ_CHANGE_EVENT));
}

export function subscribeToQuizChanges(listener: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (
      !event.key ||
      event.key === QUIZ_TOPICS_STORAGE_KEY ||
      event.key === QUIZ_ATTEMPTS_STORAGE_KEY
    ) {
      listener();
    }
  };
  window.addEventListener(QUIZ_CHANGE_EVENT, listener);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(QUIZ_CHANGE_EVENT, listener);
    window.removeEventListener('storage', handleStorage);
  };
}

/* ---------------- Quiz unlock check (multi-part aware) ---------------- */

export function isQuizUnlocked(session: SessionRecord): {
  unlocked: boolean;
  reason?: string;
} {
  if (session.status !== 'Completed') {
    return {
      unlocked: false,
      reason: 'Complete this session first to unlock the post-session quiz.',
    };
  }
  const totalParts = session.totalParts ?? 1;
  const partNumber = session.partNumber ?? totalParts;
  if (totalParts > 1 && partNumber < totalParts) {
    return {
      unlocked: false,
      reason: `Part ${partNumber} of ${totalParts} completed. Quiz unlocks after Part ${totalParts}.`,
    };
  }
  return { unlocked: true };
}

/* ---------------- Topic & Attempt persistence (localStorage) ---------------- */

function readTopicsMap(): Record<string, string[]> {
  try {
    const raw = window.localStorage.getItem(QUIZ_TOPICS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const map: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!Array.isArray(value)) continue;
      const clean = value
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean);
      if (clean.length > 0) map[key] = clean;
    }
    return map;
  } catch {
    return {};
  }
}

export function getSessionTopics(sessionId: number): string[] {
  const map = readTopicsMap();
  return map[String(sessionId)] || [];
}

export function saveSessionTopics(sessionId: number, topics: string[]): string[] {
  const clean = Array.from(
    new Set(topics.map((topic) => topic.trim()).filter(Boolean))
  );
  const map = readTopicsMap();
  map[String(sessionId)] = clean;
  try {
    window.localStorage.setItem(QUIZ_TOPICS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
  notifyQuizChanged();
  return clean;
}

export function suggestSessionTopics(session: SessionRecord): string[] {
  const suggestions = new Set<string>();
  if (session.topic.trim()) suggestions.add(session.topic.trim());
  const skillLower = session.skill.toLowerCase();
  if (skillLower.includes('public speaking')) {
    suggestions.add('Opening hook');
    suggestions.add('Pacing and pauses');
    suggestions.add('Slide transitions');
  } else if (skillLower.includes('data structures')) {
    suggestions.add('Dynamic programming');
    suggestions.add('Memoization vs tabulation');
    suggestions.add('Time complexity');
  } else if (skillLower.includes('figma')) {
    suggestions.add('Auto layout');
    suggestions.add('Component variants');
    suggestions.add('Constraints');
  } else if (skillLower.includes('react')) {
    suggestions.add('State management');
    suggestions.add('Re-rendering');
    suggestions.add('Custom hooks');
  } else if (skillLower.includes('python') || skillLower.includes('ml')) {
    suggestions.add('Feature scaling');
    suggestions.add('Gradient descent');
    suggestions.add('Overfitting');
  } else {
    suggestions.add(`${session.skill} fundamentals`);
    suggestions.add('Practical application');
  }
  return Array.from(suggestions).slice(0, 4);
}

function readAllAttempts(): Attempt[] {
  try {
    const raw = window.localStorage.getItem(QUIZ_ATTEMPTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is Attempt => {
      if (!entry || typeof entry !== 'object') return false;
      const item = entry as Record<string, unknown>;
      return (
        typeof item.id === 'string' &&
        typeof item.sessionId === 'number' &&
        Array.isArray(item.questions) &&
        (item.status === 'in-progress' || item.status === 'submitted')
      );
    });
  } catch {
    return [];
  }
}

function writeAllAttempts(attempts: Attempt[]): void {
  try {
    window.localStorage.setItem(QUIZ_ATTEMPTS_STORAGE_KEY, JSON.stringify(attempts));
  } catch {
    // Ignore storage errors
  }
  notifyQuizChanged();
}

export function listAttemptsForSession(sessionId: number): Attempt[] {
  return readAllAttempts()
    .filter((attempt) => attempt.sessionId === sessionId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getInProgressAttempt(sessionId: number): Attempt | null {
  return (
    listAttemptsForSession(sessionId).find((attempt) => attempt.status === 'in-progress') ||
    null
  );
}

export function getLatestSubmittedAttempt(sessionId: number): Attempt | null {
  return (
    listAttemptsForSession(sessionId).find((attempt) => attempt.status === 'submitted') ||
    null
  );
}

export function saveAttempt(attempt: Attempt): Attempt {
  const all = readAllAttempts();
  const next = [attempt, ...all.filter((item) => item.id !== attempt.id)];
  writeAllAttempts(next);
  return attempt;
}

export function discardInProgressAttempt(sessionId: number): void {
  const all = readAllAttempts();
  writeAllAttempts(
    all.filter((item) => !(item.sessionId === sessionId && item.status === 'in-progress'))
  );
}

/* ---------------- Mock Question Bank & Keyword Extraction ---------------- */

type McqTemplate = {
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
};

type ScenarioTemplate = {
  scenario: string;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
};

type TrueFalseTemplate = {
  prompt: string;
  correctAnswer: 'True' | 'False';
  expectedKeywords: string[];
  explanation: string;
};

type OpenEndedTemplate = {
  prompt: string;
  expectedKeywords: string[];
  referenceAnswer: string;
  explanation: string;
};

function stopWords() {
  return new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'about',
    'what', 'when', 'how', 'why', 'using', 'vs', 'over', 'then', 'than', 'each',
  ]);
}

function topicKeywords(topic: string, extra: string[] = []): string[] {
  const stops = stopWords();
  const tokens = topic
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !stops.has(word));
  return Array.from(new Set([...tokens, ...extra.map((k) => k.toLowerCase())]));
}

function buildMcqForTopic(topic: string, variant: number): McqTemplate {
  const t = topic.toLowerCase();
  if (t.includes('hook') || t.includes('speaking') || t.includes('pitch')) {
    const bank: McqTemplate[] = [
      {
        prompt: `In "${topic}", what makes an opening most effective in the first 30 seconds?`,
        options: [
          'Reading out the entire table of contents slide',
          'Starting with a concrete problem or story the audience recognizes',
          'Listing every technical tool used in the project',
          'Apologizing for nervousness before beginning',
        ],
        correctAnswer: 'Starting with a concrete problem or story the audience recognizes',
        explanation: 'A relatable problem or story immediately builds curiosity and anchors why the rest of your talk matters.',
      },
      {
        prompt: `Why should you avoid packing multiple unrelated stats into "${topic}"?`,
        options: [
          'Audiences remember one clear takeaway better than five competing numbers',
          'Numbers are not allowed in peer presentations',
          'Slides cannot display more than two sentences legally',
          'It forces you to talk faster than normal',
        ],
        correctAnswer: 'Audiences remember one clear takeaway better than five competing numbers',
        explanation: 'Keeping one central metric per beat protects audience focus and makes the takeaway stick.',
      },
    ];
    return bank[variant % bank.length];
  }
  if (t.includes('pacing') || t.includes('pause') || t.includes('transition')) {
    const bank: McqTemplate[] = [
      {
        prompt: `When practicing "${topic}", what does a deliberate 2-second pause accomplish?`,
        options: [
          'It makes the audience forget your topic',
          'It gives listeners time to process an important point and reduces filler words',
          'It replaces the need for visual slides',
          'It signals that your talk is over',
        ],
        correctAnswer: 'It gives listeners time to process an important point and reduces filler words',
        explanation: 'Intentional silence feels confident, slows rushing, and lets key points land cleanly.',
      },
      {
        prompt: `What is the best cue to use for "${topic}" between slides?`,
        options: [
          'Clicking silently and hoping the audience reads ahead',
          'Using a short bridge sentence that connects the previous idea to the next',
          'Repeating "next slide" loudly each time',
          'Skipping back to the title slide',
        ],
        correctAnswer: 'Using a short bridge sentence that connects the previous idea to the next',
        explanation: 'Verbal signposts guide listeners smoothly across sections so your structure stays effortless to follow.',
      },
    ];
    return bank[variant % bank.length];
  }
  if (t.includes('dynamic') || t.includes('memo') || t.includes('dp') || t.includes('tabulation')) {
    const bank: McqTemplate[] = [
      {
        prompt: `Which two properties must a problem have to benefit from "${topic}"?`,
        options: [
          'Sorted input and prime array lengths',
          'Overlapping subproblems and optimal substructure',
          'Constant memory and recursion prohibited',
          'Graph cycles and negative weights',
        ],
        correctAnswer: 'Overlapping subproblems and optimal substructure',
        explanation: 'DP saves work by caching repeated subproblems whose optimal solutions compose into the global optimum.',
      },
      {
        prompt: `Before coding a solution using "${topic}", what should you define first?`,
        options: [
          'The variable naming style for loop indices',
          'What each DP state represents in plain English plus its base cases',
          'Whether to compress space to O(1) immediately',
          'The color theme of your IDE',
        ],
        correctAnswer: 'What each DP state represents in plain English plus its base cases',
        explanation: 'Clear state definitions and base cases prevent off-by-one bugs and make the transition equation obvious.',
      },
    ];
    return bank[variant % bank.length];
  }
  if (t.includes('auto layout') || t.includes('figma') || t.includes('variant') || t.includes('constraint')) {
    const bank: McqTemplate[] = [
      {
        prompt: `What is the primary benefit of using "${topic}" in interface design?`,
        options: [
          'It permanently locks text length to five words',
          'It adapts spacing and sizing automatically when content changes',
          'It removes the need for design systems',
          'It converts vector shapes into JPEGs',
        ],
        correctAnswer: 'It adapts spacing and sizing automatically when content changes',
        explanation: 'Responsive layout rules save manual resizing and match how real frontends render components.',
      },
      {
        prompt: `In "${topic}", when should you prefer "Hug contents" over "Fixed width"?`,
        options: [
          'When a button or badge should grow and shrink cleanly with its label',
          'When you want text to clip off the screen',
          'Only on desktop hero images',
          'When removing all padding around an element',
        ],
        correctAnswer: 'When a button or badge should grow and shrink cleanly with its label',
        explanation: 'Hug contents lets reusable components stay balanced across short and long labels.',
      },
    ];
    return bank[variant % bank.length];
  }

  const generic: McqTemplate[] = [
    {
      prompt: `Which statement best describes the core goal of "${topic}"?`,
      options: [
        `Applying ${topic} deliberately using clear fundamentals instead of memorizing steps blindly`,
        `Avoiding ${topic} until every unrelated chapter is finished`,
        `Guessing outputs without checking the underlying assumptions of ${topic}`,
        `Using ${topic} only once and never reviewing edge cases`,
      ],
      correctAnswer: `Applying ${topic} deliberately using clear fundamentals instead of memorizing steps blindly`,
      explanation: `Mastering "${topic}" means understanding why the method works so you can adapt it to new problems.`,
    },
    {
      prompt: `When reviewing "${topic}" after a session, what confirms true conceptual understanding?`,
      options: [
        'Recognizing a familiar slide title without recalling details',
        `Explaining "${topic}" clearly in your own words and spotting when it applies`,
        'Copying an example verbatim without running or testing it',
        'Relying only on shortcuts without checking assumptions',
      ],
      correctAnswer: `Explaining "${topic}" clearly in your own words and spotting when it applies`,
      explanation: `Being able to articulate and select "${topic}" in a fresh context is the strongest signal of mastery.`,
    },
    {
      prompt: `What is the most common pitfall when first learning "${topic}"?`,
      options: [
        'Testing a small example first',
        'Skipping the foundational assumptions and jumping straight to complex cases',
        'Checking boundary or edge cases before finishing',
        'Breaking the problem into smaller steps',
      ],
      correctAnswer: 'Skipping the foundational assumptions and jumping straight to complex cases',
      explanation: `Small examples and explicit assumptions keep "${topic}" reliable when complexity grows.`,
    },
  ];
  return generic[variant % generic.length];
}

function buildScenarioForTopic(topic: string, variant: number): ScenarioTemplate {
  const bank: ScenarioTemplate[] = [
    {
      scenario: `A classmate is stuck on a real assignment involving "${topic}". Their first attempt fails on an unexpected edge case, and they have 20 minutes before review.`,
      prompt: `What is the strongest first step to help them apply "${topic}"?`,
      options: [
        'Rewrite the whole solution from scratch without explaining changes',
        `Isolate the simplest failing input and trace how "${topic}" behaves step by step`,
        'Ignore the edge case because the happy path looks close',
        'Switch to a completely unrelated topic',
      ],
      correctAnswer: `Isolate the simplest failing input and trace how "${topic}" behaves step by step`,
      explanation: `Minimal failing examples quickly expose the exact assumption broken in "${topic}" while teaching the debugging process.`,
    },
    {
      scenario: `You are preparing to teach "${topic}" to a first-time learner during a 15-minute Xchange micro-session.`,
      prompt: 'Which structure ensures they can actually apply it after the call?',
      options: [
        'Spend all 15 minutes reading definitions aloud',
        `Show one concise example of "${topic}", then let them solve a tiny variation with feedback`,
        'Give them a 40-page PDF and end early',
        'List advanced exceptions before explaining the basic idea',
      ],
      correctAnswer: `Show one concise example of "${topic}", then let them solve a tiny variation with feedback`,
      explanation: `Active practice right after a short demo turns passive recognition of "${topic}" into usable skill.`,
    },
    {
      scenario: `Halfway through a project, you realize your quick shortcut for "${topic}" breaks whenever inputs grow larger or requirements shift.`,
      prompt: 'What should you do next?',
      options: [
        'Hide the failing cases and ship as-is',
        `Refactor around the core principle of "${topic}" and verify both normal and boundary cases`,
        'Duplicate the shortcut in three separate files',
        'Remove all validation checks so errors stop appearing',
      ],
      correctAnswer: `Refactor around the core principle of "${topic}" and verify both normal and boundary cases`,
      explanation: `Grounding the fix in the core model of "${topic}" keeps the solution maintainable under realistic changes.`,
    },
  ];
  return bank[variant % bank.length];
}

function buildTrueFalseForTopic(topic: string, variant: number): TrueFalseTemplate {
  if (variant % 2 === 0) {
    return {
      prompt: `True or False: You should validate edge cases and core assumptions when applying "${topic}", even if one simple example already looks right.`,
      correctAnswer: 'True',
      expectedKeywords: topicKeywords(topic, ['edge', 'case', 'assumption', 'test', 'check', 'break', 'verify', 'input']),
      explanation: `True — one happy-path example often hides subtle bugs or missed constraints in "${topic}".`,
    };
  }
  return {
    prompt: `True or False: Memorizing the exact surface steps of "${topic}" is always enough, even when the problem constraints change.`,
    correctAnswer: 'False',
    expectedKeywords: topicKeywords(topic, ['understand', 'why', 'adapt', 'change', 'constraint', 'principle', 'reason', 'context']),
    explanation: `False — changing constraints require understanding why "${topic}" works so you can adapt it correctly.`,
  };
}

function buildOpenEndedForTopic(topic: string, variant: number): OpenEndedTemplate {
  if (variant % 2 === 0) {
    return {
      prompt: `Explain "${topic}" in your own words as if teaching a classmate who missed today's session. Mention what it is, when you use it, and one common mistake to avoid.`,
      expectedKeywords: topicKeywords(topic, ['use', 'when', 'example', 'mistake', 'avoid', 'help', 'because', 'step', 'problem', 'works']),
      referenceAnswer: `A strong explanation defines "${topic}" clearly, gives a practical moment when you would reach for it, and calls out one common pitfall (such as skipping assumptions or edge cases).`,
      explanation: `Look for three ingredients: a plain-language definition, a real use case, and a pitfall to watch out for.`,
    };
  }
  return {
    prompt: `Walk through how you would apply "${topic}" to a fresh problem from start to finish. What do you check first, and how do you know your answer is solid?`,
    expectedKeywords: topicKeywords(topic, ['first', 'check', 'verify', 'test', 'edge', 'step', 'example', 'assumption', 'result']),
    referenceAnswer: `A clear walkthrough starts by checking assumptions/requirements, applies the core steps of "${topic}", and verifies the outcome against an edge case or test.`,
    explanation: `Strong answers clearly outline the starting check, the core steps, and how you verify the final outcome.`,
  };
}

function pickTopicsForSlots(topics: string[], count: number): string[] {
  const safeTopics = topics.length > 0 ? topics : ['Session fundamentals'];
  const picked: string[] = [];
  for (let i = 0; i < count; i += 1) {
    picked.push(safeTopics[i % safeTopics.length]);
  }
  return picked;
}

/* ---------------- Service implementation (`generateQuiz` + `gradeAnswer`) ---------------- */

export const mockQuizService: QuizService = {
  async generateQuiz({ session, topics, variant = 0, focusWeakTopics = false }) {
    // Simulated async delay so swapping in a real backend AI endpoint is seamless
    await new Promise((resolve) => window.setTimeout(resolve, 650));

    const cleanTopics = topics.length > 0 ? topics : [session.topic || session.skill];
    const seed = variant + (focusWeakTopics ? 1 : 0);
    // Exact distribution: 4 MCQ (concept) + 2 Scenario (application) + 1 True/False w/ reason + 1 Open-ended
    const slotTopics = pickTopicsForSlots(cleanTopics, 8);
    const questions: Question[] = [];

    for (let i = 0; i < 4; i += 1) {
      const topic = slotTopics[i];
      const mcq = buildMcqForTopic(topic, seed + i);
      questions.push({
        id: `q-${session.id}-v${seed}-mcq-${i + 1}`,
        type: 'mcq-concept',
        topic,
        prompt: mcq.prompt,
        options: mcq.options,
        correctAnswer: mcq.correctAnswer,
        explanation: mcq.explanation,
      });
    }

    for (let i = 0; i < 2; i += 1) {
      const topic = slotTopics[4 + i];
      const scenario = buildScenarioForTopic(topic, seed + i);
      questions.push({
        id: `q-${session.id}-v${seed}-scn-${i + 1}`,
        type: 'scenario',
        topic,
        scenario: scenario.scenario,
        prompt: scenario.prompt,
        options: scenario.options,
        correctAnswer: scenario.correctAnswer,
        explanation: scenario.explanation,
      });
    }

    const tfTopic = slotTopics[6];
    const tf = buildTrueFalseForTopic(tfTopic, seed);
    questions.push({
      id: `q-${session.id}-v${seed}-tf-1`,
      type: 'true-false-reason',
      topic: tfTopic,
      prompt: tf.prompt,
      options: ['True', 'False'],
      correctAnswer: tf.correctAnswer,
      expectedKeywords: tf.expectedKeywords,
      explanation: tf.explanation,
    });

    const openTopic = slotTopics[7];
    const open = buildOpenEndedForTopic(openTopic, seed);
    questions.push({
      id: `q-${session.id}-v${seed}-open-1`,
      type: 'open-ended',
      topic: openTopic,
      prompt: open.prompt,
      correctAnswer: open.referenceAnswer,
      expectedKeywords: open.expectedKeywords,
      explanation: open.explanation,
    });

    return questions;
  },

  async gradeAnswer(question, answer) {
    // Mock keyword-based rubric grading; replace with backend AI grading later
    if (question.type === 'mcq-concept' || question.type === 'scenario') {
      const isCorrect = answer.selectedAnswer.trim() === question.correctAnswer.trim();
      return {
        isCorrect,
        score: isCorrect ? 1 : 0,
        feedback: isCorrect
          ? 'Spot on — solid grasp of the concept.'
          : 'Not quite. Review the explanation to see why the correct choice holds.',
      };
    }

    if (question.type === 'true-false-reason') {
      const choiceCorrect = answer.selectedAnswer.trim() === question.correctAnswer.trim();
      const reasonText = (answer.reason || '').trim().toLowerCase();
      const hasReason = reasonText.split(/\s+/).filter(Boolean).length >= 3;
      const keywords = question.expectedKeywords || [];
      const keywordHits = keywords.filter((kw) => reasonText.includes(kw.toLowerCase())).length;

      if (!choiceCorrect) {
        return {
          isCorrect: false,
          score: 0,
          feedback: 'The True/False selection was incorrect. Check the reasoning in the explanation.',
        };
      }
      if (hasReason && keywordHits >= 1) {
        return {
          isCorrect: true,
          score: 1,
          feedback: 'Correct answer with a clear, relevant justification.',
        };
      }
      return {
        isCorrect: true,
        score: hasReason ? 0.85 : 0.7,
        feedback: hasReason
          ? 'Right choice! Adding slightly more specific reasoning strengthens your explanation.'
          : 'Right choice — next time include a brief reason to lock in the concept.',
      };
    }

    // Open-ended mock keyword rubric
    const text = answer.selectedAnswer.trim().toLowerCase();
    const words = text.split(/\s+/).filter(Boolean);
    const keywords = question.expectedKeywords || topicKeywords(question.topic);
    const uniqueHits = keywords.filter((kw) => text.includes(kw.toLowerCase()));
    const lengthOk = words.length >= 12;
    const hitRatio = keywords.length > 0 ? uniqueHits.length / Math.min(3, keywords.length) : 0;

    if (words.length < 5) {
      return {
        isCorrect: false,
        score: 0,
        feedback: 'Answer is too brief for credit. Aim for at least 1–2 sentences explaining what, when, and why.',
      };
    }
    if (lengthOk && hitRatio >= 0.65) {
      return {
        isCorrect: true,
        score: 1,
        feedback: `Great explanation! Hit key concepts (${uniqueHits.slice(0, 3).join(', ')}).`,
      };
    }
    if (words.length >= 8 && uniqueHits.length >= 1) {
      return {
        isCorrect: false,
        score: 0.5,
        feedback: `Partial credit: you touched on "${uniqueHits[0]}", but expanding with a concrete use case or pitfall will make it complete.`,
      };
    }
    return {
      isCorrect: false,
      score: 0.25,
      feedback: 'Good attempt, though key concept words were missing. Compare against the model explanation.',
    };
  },
};

export function getUnderstandingLevel(scorePercentage: number): UnderstandingLevel {
  if (scorePercentage < 50) return 'Needs Revision';
  if (scorePercentage < 80) return 'Getting There';
  return 'Nailed It';
}

export async function gradeQuizAttempt(
  attempt: Attempt,
  teacherName: string,
  service: QuizService = mockQuizService
): Promise<Result> {
  const questionResults: GradedQuestionResult[] = [];
  const topicAgg = new Map<string, { earned: number; total: number }>();

  for (const question of attempt.questions) {
    const rawAnswer: QuizAnswer = attempt.answers[question.id] || {
      questionId: question.id,
      selectedAnswer: '',
      confidence: 'Guessed',
    };
    const confidence: ConfidenceLevel = rawAnswer.confidence || 'Guessed';
    const graded = await service.gradeAnswer(question, rawAnswer);
    const isMisconception = !graded.isCorrect && confidence === 'Sure';

    questionResults.push({
      questionId: question.id,
      topic: question.topic,
      type: question.type,
      prompt: question.prompt,
      scenario: question.scenario,
      learnerAnswer: rawAnswer.selectedAnswer || '(No answer)',
      learnerReason: rawAnswer.reason,
      correctAnswer: question.correctAnswer,
      isCorrect: graded.isCorrect,
      score: graded.score,
      confidence,
      isMisconception,
      explanation: question.explanation,
      feedback: graded.feedback,
    });

    const bucket = topicAgg.get(question.topic) || { earned: 0, total: 0 };
    bucket.earned += graded.score;
    bucket.total += 1;
    topicAgg.set(question.topic, bucket);
  }

  const earnedPoints = Number(
    questionResults.reduce((sum, item) => sum + item.score, 0).toFixed(2)
  );
  const totalQuestions = questionResults.length;
  const scorePercentage =
    totalQuestions > 0 ? Math.round((earnedPoints / totalQuestions) * 100) : 0;

  const topicBreakdown: TopicBreakdown[] = Array.from(topicAgg.entries()).map(
    ([topic, bucket]) => {
      const percentage = bucket.total > 0 ? Math.round((bucket.earned / bucket.total) * 100) : 0;
      return {
        topic,
        earned: Number(bucket.earned.toFixed(2)),
        total: bucket.total,
        percentage,
        status: percentage >= 70 ? 'strong' : 'weak',
      };
    }
  );

  const weakTopics = topicBreakdown
    .filter((item) => item.status === 'weak')
    .map((item) => item.topic);
  const misconceptions = questionResults.filter((item) => item.isMisconception);

  return {
    scorePercentage,
    earnedPoints,
    totalQuestions,
    understandingLevel: getUnderstandingLevel(scorePercentage),
    topicBreakdown,
    weakTopics,
    misconceptions,
    questionResults,
    sharedWithTeacher: true,
    teacherName,
    gradedAt: new Date().toISOString(),
  };
}
