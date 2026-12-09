// Shared answer-review renderer used by the results screen (test.js) and review.html
import { TEST_CONFIG } from "./questions.js";

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function sectionTitle(sec) {
  return TEST_CONFIG.sectionTitles[sec] || sec;
}

function optionLabel(q, idx) {
  const letter = (q.optionLetters && q.optionLetters[idx]) || String.fromCharCode(65 + idx);
  return q.section === "abstract" ? letter : `${letter}. ${escapeHtml(q.options[idx])}`;
}

function imagesHtml(q) {
  return (q.images || [])
    .map((src) => `<img src="${src}" alt="${q.section} question figure" loading="lazy" />`)
    .join("");
}

// answers: array aligned with `questions` (selected option index or null)
export function renderReview(container, questions, answers) {
  const missedCount = questions.reduce((n, q, i) => n + (answers[i] === q.answerIndex ? 0 : 1), 0);
  let missedOnly = missedCount > 0;

  function draw() {
    const items = questions
      .map((q, idx) => ({ q, idx, chosen: answers[idx] }))
      .filter(({ q, chosen }) => !missedOnly || chosen !== q.answerIndex);

    const body = items.length
      ? items
          .map(({ q, idx, chosen }) => {
            const isCorrect = chosen === q.answerIndex;
            const chosenText = chosen !== null && chosen !== undefined ? optionLabel(q, chosen) : "No answer selected";
            return `
        <div class="review-item ${isCorrect ? "correct" : "incorrect"}">
          <div style="display:flex; justify-content:space-between; gap:0.5rem; margin-bottom:0.35rem;">
            <strong>Q${idx + 1} (${sectionTitle(q.section)})</strong>
            <span class="badge ${isCorrect ? "completed" : ""}">${isCorrect ? "Correct" : chosen === null || chosen === undefined ? "Not answered" : "Incorrect"}</span>
          </div>
          ${q.passage ? `<details class="review-passage"><summary>Show passage</summary><div class="passage-box">${escapeHtml(q.passage)}</div></details>` : ""}
          ${q.images && q.images.length ? `<div class="question-images">${imagesHtml(q)}</div>` : ""}
          <p style="margin-bottom:0.5rem;">${escapeHtml(q.prompt)}</p>
          <p class="card-meta"><strong>Your Answer:</strong> ${chosenText}</p>
          <p class="card-meta"><strong>Correct Answer:</strong> ${optionLabel(q, q.answerIndex)}</p>
          ${q.explanation ? `<p class="card-meta" style="margin-top:0.3rem;"><strong>Correction Note:</strong> ${escapeHtml(q.explanation)}</p>` : ""}
        </div>`;
          })
          .join("")
      : `<p class="card-meta">Nothing missed. Every question was answered correctly.</p>`;

    container.innerHTML = `
      <div class="review-toolbar">
        <button type="button" class="btn ${missedOnly ? "btn-primary" : "btn-secondary"}" data-mode="missed">Missed only (${missedCount})</button>
        <button type="button" class="btn ${missedOnly ? "btn-secondary" : "btn-primary"}" data-mode="all">All questions (${questions.length})</button>
      </div>
      ${body}`;

    container.querySelectorAll(".review-toolbar button").forEach((btn) => {
      btn.addEventListener("click", () => {
        missedOnly = btn.dataset.mode === "missed";
        draw();
      });
    });
  }

  draw();
}
