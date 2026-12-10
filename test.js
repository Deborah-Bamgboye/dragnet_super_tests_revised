import { TEST_CONFIG, getTestById, getQuestionsForTest } from "./questions.js";
import { recordAttempt, getMode } from "./storage.js";
import { renderSidebar } from "./hub.js";
import { renderReview } from "./review-ui.js";

const params = new URLSearchParams(window.location.search);
const testId = params.get("testId") || "super-1";
const testMeta = getTestById(testId);
const questions = getQuestionsForTest(testId);

renderSidebar(testId);

const runnerView = document.getElementById("test-runner-view");
const resultsView = document.getElementById("results-view");
const titleEl = document.getElementById("test-title");
const progressEl = document.getElementById("progress-label");
const timerEl = document.getElementById("timer-display");
const sectionTimerWrap = document.getElementById("section-timer-wrap");
const sectionTimerLabel = document.getElementById("section-timer-label");
const sectionTimerEl = document.getElementById("section-timer-display");
const bannerEl = document.getElementById("section-banner");
const tabsEl = document.getElementById("section-tabs");
const noticeEl = document.getElementById("section-notice");
const sectionBadgeEl = document.getElementById("section-badge");
const passageEl = document.getElementById("passage-box");
const imagesEl = document.getElementById("question-images");
const promptEl = document.getElementById("question-prompt");
const optionsEl = document.getElementById("options-list");
const prevBtn = document.getElementById("prev-btn");
const nextBtn = document.getElementById("next-btn");
const navHintEl = document.getElementById("nav-hint");

const SECTION_TITLES = TEST_CONFIG.sectionTitles || {
  verbal: "Verbal Reasoning",
  numerical: "Numerical Reasoning",
  abstract: "Abstract Reasoning"
};
// Section lengths for Super Tests. Falls back to the standard 20/20/10 if questions.js is an older copy.
const SECTION_MINUTES =
  TEST_CONFIG.sectionMinutes || TEST_CONFIG.sectionPaceMinutes || { verbal: 20, numerical: 20, abstract: 10 };
// Super Tests run strict per-section clocks; the additional tests are a single free-navigation section.
const isSuper = Boolean(testMeta && testMeta.category === "super");
// Mode (Super Tests only): "test" = strict section clocks, "practice" = one clock + free navigation.
// The hub passes ?mode=...; otherwise fall back to the saved choice.
const modeParam = params.get("mode");
const mode = modeParam === "practice" || modeParam === "test" ? modeParam : getMode();
const strictSections = isSuper && mode === "test";
const modeLabel = isSuper ? (mode === "practice" ? "Practice Mode" : "Test Mode") : "";

const userAnswers = new Array(questions.length).fill(null);
const totalSeconds = (testMeta ? testMeta.durationMinutes : 50) * 60;
let submitted = false;
let timerInterval = null;
let noticeTimeout = null;
let currentIndex = 0;

// Sections in the order they appear, with their question ranges and (strict mode) time boundaries.
const sectionOrder = [];
questions.forEach((q) => {
  if (!sectionOrder.includes(q.section)) sectionOrder.push(q.section);
});
const sectionRange = {};
sectionOrder.forEach((sec) => {
  const idxs = questions.map((q, i) => (q.section === sec ? i : -1)).filter((i) => i >= 0);
  sectionRange[sec] = { first: idxs[0], last: idxs[idxs.length - 1], count: idxs.length };
});
const sectionEnds = []; // cumulative end time (seconds from start) of each section
sectionOrder.reduce((acc, sec) => {
  const end = acc + (SECTION_MINUTES[sec] || 0) * 60;
  sectionEnds.push(end);
  return end;
}, 0);

let activeSection = 0; // index into sectionOrder
const startMs = Date.now(); // clocks derive from this, so a throttled/background tab can't drift

function elapsedSeconds() {
  return Math.floor((Date.now() - startMs) / 1000);
}

function sectionIndexAt(elapsed) {
  for (let i = 0; i < sectionEnds.length; i += 1) {
    if (elapsed < sectionEnds[i]) return i;
  }
  return sectionEnds.length - 1;
}

