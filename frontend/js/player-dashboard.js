const user = Auth.requireAuth();
const welcome = document.querySelector("#dashboardWelcome");
const refreshBtn = document.querySelector("#refreshDashboardBtn");
const logoutBtn = document.querySelector("#logoutBtn");
const playerTitle = document.querySelector("#playerTitle");
const playerSubtitle = document.querySelector("#playerSubtitle");
const playerProfileCard = document.querySelector("#playerProfileCard");
const dashboardCards = document.querySelector("#dashboardCards");
const trendCharts = document.querySelector("#trendCharts");
const playstylePanel = document.querySelector("#playstylePanel");
const engagementPanel = document.querySelector("#engagementPanel");
const distributionPanel = document.querySelector("#distributionPanel");
const insightsPanel = document.querySelector("#insightsPanel");
const predictionPanel = document.querySelector("#predictionPanel");
const descriptivePanel = document.querySelector("#descriptivePanel");
const survivalHistogramPanel = document.querySelector("#survivalHistogramPanel");
const correlationPanel = document.querySelector("#correlationPanel");
const recommendationPanel = document.querySelector("#recommendationPanel");
const sessionHistoryBody = document.querySelector("#sessionHistoryBody");
const leaderboardPanel = document.querySelector("#leaderboardPanel");

if (user) {
  welcome.textContent = `Dashboard: ${user.user_name}`;
}

