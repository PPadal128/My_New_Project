const API_BASE_URL = "http://localhost:8017";
const cards = document.querySelector("#cards");
const usersTable = document.querySelector("#usersTable");
const userFilter = document.querySelector("#userFilter");
let eventsChart = null;
let users = [];

const cardLabels = {
  total_games: "Total Games",
  total_coins: "Total Coins",
  best_score: "Best Score",
  avg_score: "Avg Score",
  total_revives: "Revives Used",
  game_over_count: "Game Overs",
};

async function fetchJson(path) {
  const response = await fetch(`${API_BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}

function renderCards(summary) {
  cards.innerHTML = Object.entries(cardLabels)
    .map(([key, label]) => `
      <article class="card">
        <span>${label}</span>
        <strong>${summary[key] ?? 0}</strong>
      </article>
    `)
    .join("");
}

function renderChart(events) {
  const ctx = document.querySelector("#eventsChart");
  if (eventsChart) {
    eventsChart.destroy();
  }

  eventsChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: events.map((item) => item.event_name),
      datasets: [{
        label: "Event Count",
        data: events.map((item) => item.count),
        backgroundColor: "#e75829",
        borderColor: "#20130b",
        borderWidth: 2,
      }],
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
    },
  });
}

function renderUserFilter() {
  const currentValue = userFilter.value;
  userFilter.innerHTML = `<option value="">All users</option>` + users
    .map((user) => `<option value="${user.user_id}">${user.user_name}</option>`)
    .join("");
  userFilter.value = currentValue;
}

function renderUsersTable() {
  if (!users.length) {
    usersTable.innerHTML = `<tr><td colspan="6">No player data yet. Play the game once with a player name.</td></tr>`;
    return;
  }

  usersTable.innerHTML = users
    .map((user) => `
      <tr>
        <td>
          <strong>${user.user_name}</strong>
          <small>${user.age_group} | ${user.session_count} session(s)</small>
        </td>
        <td>${user.games_started}</td>
        <td>${user.best_score}</td>
        <td>${user.total_coins}</td>
        <td>${user.revives}</td>
        <td>${user.revive_rate}%</td>
      </tr>
    `)
    .join("");
}

async function refreshDashboard() {
  const selectedUser = userFilter.value;
  const suffix = selectedUser ? `?user_id=${encodeURIComponent(selectedUser)}` : "";
  const [summary, eventData, userData] = await Promise.all([
    fetchJson(`/dashboard/summary${suffix}`),
    fetchJson(`/dashboard/events${suffix}`),
    fetchJson("/dashboard/users"),
  ]);

  users = userData.users;
  renderCards(summary);
  renderChart(eventData.events);
  renderUserFilter();
  renderUsersTable();
}

async function init() {
  try {
    await refreshDashboard();
    userFilter.addEventListener("change", refreshDashboard);
  } catch (error) {
    cards.innerHTML = `<article class="card"><span>Status</span><strong>Backend offline</strong></article>`;
    usersTable.innerHTML = `<tr><td colspan="6">Could not load dashboard data.</td></tr>`;
    console.error(error);
  }
}

init();
