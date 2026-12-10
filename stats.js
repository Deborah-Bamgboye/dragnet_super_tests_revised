import { TEST_CATALOG } from "./questions.js";
import { getAggregatedStats, getBestScore } from "./storage.js";
import { renderSidebar } from "./hub.js";

renderSidebar("stats");

const stats = getAggregatedStats();
const summaryGrid = document.getElementById("summary-cards");
const bestScoresBody = document.getElementById("best-scores-body");
const recentAttemptsBody = document.getElementById("recent-attempts-body");

const fmtPct = (val) => (val === null || val === undefined ? "—" : `${val}%`);

summaryGrid.innerHTML = `
  <div class="card">
    <span class="card-meta">Total Questions Answered</span>
    <div class="stat-value">${stats.totalQuestionsAnswered}</div>
    <span class="card-meta">Across ${stats.totalAttempts} completed attempts</span>
  </div>
  <div class="card">
    <span class="card-meta">Verbal Reasoning Avg</span>
    <div class="stat-value">${fmtPct(stats.sectionPercentages.verbal)}</div>
    <span class="card-meta">${stats.sectionTotals.verbal.correct}/${stats.sectionTotals.verbal.total} correct</span>
  </div>
  <div class="card">
    <span class="card-meta">Numerical Reasoning Avg</span>
    <div class="stat-value">${fmtPct(stats.sectionPercentages.numerical)}</div>
    <span class="card-meta">${stats.sectionTotals.numerical.correct}/${stats.sectionTotals.numerical.total} correct</span>
  </div>
  <div class="card">
    <span class="card-meta">Abstract Reasoning Avg</span>
    <div class="stat-value">${fmtPct(stats.sectionPercentages.abstract)}</div>
    <span class="card-meta">${stats.sectionTotals.abstract.correct}/${stats.sectionTotals.abstract.total} correct</span>
  </div>
`;

const categoryLabel = {
  "super": "Super Test",
  "additional-numerical": "Additional Numerical",
  "additional-abstract": "Additional Abstract"
};

bestScoresBody.innerHTML = TEST_CATALOG.map((test) => {
  const best = getBestScore(test.testId);
  return `
    <tr>
      <td><strong>${test.title}</strong></td>
      <td>${categoryLabel[test.category] || test.category}</td>
      <td>${test.durationMinutes} mins</td>
      <td>${best ? `${best.score}/${best.totalQuestions}` : "—"}</td>
      <td>${best ? `${best.percentage}%` : "Not attempted"}</td>
    </tr>
  `;
}).join("");

if (!stats.recentAttempts.length) {
  recentAttemptsBody.innerHTML = `
    <tr>
      <td colspan="7" class="card-meta">No test attempts recorded yet.</td>
    </tr>
  `;
} else {
  recentAttemptsBody.innerHTML = stats.recentAttempts
    .map((att) => `
      <tr>
        <td><strong>${att.testTitle}</strong></td>
        <td>${att.score}/${att.totalQuestions}</td>
        <td>${att.percentage}%</td>
        <td>${att.mode === "practice" ? "Practice" : att.mode === "test" ? "Test" : "&mdash;"}</td>
        <td>${att.autoSubmitted ? "Auto-submitted (Time up)" : "Manual submit"}</td>
        <td>${new Date(att.completedAt).toLocaleString()}</td>
        <td>${att.answers ? `<a class="btn btn-secondary" href="review.html?attemptId=${encodeURIComponent(att.id)}">Review</a>` : "<span class=\"card-meta\">Not saved</span>"}</td>
      </tr>
    `)
    .join("");
}
