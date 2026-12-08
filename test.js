import { getTestById, getQuestionsForTest } from "./questions.js";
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
const bannerEl = document.getElementById("section-banner");
const sectionBadgeEl = document.getElementById("section-badge");
const promptEl = document.getElementById("question-prompt");
const optionsEl = document.getElementById("options-list");
const nextBtn = document.getElementById("next-btn");

let currentIndex = 0;
const userAnswers = new Array(questions.length).fill(null);
let secondsLeft = (testMeta ? testMeta.durationMinutes : 50) * 60;
let timerInterval = null;
let submitted = false;

function formatTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function startTimer() {
  timerEl.textContent = formatTime(secondsLeft);
  timerInterval = setInterval(() => {
    if (submitted) return;
    secondsLeft -= 1;
    if (secondsLeft <= 60) {
      timerEl.classList.add("urgent");
    }
    if (secondsLeft <= 0) {
      timerEl.textContent = "00:00";
      submitTest(true);
      return;
    }
    timerEl.textContent = formatTime(secondsLeft);
  }, 1000);
}

function renderQuestion() {
  const q = questions[currentIndex];
  const prevQ = currentIndex > 0 ? questions[currentIndex - 1] : null;

  progressEl.textContent = `Question ${currentIndex + 1} of ${questions.length}`;
  sectionBadgeEl.textContent = `${capitalize(q.section)} Reasoning`;

  if (!prevQ || q.section !== prevQ.section) {
    bannerEl.textContent = `Section: ${capitalize(q.section)} Reasoning`;
    bannerEl.classList.remove("hidden");
  } else {
    bannerEl.classList.add("hidden");
  }

  promptEl.textContent = q.prompt;
  optionsEl.innerHTML = q.options
    .map((opt, idx) => {
      const selectedClass = userAnswers[currentIndex] === idx ? "selected" : "";
      const letter = String.fromCharCode(65 + idx);
      return `
        <button type="button" class="option-btn ${selectedClass}" data-index="${idx}">
          <strong>${letter}.</strong> ${opt}
        </button>
      `;
    })
    .join("");

  optionsEl.querySelectorAll(".option-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const chosen = Number(btn.dataset.index);
      userAnswers[currentIndex] = chosen;
      optionsEl.querySelectorAll(".option-btn").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
    });
  });

  nextBtn.textContent = currentIndex === questions.length - 1 ? "Submit Test" : "Next";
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

    if (sectionBreakdowns[q.section]) {
      sectionBreakdowns[q.section].total += 1;
      if (chosen !== null) sectionBreakdowns[q.section].answered += 1;
      if (isCorrect) sectionBreakdowns[q.section].correct += 1;
    }
  });

  const percentage = questions.length > 0
    ? Math.round((totalCorrect / questions.length) * 1000) / 10
    : 0;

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
      return `<li><strong>${capitalize(sec)}:</strong> ${s.correct}/${s.total} (${pct}%)</li>`;
    })
    .join("");

  const reviewHtml = questions
    .map((q, idx) => {
      const chosen = userAnswers[idx];
      const isCorrect = chosen === q.answerIndex;
      const chosenText = chosen !== null ? q.options[chosen] : "No answer selected";
      const correctText = q.options[q.answerIndex];

      return `
        <div class="review-item ${isCorrect ? "correct" : "incorrect"}">
          <div style="display:flex; justify-content:space-between; gap:0.5rem; margin-bottom:0.35rem;">
            <strong>Q${idx + 1} (${capitalize(q.section)})</strong>
            <span class="badge ${isCorrect ? "completed" : ""}">${isCorrect ? "Correct" : "Incorrect"}</span>
          </div>
          <p style="margin-bottom:0.5rem;">${q.prompt}</p>
          <p class="card-meta"><strong>Your Answer:</strong> ${chosenText}</p>
          <p class="card-meta"><strong>Correct Answer:</strong> ${correctText}</p>
          ${q.explanation ? `<p class="card-meta" style="margin-top:0.3rem;"><strong>Correction Note:</strong> ${q.explanation}</p>` : ""}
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

  document.getElementById("repeat-btn").addEventListener("click", () => {
    window.location.reload();
  });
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
