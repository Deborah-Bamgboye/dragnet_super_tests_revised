import { TEST_CONFIG, getTestById, getQuestionsForTest } from "./questions.js";
import { recordAttempt } from "./storage.js";
import { renderSidebar } from "./hub.js";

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
const paceEl = document.getElementById("pace-display");
const bannerEl = document.getElementById("section-banner");
const sectionBadgeEl = document.getElementById("section-badge");
const passageEl = document.getElementById("passage-box");
const imagesEl = document.getElementById("question-images");
const promptEl = document.getElementById("question-prompt");
const optionsEl = document.getElementById("options-list");
const nextBtn = document.getElementById("next-btn");

const SECTION_TITLES = TEST_CONFIG.sectionTitles;
const isSuper = testMeta && testMeta.category === "super";

let currentIndex = 0;
const userAnswers = new Array(questions.length).fill(null);
const totalSeconds = (testMeta ? testMeta.durationMinutes : 50) * 60;
let secondsLeft = totalSeconds;
let sectionStartLeft = totalSeconds; // timer value when the current section began
let timerInterval = null;
let submitted = false;

function formatTime(total) {
  const mins = Math.floor(total / 60);
  const secs = total % 60;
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

function updatePace() {
  if (!isSuper) {
    paceEl.textContent = "";
    return;
  }
  const q = questions[currentIndex];
  if (!q) return;
  const paceSecs = (TEST_CONFIG.sectionPaceMinutes[q.section] || 0) * 60;
  const spent = sectionStartLeft - secondsLeft;
  paceEl.textContent = `${sectionTitle(q.section)} pace: ${formatTime(spent)} / ${formatTime(paceSecs)}`;
  paceEl.classList.toggle("over-pace", spent > paceSecs);
}

function startTimer() {
  timerEl.textContent = formatTime(secondsLeft);
  timerInterval = setInterval(() => {
    if (submitted) return;
    secondsLeft -= 1;
    if (secondsLeft <= 60) timerEl.classList.add("urgent");
    if (secondsLeft <= 0) {
      timerEl.textContent = "00:00";
      submitTest(true);
      return;
    }
    timerEl.textContent = formatTime(secondsLeft);
    updatePace();
  }, 1000);
}

function renderQuestion() {
  const q = questions[currentIndex];
  const prevQ = currentIndex > 0 ? questions[currentIndex - 1] : null;
  const newSection = !prevQ || q.section !== prevQ.section;

  progressEl.textContent = `Question ${currentIndex + 1} of ${questions.length}`;
  sectionBadgeEl.textContent = sectionTitle(q.section);

  if (newSection) {
    sectionStartLeft = secondsLeft;
    const pace = TEST_CONFIG.sectionPaceMinutes[q.section];
    bannerEl.textContent = isSuper
      ? `Section: ${sectionTitle(q.section)} (suggested pace: ${pace} min)`
      : `Section: ${sectionTitle(q.section)}`;
    bannerEl.classList.remove("hidden");
  } else {
    bannerEl.classList.add("hidden");
  }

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

  const isAbstract = q.section === "abstract";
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

  nextBtn.textContent = currentIndex === questions.length - 1 ? "Submit Test" : "Next";
  updatePace();
  window.scrollTo({ top: 0 });
}

function optionLabel(q, idx) {
  const letter = (q.optionLetters && q.optionLetters[idx]) || String.fromCharCode(65 + idx);
  return q.section === "abstract" ? letter : `${letter}. ${escapeHtml(q.options[idx])}`;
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
    sectionBreakdowns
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

  const reviewHtml = questions
    .map((q, idx) => {
      const chosen = userAnswers[idx];
      const isCorrect = chosen === q.answerIndex;
      const chosenText = chosen !== null ? optionLabel(q, chosen) : "No answer selected";
      const correctText = optionLabel(q, q.answerIndex);

      return `
        <div class="review-item ${isCorrect ? "correct" : "incorrect"}">
          <div style="display:flex; justify-content:space-between; gap:0.5rem; margin-bottom:0.35rem;">
            <strong>Q${idx + 1} (${sectionTitle(q.section)})</strong>
            <span class="badge ${isCorrect ? "completed" : ""}">${isCorrect ? "Correct" : "Incorrect"}</span>
          </div>
          ${q.passage ? `<details class="review-passage"><summary>Show passage</summary><div class="passage-box">${escapeHtml(q.passage)}</div></details>` : ""}
          ${q.images && q.images.length ? `<div class="question-images">${imagesHtml(q)}</div>` : ""}
          <p style="margin-bottom:0.5rem;">${escapeHtml(q.prompt)}</p>
          <p class="card-meta"><strong>Your Answer:</strong> ${chosenText}</p>
          <p class="card-meta"><strong>Correct Answer:</strong> ${correctText}</p>
          ${q.explanation ? `<p class="card-meta" style="margin-top:0.3rem;"><strong>Correction Note:</strong> ${escapeHtml(q.explanation)}</p>` : ""}
        </div>
      `;
    })
    .join("");

  resultsView.innerHTML = `
    <div class="results-summary">
      <span class="badge ${autoSubmitted ? "" : "completed"}">
        ${autoSubmitted ? "Time Expired - Auto Submitted" : "Test Completed"}
      </span>
      <h1 class="page-title" style="margin-top:0.5rem;">${testMeta.title} Results</h1>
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
    ${reviewHtml}
  `;

  document.getElementById("repeat-btn").addEventListener("click", () => window.location.reload());
  window.scrollTo({ top: 0 });
}

if (!testMeta || !questions.length) {
  titleEl.textContent = "Test Not Found";
  promptEl.textContent = "Return to the hub and pick an available test.";
  nextBtn.disabled = true;
} else {
  titleEl.textContent = `${testMeta.title} (${testMeta.durationMinutes} mins)`;
  renderQuestion();
  startTimer();

  nextBtn.addEventListener("click", () => {
    if (currentIndex < questions.length - 1) {
      currentIndex += 1;
      renderQuestion();
    } else {
      submitTest(false);
    }
  });
}
