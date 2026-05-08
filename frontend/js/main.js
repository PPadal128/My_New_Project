const currentAccount = Auth.requireAuth();
const canvas = document.querySelector("#gameCanvas");
const playerForm = document.querySelector("#playerForm");
const playerName = document.querySelector("#playerName");
const playerAge = document.querySelector("#playerAge");
const portalWelcome = document.querySelector("#portalWelcome");
const logoutBtn = document.querySelector("#logoutBtn");
const pauseResumeBtn = document.querySelector("#pauseResumeBtn");
const cancelRunBtn = document.querySelector("#cancelRunBtn");
const exitBtn = document.querySelector("#exitBtn");
const viewDashboardBtn = document.querySelector("#viewDashboardBtn");
const dashboardPlayerTitle = document.querySelector("#dashboardPlayerTitle");
const liveStatusText = document.querySelector("#liveStatusText");
const playerMeta = document.querySelector("#playerMeta");
const panelCards = document.querySelector("#panelCards");
const currentRunGrid = document.querySelector("#currentRunGrid");
const panelInsights = document.querySelector("#panelInsights");
const analyticsLab = document.querySelector("#analyticsLab");
const panelLeaderboard = document.querySelector("#panelLeaderboard");
const panelEvents = document.querySelector("#panelEvents");
const recentRuns = document.querySelector("#recentRuns");
const activeUserLabel = document.querySelector("#activeUserLabel");
const refreshPanelBtn = document.querySelector("#refreshPanelBtn");
const game = new Game(canvas);
let refreshTimer = null;

if (currentAccount) {
  Tracker.setCurrentUser(currentAccount);
  playerName.value = currentAccount.user_name || "";
  playerAge.value = currentAccount.age_group || "";
  portalWelcome.textContent = `Player Portal: ${currentAccount.user_name}`;
}

Tracker.trackEvent("game_loaded", {
  width: window.innerWidth,
  height: window.innerHeight,
});

async function fetchDashboard(path) {
  const response = await fetch(`${CONFIG.API_BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error(`Dashboard request failed: ${response.status}`);
  }
  return response.json();
}

function renderPanelCards(summary = {}) {
  const cards = [
    ["Runs Played", summary.total_games || 0],
    ["Best Score", summary.best_score || 0],
    ["Coins", summary.total_coins || 0],
    ["Distance", summary.total_distance || 0],
    ["Rewards", summary.total_rewards || 0],
    ["Best Distance", summary.best_distance || 0],
  ];

  panelCards.innerHTML = cards
    .map(([label, value]) => `<article><span>${label}</span><strong>${value}</strong></article>`)
    .join("");
}

function updatePauseButton() {
  const isActive = game.state === GameState.RUNNING || game.state === GameState.PAUSED;
  pauseResumeBtn.disabled = !isActive;
  cancelRunBtn.disabled = !isActive;
  pauseResumeBtn.textContent = game.state === GameState.PAUSED ? "Resume" : "Pause";
}

function renderCurrentSnapshot() {
  const snapshot = game.getCurrentSnapshot();
  liveStatusText.textContent = snapshot.status;
  updatePauseButton();
  currentRunGrid.innerHTML = [
    ["Current Score", snapshot.score],
    ["Run Coins", snapshot.coins],
    ["Time Survived", `${snapshot.run_time}s`],
    ["Distance", `${snapshot.distance}m`],
    ["Current Lane", snapshot.lane],
    ["Rewards", snapshot.rewardLabel],
    ["Speed", `${snapshot.speed}x`],
    ["Revive", snapshot.revive_available ? "Available" : "Used"],
  ]
    .map(([label, value]) => `<article><span>${label}</span><strong>${value}</strong></article>`)
    .join("");
}

function renderPlayerHeader(player, summary) {
  const user = Tracker.getUser();
  const displayName = player?.user_name || user?.user_name || "Current Player";
  const ageGroup = player?.age_group || user?.age_group || "-";
  const rank = summary?.rank ? `#${summary.rank}` : "Unranked";
  const lastUpdated = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  dashboardPlayerTitle.textContent = displayName;
  activeUserLabel.innerHTML = `<strong>Player:</strong> ${displayName}`;
  playerMeta.innerHTML = `
    <span>Age Group: ${ageGroup || "-"}</span>
    <span>Rank: ${rank}</span>
    <span>Session: ${Tracker.sessionId.slice(0, 8)}</span>
    <span>Last Updated: ${lastUpdated}</span>
  `;
}

function renderLeaderboard(users = []) {
  const currentUser = Tracker.getUser();
  if (!users.length) {
    panelLeaderboard.innerHTML = `<p>Play once to create user data.</p>`;
    return;
  }

  panelLeaderboard.innerHTML = users.slice(0, 5)
    .map((user) => {
      const isCurrentUser = currentUser?.user_id === user.user_id;
      return `
        <div class="leader-row ${isCurrentUser ? "is-current-user" : ""}">
          <span class="rank">#${user.rank || "-"}</span>
          <span>
            <strong>${user.user_name} ${isCurrentUser ? `<em>YOU</em>` : ""}</strong>
            <small>${user.games_started} run(s) | ${user.total_coins} coin(s)</small>
          </span>
          <b>${user.best_score}</b>
        </div>
      `;
    })
    .join("");
}

function renderActionSummary(actionSummary) {
  if (!actionSummary) {
    panelEvents.innerHTML = `<p>Readable action stats will appear after playing.</p>`;
    return;
  }

  const sections = [
    ["Movement", actionSummary.movement || []],
    ["Survival", actionSummary.survival || []],
    ["Rewards", actionSummary.rewards || []],
  ];

  panelEvents.innerHTML = sections
    .map(([title, items]) => `
      <div class="event-group">
        <h4>${title}</h4>
        ${items.map((item) => `
          <div class="event-row">
            <span>${item.label}</span>
            <strong>${item.count}</strong>
          </div>
        `).join("")}
      </div>
    `)
    .join("");
}

function sparkline(values = [], movingAverage = []) {
  const series = values.length ? values : [0];
  const max = Math.max(...series, 1);
  const min = Math.min(...series, 0);
  const range = Math.max(max - min, 1);
  const points = series.map((value, index) => {
    const x = series.length === 1 ? 0 : (index / (series.length - 1)) * 100;
    const y = 44 - ((value - min) / range) * 38;
    return `${x},${y}`;
  }).join(" ");
  const avgPoints = movingAverage.map((value, index) => {
    const x = movingAverage.length === 1 ? 0 : (index / (movingAverage.length - 1)) * 100;
    const y = 44 - ((value - min) / range) * 38;
    return `${x},${y}`;
  }).join(" ");

  return `
    <svg viewBox="0 0 100 48" preserveAspectRatio="none" aria-hidden="true">
      <polyline class="spark-base" points="${points}"></polyline>
      ${avgPoints ? `<polyline class="spark-average" points="${avgPoints}"></polyline>` : ""}
    </svg>
  `;
}

function miniBars(items = []) {
  if (!items.length) {
    return `<p>Not enough data yet.</p>`;
  }
  const max = Math.max(...items.map((item) => item.count), 1);
  return items.map((item) => `
    <div class="mini-bar-row">
      <span>${item.label}</span>
      <div><i style="width: ${(item.count / max) * 100}%"></i></div>
      <strong>${item.count}</strong>
    </div>
  `).join("");
}

function actionPie(items = []) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  if (!total) {
    return `<p>Not enough action data yet.</p>`;
  }
  const colors = ["#e75829", "#16697a", "#33c79a", "#ffbf47"];
  let cursor = 0;
  const slices = items.map((item, index) => {
    const start = cursor;
    const size = (item.count / total) * 100;
    cursor += size;
    return `${colors[index % colors.length]} ${start}% ${cursor}%`;
  }).join(", ");
  return `
    <div class="pie-wrap">
      <div class="css-pie" style="background: conic-gradient(${slices})"></div>
      <div class="pie-legend">
        ${items.map((item, index) => `<span><i style="background:${colors[index % colors.length]}"></i>${item.label}: ${item.count}</span>`).join("")}
      </div>
    </div>
  `;
}