function formatTime(total) {
  const t = Math.max(0, total);
  const mins = Math.floor(t / 60);
  const secs = t % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function sectionTitle(sec) {
  return SECTION_TITLES[sec] || sec;
}

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function imagesHtml(q) {
  return (q.images || [])
    .map((src) => `<img src="${src}" alt="${q.section} question figure" loading="lazy" />`)
    .join("");
}

function showNotice(message) {
  noticeEl.textContent = message;
  noticeEl.classList.remove("hidden");
  clearTimeout(noticeTimeout);
  noticeTimeout = setTimeout(() => noticeEl.classList.add("hidden"), 8000);
}

function updateClocks() {
  const elapsed = elapsedSeconds();
  const totalLeft = totalSeconds - elapsed;
  timerEl.textContent = formatTime(totalLeft);
  timerEl.classList.toggle("urgent", totalLeft <= 60);

  if (strictSections) {
    const sectionLeft = sectionEnds[activeSection] - elapsed;
    sectionTimerEl.textContent = formatTime(sectionLeft);
    sectionTimerEl.classList.toggle("urgent", sectionLeft <= 60);
  }
}

function tick() {
  if (submitted) return;
  const elapsed = elapsedSeconds();
  if (elapsed >= totalSeconds) {
    timerEl.textContent = "00:00";
    submitTest(true);
    return;
  }

  if (strictSections) {
    const idx = sectionIndexAt(elapsed);
    if (idx !== activeSection) {
      const finished = sectionTitle(sectionOrder[activeSection]);
      activeSection = idx;
      currentIndex = sectionRange[sectionOrder[idx]].first;
      showNotice(`Time is up for ${finished}. Moved on to ${sectionTitle(sectionOrder[idx])}.`);
      renderQuestion();
    }
  }
  updateClocks();
}

function startTimer() {
  updateClocks();
  timerInterval = setInterval(tick, 500);
}

// Where the user may move right now. Strict mode: inside the current section only.
// Practice mode and the additional tests: anywhere in the test.
function navBounds() {
  if (strictSections) {
    const r = sectionRange[sectionOrder[activeSection]];
    return { first: r.first, last: r.last, finalStop: activeSection === sectionOrder.length - 1 };
  }
  return { first: 0, last: questions.length - 1, finalStop: true };
}

function renderTabs() {
  // Section tabs: Practice Mode on Super Tests only
  if (!isSuper || strictSections || sectionOrder.length < 2) {
    tabsEl.classList.add("hidden");
    tabsEl.innerHTML = "";
    return;
  }
  const current = questions[currentIndex].section;
  tabsEl.innerHTML = sectionOrder
    .map(
      (sec) =>
        `<button type="button" class="tab-btn ${sec === current ? "active" : ""}" data-section="${sec}">${sectionTitle(sec)} (${sectionRange[sec].count})</button>`
    )
    .join("");
  tabsEl.classList.remove("hidden");
  tabsEl.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentIndex = sectionRange[btn.dataset.section].first;
      renderQuestion();
    });
  });
}

function updateNav() {
  const b = navBounds();
  const sec = questions[currentIndex].section;

  prevBtn.disabled = currentIndex <= b.first;

  if (currentIndex < b.last) {
    nextBtn.textContent = "Next";
    nextBtn.disabled = false;
    navHintEl.textContent = "";
  } else if (b.finalStop) {
    nextBtn.textContent = "Submit Test";
    nextBtn.disabled = false;
    navHintEl.textContent = "";
  } else {
    nextBtn.textContent = "Next";
    nextBtn.disabled = true;
    navHintEl.textContent = `End of ${sectionTitle(sec)}. The next section opens automatically when this section's time runs out.`;
  }
}

function renderQuestion() {
  const q = questions[currentIndex];
  const sec = q.section;
  const range = sectionRange[sec];

  progressEl.textContent = strictSections
    ? `Question ${currentIndex - range.first + 1} of ${range.count} in this section (${currentIndex + 1}/${questions.length} overall)`
    : `Question ${currentIndex + 1} of ${questions.length}`;
  sectionBadgeEl.textContent = sectionTitle(sec);

  if (strictSections) {
    const mins = SECTION_MINUTES[sec];
    bannerEl.textContent = `Section ${activeSection + 1} of ${sectionOrder.length}: ${sectionTitle(sec)} (${mins} min). You can move back within this section only, and the next section opens automatically when its time runs out.`;
    bannerEl.classList.remove("hidden");
    sectionTimerLabel.textContent = `${sectionTitle(sec)} Time Remaining`;
    sectionTimerWrap.classList.remove("hidden");
  } else if (isSuper) {
    bannerEl.textContent = `Practice Mode: one ${testMeta.durationMinutes}-minute clock for the whole test. Move freely between sections and questions.`;
    bannerEl.classList.remove("hidden");
    sectionTimerWrap.classList.add("hidden");
  } else {
    bannerEl.textContent = `Section: ${sectionTitle(sec)}`;
    bannerEl.classList.remove("hidden");
    sectionTimerWrap.classList.add("hidden");
  }
  renderTabs();

  // Verbal passage
  if (q.passage) {
    passageEl.textContent = q.passage;
    passageEl.classList.remove("hidden");
  } else {
    passageEl.classList.add("hidden");
  }

  // Numerical charts / abstract figures
  if (q.images && q.images.length) {
    imagesEl.innerHTML = imagesHtml(q);
    imagesEl.classList.remove("hidden");
  } else {
    imagesEl.innerHTML = "";
    imagesEl.classList.add("hidden");
  }

  promptEl.textContent = q.prompt;

  const isAbstract = sec === "abstract";
  optionsEl.classList.toggle("abstract-options", isAbstract);
  optionsEl.innerHTML = q.options
    .map((opt, idx) => {
      const selectedClass = userAnswers[currentIndex] === idx ? "selected" : "";
      const letter = (q.optionLetters && q.optionLetters[idx]) || String.fromCharCode(65 + idx);
      const label = isAbstract ? `<strong>${letter}</strong>` : `<strong>${letter}.</strong> ${escapeHtml(opt)}`;
      return `<button type="button" class="option-btn ${selectedClass}" data-index="${idx}">${label}</button>`;
    })
    .join("");

  optionsEl.querySelectorAll(".option-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      userAnswers[currentIndex] = Number(btn.dataset.index);
      optionsEl.querySelectorAll(".option-btn").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
    });
  });

  updateNav();
  window.scrollTo({ top: 0 });
}

