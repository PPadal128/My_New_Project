const UI = (() => {
  const score = document.querySelector("#score");
  const coins = document.querySelector("#coins");
  const distance = document.querySelector("#distance");
  const rewardHud = document.querySelector("#rewardHud");
  const startOverlay = document.querySelector("#startOverlay");
  const gameOverModal = document.querySelector("#gameOverModal");
  const finalStats = document.querySelector("#finalStats");
  const reviveBtn = document.querySelector("#reviveBtn");
  const postRunReport = document.querySelector("#postRunReport");

  function updateHud(scoreValue, coinValue, distanceValue = 0, rewards = {}) {
    score.textContent = `Score: ${scoreValue}`;
    coins.textContent = `Coins: ${coinValue}`;
    distance.textContent = `Distance: ${distanceValue}m`;
    const rewardText = Object.entries(rewards)
      .filter(([, count]) => count > 0)
      .map(([name, count]) => `${name} x${count}`)
      .join(" | ");
    rewardHud.textContent = `Rewards: ${rewardText || "none"}`;
  }

  function hideStart() {
    startOverlay.classList.add("hidden");
  }

  function showGameOver(scoreValue, coinValue, canRevive, report = null) {
    finalStats.textContent = `Score: ${scoreValue} | Coins: ${coinValue}`;
    if (report) {
      postRunReport.innerHTML = `
        <article><span>Survival</span><strong>${report.run_time}s</strong></article>
        <article><span>Lane</span><strong>${report.lane}</strong></article>
        <article><span>Crash Reason</span><strong>${report.reason}</strong></article>
        <p>${report.tip}</p>
      `;
    } else {
      postRunReport.innerHTML = "";
    }
    reviveBtn.classList.toggle("hidden", !canRevive);
    gameOverModal.classList.remove("hidden");
  }

  function hideGameOver() {
    gameOverModal.classList.add("hidden");
  }

  return { updateHud, hideStart, showGameOver, hideGameOver };
})();