function renderAnalyticsLab(lab) {
  if (!lab) {
    analyticsLab.innerHTML = `<p>Complete a few runs to unlock trend analysis.</p>`;
    return;
  }

  const scores = lab.scores || {};
  const trends = lab.trends || {};
  const distributions = lab.distributions || {};
  const playstyle = lab.playstyle || { label: "Unknown", description: "Play more runs to classify style." };

  analyticsLab.innerHTML = `
    <div class="playstyle-card">
      <span>Detected Playstyle</span>
      <strong>${playstyle.label}</strong>
      <p>${playstyle.description}</p>
    </div>
    <div class="lab-score-grid">
      <article><span>Improvement</span><strong>${scores.improvement_score || 0}</strong></article>
      <article><span>Stability</span><strong>${scores.stability_score || 0}</strong></article>
      <article><span>Risk Index</span><strong>${scores.risk_index || 0}</strong></article>
      <article><span>Reward Efficiency</span><strong>${scores.reward_efficiency || 0}</strong></article>
    </div>
    <div class="trend-card">
      <span>Score Trend + Moving Average</span>
      ${sparkline(trends.score || [], trends.score_moving_average || [])}
    </div>
    <div class="lab-split">
      <article>
        <h4>Lane Preference</h4>
        ${miniBars(distributions.lanes || [])}
      </article>
      <article>
        <h4>Crash Analysis</h4>
        ${miniBars(distributions.crashes || [])}
      </article>
      <article>
        <h4>Reward Breakdown</h4>
        ${miniBars(distributions.rewards || [])}
      </article>
    </div>
    <div class="pie-card">
      <span>Action Engagement</span>
      ${actionPie(lab.action_mix || [])}
    </div>
    <div class="recommendation-card">
      <span>Developer Recommendation</span>
      <p>${lab.recommendation || "Collect more runs to generate balancing advice."}</p>
    </div>
  `;
}

