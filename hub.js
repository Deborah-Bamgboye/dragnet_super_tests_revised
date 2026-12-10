import { TEST_CATALOG, getQuestionsForTest } from "./questions.js";
import { getBestScore, getAttemptCount, getMode, setMode } from "./storage.js";

export function renderSidebar(activeId = "hub") {
  const nav = document.getElementById("sidebar-nav");
  if (!nav) return;

  const superTests = TEST_CATALOG.filter((t) => t.category === "super");
  const addNumTests = TEST_CATALOG.filter((t) => t.category === "additional-numerical");
  const addAbsTests = TEST_CATALOG.filter((t) => t.category === "additional-abstract");

  const linkItem = (href, label, id) => `
    <li>
      <a href="${href}" class="nav-link ${activeId === id ? "active" : ""}">
        <span>${label}</span>
      </a>
    </li>
  `;

  nav.innerHTML = [
    linkItem("index.html", "All Tests Hub", "hub"),
    linkItem("stats.html", "Performance Stats", "stats"),
    `<li class="nav-section-label">Super Tests (50m)</li>`,
    ...superTests.map((t) => linkItem(`test.html?testId=${t.testId}`, t.title, t.testId)),
    `<li class="nav-section-label">Additional Numerical (20m)</li>`,
    ...addNumTests.map((t) => linkItem(`test.html?testId=${t.testId}`, t.title, t.testId)),
    `<li class="nav-section-label">Additional Abstract (20m)</li>`,
    ...addAbsTests.map((t) => linkItem(`test.html?testId=${t.testId}`, t.title, t.testId))
  ].join("");
}

const MODE_DESCRIPTIONS = {
  test: "Test Mode: strict section timers (Verbal 20, Numerical 20, Abstract 10 min). Sections switch automatically, and you can't skip ahead or return to an earlier section.",
  practice: "Practice Mode: one 50-minute clock for the whole test. Move freely between sections and questions."
};

function buildTestCard(test) {
  const questions = getQuestionsForTest(test.testId);
  const best = getBestScore(test.testId);
  const attempts = getAttemptCount(test.testId);

  const statusBadge = best
    ? `<span class="badge completed">Best: ${best.percentage}% (${best.score}/${best.totalQuestions})</span>`
    : `<span class="badge">Not Attempted</span>`;

  return `
    <article class="card">
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.5rem;">
          ${statusBadge}
          <span class="card-meta">${test.durationMinutes} mins</span>
        </div>
        <h3 class="card-title">${test.title}</h3>
        <p class="card-meta" style="margin-top:0.25rem;">${test.description} &middot; ${questions.length} Qs</p>
        <p class="card-meta" style="margin-top:0.2rem;">Attempts: ${attempts}</p>
      </div>
      <a href="test.html?testId=${test.testId}${test.category === "super" ? `&mode=${getMode()}` : ""}" class="btn btn-primary">
        ${attempts > 0 ? "Retake Test" : "Start Test"}
      </a>
    </article>
  `;
}

function renderModeToggle(onChange) {
  const toggle = document.getElementById("mode-toggle");
  const desc = document.getElementById("mode-desc");
  if (!toggle) return;
  const mode = getMode();
  toggle.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === mode);
    btn.setAttribute("aria-pressed", String(btn.dataset.mode === mode));
    btn.onclick = () => {
      setMode(btn.dataset.mode);
      onChange();
    };
  });
  if (desc) desc.textContent = MODE_DESCRIPTIONS[mode];
}

function initHub() {
  const superGrid = document.getElementById("super-tests-grid");
  if (!superGrid) return;

  renderSidebar("hub");

  const numGrid = document.getElementById("additional-numerical-grid");
  const absGrid = document.getElementById("additional-abstract-grid");

  const renderSuperGrid = () => {
    superGrid.innerHTML = TEST_CATALOG
      .filter((t) => t.category === "super")
      .map(buildTestCard)
      .join("");
    renderModeToggle(renderSuperGrid);
  };
  renderSuperGrid();

  if (numGrid) {
    numGrid.innerHTML = TEST_CATALOG
      .filter((t) => t.category === "additional-numerical")
      .map(buildTestCard)
      .join("");
  }

  if (absGrid) {
    absGrid.innerHTML = TEST_CATALOG
      .filter((t) => t.category === "additional-abstract")
      .map(buildTestCard)
      .join("");
  }
}

initHub();