function submitTest(autoSubmitted = false) {
  if (submitted) return;
  submitted = true;
  if (timerInterval) clearInterval(timerInterval);

  let totalCorrect = 0;
  const sectionBreakdowns = {
    verbal: { correct: 0, total: 0, answered: 0 },
    numerical: { correct: 0, total: 0, answered: 0 },
    abstract: { correct: 0, total: 0, answered: 0 }
  };

  questions.forEach((q, idx) => {
    const chosen = userAnswers[idx];
    const isCorrect = chosen === q.answerIndex;
    if (isCorrect) totalCorrect += 1;
    const sb = sectionBreakdowns[q.section];
    if (sb) {
      sb.total += 1;
      if (chosen !== null) sb.answered += 1;
      if (isCorrect) sb.correct += 1;
    }
  });

  const percentage = questions.length > 0 ? Math.round((totalCorrect / questions.length) * 1000) / 10 : 0;

  recordAttempt({
    testId,
    testTitle: testMeta.title,
    score: totalCorrect,
    totalQuestions: questions.length,
    percentage,
    autoSubmitted,
    mode: isSuper ? mode : null,
    sectionBreakdowns,
    answers: Object.fromEntries(
      questions.map((q, i) => [q.id, userAnswers[i]]).filter(([, a]) => a !== null)
    )
  });

  renderResults(totalCorrect, percentage, autoSubmitted, sectionBreakdowns);
}

function renderResults(totalCorrect, percentage, autoSubmitted, sectionBreakdowns) {
  runnerView.classList.add("hidden");
  resultsView.classList.remove("hidden");

  const sectionLines = ["verbal", "numerical", "abstract"]
    .filter((sec) => sectionBreakdowns[sec].total > 0)
    .map((sec) => {
      const s = sectionBreakdowns[sec];
      const pct = Math.round((s.correct / s.total) * 1000) / 10;
      return `<li><strong>${sectionTitle(sec)}:</strong> ${s.correct}/${s.total} (${pct}%) &middot; ${s.answered} answered</li>`;
    })
    .join("");

  resultsView.innerHTML = `
    <div class="results-summary">
      <span class="badge ${autoSubmitted ? "" : "completed"}">
        ${autoSubmitted ? "Time Expired - Auto Submitted" : "Test Completed"}
      </span>
      <h1 class="page-title" style="margin-top:0.5rem;">${testMeta.title} Results${modeLabel ? ` <span class="card-meta">&middot; ${modeLabel}</span>` : ""}</h1>
      <p style="font-size:1.25rem; margin:0.5rem 0;">
        Score: <strong>${totalCorrect} / ${questions.length}</strong> (${percentage}%)
      </p>
      <ul style="margin-left:1.25rem; color:var(--text-secondary);">
        ${sectionLines}
      </ul>
      <div class="results-actions">
        <button type="button" class="btn btn-primary" id="repeat-btn">Repeat Test</button>
        <a href="index.html" class="btn btn-secondary">Go Back</a>
        <a href="stats.html" class="btn btn-secondary">View Stats</a>
      </div>
    </div>

    <h2 class="group-heading">Answer Review & Corrections</h2>
    <div id="review-container"></div>
  `;

  renderReview(document.getElementById("review-container"), questions, userAnswers);

  document.getElementById("repeat-btn").addEventListener("click", () => window.location.reload());
  window.scrollTo({ top: 0 });
}

if (!testMeta || !questions.length) {
  titleEl.textContent = "Test Not Found";
  promptEl.textContent = "Return to the hub and pick an available test.";
  prevBtn.disabled = true;
  nextBtn.disabled = true;
} else {
  titleEl.textContent = `${testMeta.title} (${testMeta.durationMinutes} mins)${modeLabel ? ` · ${modeLabel}` : ""}`;
  renderQuestion();
  startTimer();

  prevBtn.addEventListener("click", () => {
    const b = navBounds();
    if (currentIndex > b.first) {
      currentIndex -= 1;
      renderQuestion();
    }
  });

  nextBtn.addEventListener("click", () => {
    const b = navBounds();
    if (currentIndex < b.last) {
      currentIndex += 1;
      renderQuestion();
    } else if (b.finalStop) {
      const left = totalSeconds - elapsedSeconds();
      if (left > 0 && !window.confirm(`Submit now? You still have ${formatTime(left)} left.`)) return;
      submitTest(false);
    }
    // last question of an earlier section in Test Mode: button is disabled; the timer moves you on
  });
}