function renderInsights(insights = []) {
  if (!insights.length) {
    panelInsights.innerHTML = `<p>Start a run to generate smart insights.</p>`;
    return;
  }

  panelInsights.innerHTML = insights
    .map((insight) => `<article>${insight}</article>`)
    .join("");
}

function renderRecentRuns(runs = []) {
  if (!runs.length) {
    recentRuns.innerHTML = `<p>No completed runs yet.</p>`;
    return;
  }

  recentRuns.innerHTML = runs
    .map((run, index) => `
      <div class="run-row">
        <span>Run ${index + 1}</span>
        <strong>Score ${run.score}</strong>
        <small>${run.coins} coins | ${run.distance || 0}m | ${run.rewards || 0} rewards | ${run.duration || 0}s | ${run.game_status || run.end_reason}</small>
      </div>
    `)
    .join("");
}

async function refreshGamePanel() {
  const user = Tracker.getUser();
  renderCurrentSnapshot();

  if (!user) {
    renderPlayerHeader(null, null);
    renderPanelCards({});
    panelLeaderboard.innerHTML = `<p>No player selected yet. Enter a name and press Start Game.</p>`;
    panelEvents.innerHTML = `<p>Action summary will appear after a player starts running.</p>`;
    panelInsights.innerHTML = `<p>Start a run to generate smart insights.</p>`;
    analyticsLab.innerHTML = `<p>Complete a few runs to unlock trend analysis.</p>`;
    recentRuns.innerHTML = `<p>No completed runs yet.</p>`;
    return;
  }

  try {
    const [playerDashboard, userData] = await Promise.all([
      fetchDashboard(`/dashboard/player/${encodeURIComponent(user.user_id)}`),
      fetchDashboard("/dashboard/users"),
    ]);

    renderPlayerHeader(playerDashboard.player, playerDashboard.summary);
    renderPanelCards(playerDashboard.summary);
    renderInsights(playerDashboard.insights);
    renderAnalyticsLab(playerDashboard.analytics_lab);
    renderLeaderboard(playerDashboard.leaderboard || userData.users || []);
    renderActionSummary(playerDashboard.action_summary);
    renderRecentRuns(playerDashboard.recent_runs);
  } catch (error) {
    panelLeaderboard.innerHTML = `<p>Backend offline. Start FastAPI to show live stats.</p>`;
    panelEvents.innerHTML = `<p>${error.message}</p>`;
    console.warn(error);
  }
}

function scheduleDashboardRefresh(delay = 450) {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refreshGamePanel, delay);
}

playerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const user = Tracker.getUser();
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  Tracker.trackEvent("user_identified", user).then(() => scheduleDashboardRefresh(100));
  game.start();
  updatePauseButton();
});

document.querySelector("#restartBtn").addEventListener("click", () => {
  game.restart();
  updatePauseButton();
});
document.querySelector("#reviveBtn").addEventListener("click", () => {
  Tracker.trackEvent("revive_clicked", game.getTelemetry()).then(() => scheduleDashboardRefresh(100));
  game.revive();
  updatePauseButton();
});
pauseResumeBtn.addEventListener("click", () => {
  game.togglePause();
  updatePauseButton();
  scheduleDashboardRefresh(100);
});
cancelRunBtn.addEventListener("click", () => {
  game.cancelRun();
  updatePauseButton();
  scheduleDashboardRefresh(100);
});
exitBtn.addEventListener("click", () => {
  if (game.state === GameState.RUNNING || game.state === GameState.PAUSED) {
    game.cancelRun();
  }
  window.location.href = "login.html";
});
viewDashboardBtn.addEventListener("click", () => {
  refreshGamePanel();
});
refreshPanelBtn.addEventListener("click", refreshGamePanel);
logoutBtn.addEventListener("click", () => {
  Auth.logout();
  window.location.href = "login.html";
});

window.addEventListener("roshine:stats-changed", () => scheduleDashboardRefresh());
setInterval(renderCurrentSnapshot, 500);

window.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() === "p") {
    game.togglePause();
    updatePauseButton();
    return;
  }

  if (game.state !== GameState.RUNNING) {
    return;
  }

  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") game.player.moveLeft();
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") game.player.moveRight();
  if (event.key === "ArrowUp" || event.key === " ") game.player.jump();
  if (event.key === "ArrowDown" || event.key.toLowerCase() === "s") game.player.slide();
});

let touchStartX = 0;
let touchStartY = 0;

canvas.addEventListener("touchstart", (event) => {
  const touch = event.changedTouches[0];
  touchStartX = touch.clientX;
  touchStartY = touch.clientY;
}, { passive: true });

canvas.addEventListener("touchend", (event) => {
  if (game.state !== GameState.RUNNING) {
    return;
  }

  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStartX;
  const dy = touch.clientY - touchStartY;

  if (Math.abs(dx) > Math.abs(dy)) {
    if (dx > 24) game.player.moveRight();
    if (dx < -24) game.player.moveLeft();
  } else {
    if (dy < -24) game.player.jump();
    if (dy > 24) game.player.slide();
  }
}, { passive: true });

game.draw();
refreshGamePanel();
updatePauseButton();
