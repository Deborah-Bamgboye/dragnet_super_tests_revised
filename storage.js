const STORAGE_KEY = "dragnet_test_hub_v2";

function defaultStore() {
  return {
    attempts: [],
    totalQuestionsAnswered: 0,
    sectionTotals: {
      verbal: { correct: 0, total: 0 },
      numerical: { correct: 0, total: 0 },
      abstract: { correct: 0, total: 0 }
    }
  };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultStore();
    const parsed = JSON.parse(raw);
    return {
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      totalQuestionsAnswered: Number(parsed.totalQuestionsAnswered) || 0,
      sectionTotals: {
        verbal: {
          correct: Number(parsed.sectionTotals?.verbal?.correct) || 0,
          total: Number(parsed.sectionTotals?.verbal?.total) || 0
        },
        numerical: {
          correct: Number(parsed.sectionTotals?.numerical?.correct) || 0,
          total: Number(parsed.sectionTotals?.numerical?.total) || 0
        },
        abstract: {
          correct: Number(parsed.sectionTotals?.abstract?.correct) || 0,
          total: Number(parsed.sectionTotals?.abstract?.total) || 0
        }
      }
    };
  } catch {
    return defaultStore();
  }
}

function saveStore(store) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

const MODE_KEY = "dragnet_super_mode";

// Super Test mode: "test" (strict section timers) or "practice" (one clock, free navigation)
export function getMode() {
  try {
    return localStorage.getItem(MODE_KEY) === "practice" ? "practice" : "test";
  } catch (err) {
    return "test";
  }
}

export function setMode(mode) {
  try {
    localStorage.setItem(MODE_KEY, mode === "practice" ? "practice" : "test");
  } catch (err) {
    // storage unavailable: the choice just won't persist
  }
}

export function recordAttempt(attempt) {
  const store = loadStore();
  const safeSectionBreakdowns = attempt.sectionBreakdowns || {};

  let answeredCount = 0;
  ["verbal", "numerical", "abstract"].forEach((sec) => {
    const secData = safeSectionBreakdowns[sec];
    if (secData && secData.total > 0) {
      store.sectionTotals[sec].correct += Number(secData.correct) || 0;
      store.sectionTotals[sec].total += Number(secData.total) || 0;
      answeredCount += Number(secData.answered) || 0;
    }
  });

  store.totalQuestionsAnswered += answeredCount;
  store.attempts.unshift({
    id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    testId: attempt.testId,
    testTitle: attempt.testTitle,
    score: attempt.score,
    totalQuestions: attempt.totalQuestions,
    percentage: attempt.percentage,
    autoSubmitted: Boolean(attempt.autoSubmitted),
    mode: attempt.mode === "practice" || attempt.mode === "test" ? attempt.mode : null,
    sectionBreakdowns: safeSectionBreakdowns,
    answers: attempt.answers && typeof attempt.answers === "object" ? attempt.answers : null,
    completedAt: new Date().toISOString()
  });

  saveStore(store);
  return store;
}

export function getBestScore(testId) {
  const store = loadStore();
  const matching = store.attempts.filter((a) => a.testId === testId);
  if (!matching.length) return null;

  return matching.reduce((best, curr) => {
    if (!best || curr.percentage > best.percentage) return curr;
    return best;
  }, null);
}

export function getAttemptCount(testId) {
  const store = loadStore();
  return store.attempts.filter((a) => a.testId === testId).length;
}

export function getAggregatedStats() {
  const store = loadStore();
  const sectionPercentages = {};

  ["verbal", "numerical", "abstract"].forEach((sec) => {
    const { correct, total } = store.sectionTotals[sec];
    sectionPercentages[sec] = total > 0 ? Math.round((correct / total) * 1000) / 10 : null;
  });

  return {
    totalAttempts: store.attempts.length,
    totalQuestionsAnswered: store.totalQuestionsAnswered,
    sectionPercentages,
    sectionTotals: store.sectionTotals,
    recentAttempts: store.attempts.slice(0, 25)
  };
}

export function getAttemptById(attemptId) {
  const store = loadStore();
  return store.attempts.find((a) => a.id === attemptId) || null;
}
