export const TEST_CONFIG = {
  superTestMinutes: 50,
  additionalNumericalMinutes: 20,
  additionalAbstractMinutes: 10
};

// 10 Super Tests (50 mins each, 52 questions: 20 Verbal + 20 Numerical + 12 Abstract)
// + 4 Additional Numerical Tests (20 mins each, 20 questions each)
// + 1 Remaining Abstract Test (10 mins, 12 questions)
export const TEST_CATALOG = [
  ...Array.from({ length: 10 }, (_, idx) => {
    const num = idx + 1;
    return {
      testId: `super-${num}`,
      title: `Super Test ${num}`,
      category: "super",
      durationMinutes: TEST_CONFIG.superTestMinutes,
      description: "Verbal (20) + Numerical (20) + Abstract (12)",
      sections: ["verbal", "numerical", "abstract"]
    };
  }),
  ...Array.from({ length: 4 }, (_, idx) => {
    const num = idx + 1;
    return {
      testId: `add-num-${num}`,
      title: `Additional Numerical Test ${num}`,
      category: "additional-numerical",
      durationMinutes: TEST_CONFIG.additionalNumericalMinutes,
      description: "20 Numerical Reasoning questions",
      sections: ["numerical"]
    };
  }),
  {
    testId: "add-abs-1",
    title: "Additional Abstract Test (Set 11)",
    category: "additional-abstract",
    durationMinutes: TEST_CONFIG.additionalAbstractMinutes,
    description: "12 Abstract Reasoning questions",
    sections: ["abstract"]
  }
];

function createQuestion({ id, testId, section, prompt, options, answerIndex, explanation }) {
  return {
    id,
    testId,
    section, // "verbal" | "numerical" | "abstract"
    prompt,
    options,
    answerIndex,
    explanation
  };
}

function buildPlaceholderBlock(testId, section, count, startIndex = 1, durationLabel = "") {
  return Array.from({ length: count }, (_, i) => {
    const qNum = startIndex + i;
    return createQuestion({
      id: `${testId}-${section}-${qNum}`,
      testId,
      section,
      prompt: `[${testId.toUpperCase()} | ${section.toUpperCase()} Q${qNum}${durationLabel ? ` - ${durationLabel}` : ""}] Replace with study pack question text.`,
      options: ["Option A", "Option B", "Option C", "Option D"],
      answerIndex: 0,
      explanation: "Add explanation or answer key reference from the study pack."
    });
  });
}

export const QUESTIONS = [
  // Super Tests 1-10: 20 Verbal + 20 Numerical + 12 Abstract = 52 questions each (50 mins)
  ...TEST_CATALOG.filter((t) => t.category === "super").flatMap((test) => [
    ...buildPlaceholderBlock(test.testId, "verbal", 20, 1),
    ...buildPlaceholderBlock(test.testId, "numerical", 20, 1),
    ...buildPlaceholderBlock(test.testId, "abstract", 12, 1)
  ]),

  // Additional Numerical Tests 1-4: 20 questions each (20 mins)
  ...TEST_CATALOG.filter((t) => t.category === "additional-numerical").flatMap((test) =>
    buildPlaceholderBlock(test.testId, "numerical", 20, 1, "20 mins")
  ),

  // Remaining Abstract Test (Set 11): 12 questions (10 mins)
  ...buildPlaceholderBlock("add-abs-1", "abstract", 12, 1, "10 mins")
];

export function getTestById(testId) {
  return TEST_CATALOG.find((t) => t.testId === testId) || null;
}

export function getQuestionsForTest(testId) {
  return QUESTIONS.filter((q) => q.testId === testId);
}