async function fetchJson(path) {
  const response = await fetch(`${CONFIG.API_BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}

function numberValue(value) {
  return value ?? 0;
}

function lineChart(title, values = [], average = []) {
  const series = values.length ? values : [0];
  const max = Math.max(...series, ...average, 1);
  const min = Math.min(...series, ...average, 0);
  const range = Math.max(max - min, 1);
  const points = series.map((value, index) => {
    const x = series.length === 1 ? 0 : (index / (series.length - 1)) * 100;
    const y = 56 - ((value - min) / range) * 48;
    return `${x},${y}`;
  }).join(" ");
  const avgPoints = average.map((value, index) => {
    const x = average.length === 1 ? 0 : (index / (average.length - 1)) * 100;
    const y = 56 - ((value - min) / range) * 48;
    return `${x},${y}`;
  }).join(" ");

  return `
    <article class="chart-card-lite">
      <span>${title}</span>
      <svg viewBox="0 0 100 60" preserveAspectRatio="none">
        <polyline class="spark-base" points="${points}"></polyline>
        ${avgPoints ? `<polyline class="spark-average" points="${avgPoints}"></polyline>` : ""}
      </svg>
      <small>${series.length} run(s)</small>
    </article>
  `;
}

function barChart(title, values = []) {
  const max = Math.max(...values, 1);
  return `
    <article class="chart-card-lite">
      <span>${title}</span>
      <div class="bar-list">
        ${(values.length ? values : [0]).map((value, index) => `
          <div class="bar-row">
            <em>${index + 1}</em>
            <div><i style="width: ${(value / max) * 100}%"></i></div>
            <strong>${value}</strong>
          </div>
        `).join("")}
      </div>
    </article>
  `;
}

function pieChart(items = []) {
  const filtered = items.filter((item) => item.count > 0);
  const total = filtered.reduce((sum, item) => sum + item.count, 0);
  if (!total) {
    return `<p class="empty-note">No engagement data yet. Play one run first.</p>`;
  }
  const colors = ["#e75829", "#16697a", "#33c79a", "#ffbf47", "#8a4a24"];
  let cursor = 0;
  const slices = filtered.map((item, index) => {
    const start = cursor;
    const size = (item.count / total) * 100;
    cursor += size;
    return `${colors[index % colors.length]} ${start}% ${cursor}%`;
  }).join(", ");
  return `
    <div class="pie-wrap big-pie-wrap">
      <div class="css-pie big-pie" style="background: conic-gradient(${slices})"></div>
      <div class="pie-legend">
        ${filtered.map((item, index) => `<span><i style="background:${colors[index % colors.length]}"></i>${item.label}: ${item.count}</span>`).join("")}
      </div>
    </div>
  `;
}

function miniBars(items = []) {
  if (!items.length) {
    return `<p class="empty-note">No data yet.</p>`;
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

function renderHeader(data) {
  const player = data.player || user;
  const summary = data.summary || {};
  playerTitle.textContent = `${player.user_name || user.user_name}'s Dashboard`;
  playerSubtitle.textContent = `Player ID: ${player.user_id || user.user_id} | Age Group: ${player.age_group || "-"} | Rank: ${summary.rank ? `#${summary.rank}` : "Unranked"}`;
  playerProfileCard.innerHTML = `
    <span>Player Status</span>
    <strong>${summary.total_games ? "Active Runner" : "New Player"}</strong>
    <p>${summary.total_games || 0} total run(s), ${summary.total_distance || 0}m covered, ${summary.total_rewards || 0} reward(s).</p>
  `;
}

function renderCards(summary) {
  const cards = [
    ["Total Sessions", summary.total_games],
    ["Best Score", summary.best_score],
    ["Average Score", summary.avg_score],
    ["Total Coins", summary.total_coins],
    ["Total Distance", `${summary.total_distance || 0}m`],
    ["Best Distance", `${summary.best_distance || 0}m`],
    ["Rewards", summary.total_rewards],
    ["Crashes", summary.total_crashes],
    ["Revive Rate", `${summary.revive_rate || 0}%`],
    ["Favorite Lane", summary.favorite_lane || "-"],
  ];

  dashboardCards.innerHTML = cards.map(([label, value]) => `
    <article>
      <span>${label}</span>
      <strong>${numberValue(value)}</strong>
    </article>
  `).join("");
}

function renderTrends(lab) {
  const trends = lab?.trends || {};
  trendCharts.innerHTML = [
    lineChart("Score Trend", trends.score || [], trends.score_moving_average || []),
    lineChart("Survival Trend", trends.survival || []),
    barChart("Coins Per Session", trends.coins || []),
    barChart("Distance Per Session", trends.distance || []),
  ].join("");
}

function renderPlaystyle(lab) {
  const playstyle = lab?.playstyle || { label: "Unknown", description: "Play a few runs to classify your style." };
  const scores = lab?.scores || {};
  playstylePanel.innerHTML = `
    <div class="playstyle-card big-playstyle">
      <span>Detected Style</span>
      <strong>${playstyle.label}</strong>
      <p>${playstyle.description}</p>
    </div>
    <div class="lab-score-grid">
      <article><span>Improvement</span><strong>${scores.improvement_score || 0}</strong></article>
      <article><span>Stability</span><strong>${scores.stability_score || 0}</strong></article>
      <article><span>Risk Index</span><strong>${scores.risk_index || 0}</strong></article>
      <article><span>Reward Efficiency</span><strong>${scores.reward_efficiency || 0}</strong></article>
    </div>
  `;
}

function renderEngagement(lab) {
  engagementPanel.innerHTML = pieChart(lab?.action_mix || []);
}

function renderDistributions(lab) {
  const distributions = lab?.distributions || {};
  distributionPanel.innerHTML = `
    <div class="distribution-stack">
      <article><h4>Lane Preference</h4>${miniBars(distributions.lanes || [])}</article>
      <article><h4>Crash Reason</h4>${miniBars(distributions.crashes || [])}</article>
      <article><h4>Reward Breakdown</h4>${miniBars(distributions.rewards || [])}</article>
      <article><h4>Session Outcomes</h4>${miniBars(distributions.outcomes || [])}</article>
    </div>
  `;
}

function renderPrediction(lab) {
  const predictive = lab?.predictive || {};
  const cards = [
    ["Predicted Next Score", predictive.next_score_range || "-"],
    ["Expected Survival", predictive.expected_survival || "-"],
    ["Crash Risk", `${predictive.crash_risk_label || "Unknown"} (${predictive.crash_risk_score || 0})`],
    ["Improvement Trend", `${predictive.trend_label || "-"} ${predictive.improvement_percent || 0}%`],
  ];
  predictionPanel.innerHTML = cards.map(([label, value]) => `
    <article>
      <span>${label}</span>
      <strong>${value}</strong>
    </article>
  `).join("");
}

function renderDescriptive(lab) {
  const descriptive = lab?.descriptive || {};
  const cards = [
    ["Median Score", descriptive.median_score || 0],
    ["Score Variance", descriptive.score_variance || 0],
    ["Avg Distance", `${descriptive.avg_distance || 0}m`],
    ["Avg Survival", `${descriptive.avg_survival_time || 0}s`],
    ["Avg Coins / Run", descriptive.avg_coins_per_run || 0],
  ];
  descriptivePanel.innerHTML = cards.map(([label, value]) => `
    <article><span>${label}</span><strong>${value}</strong></article>
  `).join("");
}

function renderHistogram(lab) {
  const histogram = lab?.distributions?.survival_histogram || [];
  survivalHistogramPanel.innerHTML = miniBars(histogram);
}

function heatColor(value) {
  const normalized = Math.max(-1, Math.min(1, value));
  if (normalized >= 0) {
    const alpha = 0.16 + Math.abs(normalized) * 0.58;
    return `rgba(51, 199, 154, ${alpha})`;
  }
  const alpha = 0.16 + Math.abs(normalized) * 0.58;
  return `rgba(231, 88, 41, ${alpha})`;
}

function renderCorrelation(lab) {
  const correlation = lab?.correlation;
  if (!correlation?.labels?.length) {
    correlationPanel.innerHTML = `<p class="empty-note">Not enough run data for correlation yet.</p>`;
    return;
  }
  correlationPanel.innerHTML = `
    <div class="heatmap-grid" style="--heat-size:${correlation.labels.length + 1}">
      <span></span>
      ${correlation.labels.map((label) => `<b>${label}</b>`).join("")}
      ${correlation.labels.map((rowLabel, rowIndex) => `
        <b>${rowLabel}</b>
        ${correlation.matrix[rowIndex].map((value) => `<i style="background:${heatColor(value)}">${value}</i>`).join("")}
      `).join("")}
    </div>
  `;
}

function renderInsights(data) {
  const insights = data.insights || [];
  insightsPanel.innerHTML = insights.length
    ? insights.map((insight) => `<article>${insight}</article>`).join("")
    : `<p class="empty-note">No insight yet. Play one run first.</p>`;
  recommendationPanel.innerHTML = `<p>${data.analytics_lab?.recommendation || "Collect more runs to generate recommendations."}</p>`;
}

function renderHistory(runs = []) {
  if (!runs.length) {
    sessionHistoryBody.innerHTML = `<tr><td colspan="8">No sessions yet. Start your first run.</td></tr>`;
    return;
  }
  sessionHistoryBody.innerHTML = runs.map((run, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${run.game_status || "crashed"}</td>
      <td>${run.score}</td>
      <td>${run.distance || 0}m</td>
      <td>${run.coins}</td>
      <td>${run.rewards || 0}</td>
      <td>${run.duration || 0}s</td>
      <td>${run.end_reason}</td>
    </tr>
  `).join("");
}

function renderLeaderboard(users = []) {
  leaderboardPanel.innerHTML = users.length
    ? users.map((item) => `
      <div class="leader-row ${item.user_id === user.user_id ? "is-current-user" : ""}">
        <span class="rank">#${item.rank || "-"}</span>
        <span><strong>${item.user_name}${item.user_id === user.user_id ? " <em>YOU</em>" : ""}</strong><small>${item.games_started} sessions | ${item.total_coins} coins | ${item.best_distance || 0}m</small></span>
        <b>${item.best_score}</b>
      </div>
    `).join("")
    : `<p class="empty-note">No leaderboard data yet.</p>`;
}

async function loadDashboard() {
  try {
    const data = await fetchJson(`/dashboard/player/${encodeURIComponent(user.user_id)}`);
    renderHeader(data);
    renderCards(data.summary || {});
    renderTrends(data.analytics_lab);
    renderPlaystyle(data.analytics_lab);
    renderEngagement(data.analytics_lab);
    renderDistributions(data.analytics_lab);
    renderPrediction(data.analytics_lab);
    renderDescriptive(data.analytics_lab);
    renderHistogram(data.analytics_lab);
    renderCorrelation(data.analytics_lab);
    renderInsights(data);
    renderHistory(data.recent_runs || []);
    renderLeaderboard(data.leaderboard || []);
  } catch (error) {
    playerSubtitle.textContent = error.message;
  }
}

refreshBtn.addEventListener("click", loadDashboard);
logoutBtn.addEventListener("click", () => {
  Auth.logout();
  window.location.href = "login.html";
});

loadDashboard();
