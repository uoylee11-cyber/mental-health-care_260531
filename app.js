// ── 로컬 저장소 키 ──
const LS_HISTORY = "mindcare_history";   // 자가진단 기록
const LS_JOINED = "mindcare_joined";     // 참여 중인 챌린지

// ───────────────────────────────────────────
//  자가진단 설문 렌더링
// ───────────────────────────────────────────
const quizForm = document.getElementById("quizForm");
const submitBtn = document.getElementById("submitBtn");
const progressText = document.getElementById("progressText");
const answers = {};

function renderQuiz() {
  quizForm.innerHTML = QUESTIONS.map((q, i) => `
    <div class="question" data-qid="${q.id}">
      <p class="question-text"><span class="num">Q${i + 1}.</span>${q.text}</p>
      <div class="options">
        ${OPTIONS.map(opt => `
          <label class="option">
            <input type="radio" name="${q.id}" value="${opt.value}" />
            ${opt.label}
          </label>
        `).join("")}
      </div>
    </div>
  `).join("");

  quizForm.querySelectorAll(".option").forEach(label => {
    label.addEventListener("click", () => {
      const input = label.querySelector("input");
      const qid = input.name;
      answers[qid] = Number(input.value);
      // 같은 문항 내 선택 표시 갱신
      quizForm
        .querySelector(`.question[data-qid="${qid}"]`)
        .querySelectorAll(".option")
        .forEach(o => o.classList.remove("selected"));
      label.classList.add("selected");
      updateProgress();
    });
  });
  updateProgress();
}

function updateProgress() {
  const answered = Object.keys(answers).length;
  progressText.textContent = `${answered} / ${QUESTIONS.length} 응답`;
  const fill = document.getElementById("progressFill");
  if (fill) fill.style.width = `${(answered / QUESTIONS.length) * 100}%`;
  submitBtn.disabled = answered < QUESTIONS.length;
}

// ───────────────────────────────────────────
//  결과 계산 + 솔루션 처방
// ───────────────────────────────────────────
function computeResult() {
  const total = Object.values(answers).reduce((a, b) => a + b, 0);
  const maxScore = QUESTIONS.length * 5;
  const percent = Math.round((total / maxScore) * 100);
  const tier = RESULT_TIERS.find(t => percent >= t.min && percent < t.max) || RESULT_TIERS[0];
  return { percent, tier };
}

function showResult() {
  const { percent, tier } = computeResult();
  saveHistory(percent, tier.level);

  const ringColor =
    tier.tone === "bad" ? "var(--bad)" :
    tier.tone === "mid" ? "var(--mid)" : "var(--good)";

  const resultArea = document.getElementById("resultArea");
  resultArea.className = `card result tone-${tier.tone}`;
  resultArea.innerHTML = `
    <div class="result-top">
      <div class="score-ring" style="--p:${percent}; --ring-color:${ringColor};">
        <div class="inner">${percent}</div>
      </div>
      <div>
        <p class="result-level">${tier.level}</p>
        <p class="result-summary">${tier.summary}</p>
      </div>
    </div>

    <h3 class="solutions-title">💊 지금 당신에게 추천하는 가벼운 솔루션</h3>
    <div class="solution-list">
      ${tier.solutions.map(s => `
        <div class="solution">
          <div class="s-icon">${s.icon}</div>
          <div>
            <h4>${s.title}</h4>
            <p>${s.desc}</p>
          </div>
        </div>
      `).join("")}
    </div>

    ${renderHistory()}

    <div class="result-actions">
      <button type="button" class="btn btn-ghost" id="retryBtn">다시 진단하기</button>
      <a href="#challenges" class="btn btn-primary">챌린지로 기분 전환하기</a>
    </div>
  `;

  document.getElementById("quizArea").classList.add("hidden");
  resultArea.classList.remove("hidden");
  resultArea.scrollIntoView({ behavior: "smooth", block: "start" });

  document.getElementById("retryBtn").addEventListener("click", resetQuiz);
}

