import { getTestById, getQuestionsForTest } from "./questions.js";
import { getAttemptById } from "./storage.js";
import { renderSidebar } from "./hub.js";
import { renderReview } from "./review-ui.js";

renderSidebar("stats");

const titleEl = document.getElementById("review-title");
const subtitleEl = document.getElementById("review-subtitle");
const bodyEl = document.getElementById("review-body");

const attemptId = new URLSearchParams(window.location.search).get("attemptId");
const attempt = attemptId ? getAttemptById(attemptId) : null;

if (!attempt) {
  titleEl.textContent = "Attempt not found";
  bodyEl.innerHTML = `<p class="card-meta">This attempt isn't saved in this browser. Go back to Stats and pick one from the history.</p>`;
} else if (!attempt.answers || !getTestById(attempt.testId)) {
  titleEl.textContent = `${attempt.testTitle} Review`;
  bodyEl.innerHTML = `<p class="card-meta">Answers weren't saved for this attempt (it was taken before review was added), so it can't be reviewed.</p>`;
} else {
  const questions = getQuestionsForTest(attempt.testId);
  const answers = questions.map((q) => (q.id in attempt.answers ? attempt.answers[q.id] : null));
  titleEl.textContent = `${attempt.testTitle} Review`;
  subtitleEl.textContent = `Score ${attempt.score}/${attempt.totalQuestions} (${attempt.percentage}%) · ${new Date(attempt.completedAt).toLocaleString()}`;
  renderReview(bodyEl, questions, answers);
}