function resetQuiz() {
  for (const k in answers) delete answers[k];
  renderQuiz();
  document.getElementById("resultArea").classList.add("hidden");
  document.getElementById("quizArea").classList.remove("hidden");
  document.getElementById("quizArea").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ───────────────────────────────────────────
//  진단 기록 (주기적 점검 추적)
// ───────────────────────────────────────────
function getHistory() {
  try { return JSON.parse(localStorage.getItem(LS_HISTORY)) || []; }
  catch { return []; }
}

function saveHistory(percent, level) {
  const history = getHistory();
  const now = new Date();
  history.push({
    date: now.toISOString(),
    label: `${now.getMonth() + 1}/${now.getDate()}`,
    percent,
    level,
  });
  // 최근 10개만 보관
  localStorage.setItem(LS_HISTORY, JSON.stringify(history.slice(-10)));
}

function renderHistory() {
  const history = getHistory();
  if (history.length < 2) return "";
  const bars = history.map(h => `
    <div class="hist-bar" title="${h.label} · ${h.percent}점">
      <div class="hist-fill" style="height:${Math.max(h.percent, 4)}%"></div>
      <span class="hist-label">${h.label}</span>
    </div>
  `).join("");
  return `
    <h3 class="solutions-title">📈 내 마음 변화 기록</h3>
    <div class="history-chart">${bars}</div>
    <p class="result-summary" style="margin-top:10px;">최근 ${history.length}회의 자가진단 점수예요. 꾸준히 체크하며 변화를 살펴보세요.</p>
  `;
}

function renderLastCheckNote() {
  const history = getHistory();
  const note = document.getElementById("lastCheckNote");
  if (!history.length) {
    note.textContent = "💡 아직 진단 기록이 없어요. 첫 점검을 시작해 보세요!";
    return;
  }
  const last = history[history.length - 1];
  const days = Math.floor((Date.now() - new Date(last.date)) / 86400000);
  const when = days === 0 ? "오늘" : `${days}일 전`;
  note.textContent = `🗓️ 마지막 점검: ${when} · ${last.percent}점 (${last.level}) — 주 1회 점검을 권장해요.`;
}

// ───────────────────────────────────────────
//  챌린지 렌더링 + 참여
// ───────────────────────────────────────────
function getJoined() {
  try { return JSON.parse(localStorage.getItem(LS_JOINED)) || []; }
  catch { return []; }
}

function renderChallenges() {
  const joined = getJoined();
  const grid = document.getElementById("challengeGrid");
  grid.innerHTML = CHALLENGES.map(c => {
    const isJoined = joined.includes(c.id);
    const count = c.participants + (isJoined ? 1 : 0);
    return `
      <div class="card challenge">
        <div class="c-emoji">${c.emoji}</div>
        <h3>${c.title}</h3>
        <p class="c-desc">${c.desc}</p>
        <div class="challenge-meta">
          <span class="chip">${c.duration}</span>
          <span class="participants">👥 ${count}명 참여중</span>
        </div>
        <button type="button" class="join-btn ${isJoined ? "joined" : ""}" data-cid="${c.id}">
          ${isJoined ? "✓ 참여중" : "참여하기"}
        </button>
      </div>
    `;
  }).join("");

  grid.querySelectorAll(".join-btn").forEach(btn => {
    btn.addEventListener("click", () => toggleJoin(btn.dataset.cid));
  });
}

function toggleJoin(id) {
  let joined = getJoined();
  joined = joined.includes(id) ? joined.filter(x => x !== id) : [...joined, id];
  localStorage.setItem(LS_JOINED, JSON.stringify(joined));
  renderChallenges();
}

// ───────────────────────────────────────────
//  스크롤 등장 애니메이션
// ───────────────────────────────────────────
function initReveal() {
  const items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    items.forEach(el => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    });
  }, { threshold: 0.15 });
  items.forEach(el => io.observe(el));
}

// ───────────────────────────────────────────
//  지표 숫자 카운트업
// ───────────────────────────────────────────
function initCounters() {
  const nums = document.querySelectorAll(".stat strong[data-count]");
  if (!("IntersectionObserver" in window)) {
    nums.forEach(el => (el.textContent = el.dataset.count));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const target = Number(el.dataset.count);
      const dur = 1400, t0 = performance.now();
      const tick = (now) => {
        const p = Math.min((now - t0) / dur, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased).toLocaleString();
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      io.unobserve(el);
    });
  }, { threshold: 0.5 });
  nums.forEach(el => io.observe(el));
}

// ───────────────────────────────────────────
//  초기화
// ───────────────────────────────────────────
submitBtn.addEventListener("click", showResult);
renderQuiz();
renderChallenges();
renderLastCheckNote();
initReveal();
initCounters();
