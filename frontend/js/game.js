const GameState = {
  IDLE: "idle",
  RUNNING: "running",
  PAUSED: "paused",
  CANCELLED: "cancelled",
  GAME_OVER: "game_over",
};

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.player = new Player();
    this.obstacles = new ObstacleManager();
    this.coins = new CoinManager();
    this.rewards = new RewardManager();
    this.state = GameState.IDLE;
    this.score = 0;
    this.coinCount = 0;
    this.distance = 0;
    this.frame = 0;
    this.speed = CONFIG.GAME_SPEED;
    this.usedRevive = false;
    this.animationId = null;
    this.runStartedAt = null;
    this.sessionStartTime = null;
    this.sessionEndTime = null;
    this.lastEndReason = null;
    this.pausedAt = null;
    this.totalPausedMs = 0;
    this.rewardsCollected = {};
  }

  start() {
    this.reset(false);
    this.state = GameState.RUNNING;
    UI.hideStart();
    UI.hideGameOver();
    this.runStartedAt = Date.now();
    this.sessionStartTime = new Date().toISOString();
    this.sessionEndTime = null;
    this.lastEndReason = null;
    this.pausedAt = null;
    this.totalPausedMs = 0;
    Tracker.trackEvent("game_started", this.getTelemetry({ start_time: this.sessionStartTime }));
    this.loop();
  }

  reset(keepReviveState) {
    this.player = new Player();
    this.obstacles.reset();
    this.coins.reset();
    this.rewards.reset();
    this.score = 0;
    this.coinCount = 0;
    this.distance = 0;
    this.frame = 0;
    this.speed = CONFIG.GAME_SPEED;
    this.rewardsCollected = {};
    if (!keepReviveState) {
      this.usedRevive = false;
    }
    UI.updateHud(this.score, this.coinCount, this.distance, this.rewardsCollected);
  }

  getRunTime() {
    if (!this.runStartedAt) {
      return 0;
    }
    const pausedMs = this.pausedAt ? this.totalPausedMs + (Date.now() - this.pausedAt) : this.totalPausedMs;
    return Math.max(0, Math.round(((Date.now() - this.runStartedAt - pausedMs) / 1000) * 10) / 10);
  }

  getRewardsTotal() {
    return Object.values(this.rewardsCollected).reduce((sum, count) => sum + count, 0);
  }

  getTelemetry(extra = {}) {
    return {
      score: this.score,
      coins: this.coinCount,
      lane: this.player?.laneIndex ?? CONFIG.PLAYER_START_LANE,
      run_time: this.getRunTime(),
      game_speed: this.speed,
      distance: this.distance,
      rewards_collected: this.getRewardsTotal(),
      rewards_breakdown: this.rewardsCollected,
      status: this.state,
      ...extra,
    };
  }

  getCurrentSnapshot() {
    const laneNames = ["Left", "Center", "Right"];
    return {
      status: this.state === GameState.RUNNING ? "In Game" : this.state === GameState.PAUSED ? "Paused" : this.state === GameState.CANCELLED ? "Cancelled" : this.state === GameState.GAME_OVER ? "Game Over" : "Waiting",
      score: this.score,
      coins: this.coinCount,
      distance: this.distance,
      rewards: this.getRewardsTotal(),
      rewardLabel: Object.entries(this.rewardsCollected).map(([name, count]) => `${name} x${count}`).join(" | ") || "None",
      run_time: this.getRunTime(),
      lane: laneNames[this.player?.laneIndex ?? CONFIG.PLAYER_START_LANE],
      speed: this.speed,
      revive_available: !this.usedRevive,
      end_reason: this.lastEndReason,
    };
  }

  pause() {
    if (this.state !== GameState.RUNNING) {
      return;
    }

    this.state = GameState.PAUSED;
    this.pausedAt = Date.now();
    cancelAnimationFrame(this.animationId);
    Tracker.trackEvent("game_paused", this.getTelemetry());
  }

  resume() {
    if (this.state !== GameState.PAUSED) {
      return;
    }

    this.totalPausedMs += Date.now() - this.pausedAt;
    this.pausedAt = null;
    this.state = GameState.RUNNING;
    Tracker.trackEvent("game_resumed", this.getTelemetry());
    this.loop();
  }

  togglePause() {
    if (this.state === GameState.RUNNING) {
      this.pause();
      return;
    }

    if (this.state === GameState.PAUSED) {
      this.resume();
    }
  }

  cancelRun() {
    if (this.state !== GameState.RUNNING && this.state !== GameState.PAUSED) {
      return;
    }

    this.state = GameState.CANCELLED;
    this.lastEndReason = "cancelled";
    this.sessionEndTime = new Date().toISOString();
    cancelAnimationFrame(this.animationId);
    Tracker.trackEvent("game_cancelled", this.getTelemetry({
      start_time: this.sessionStartTime,
      end_time: this.sessionEndTime,
      reason: "cancelled",
      game_status: "cancelled",
    }));
    UI.showGameOver(this.score, this.coinCount, false, this.getPostRunReport("Cancelled"));
  }

  restart() {
    Tracker.trackEvent("restart_clicked", this.getTelemetry());
    this.start();
  }

  revive() {
    if (this.usedRevive || this.state !== GameState.GAME_OVER) {
      return;
    }

    this.usedRevive = true;
    this.state = GameState.RUNNING;
    this.obstacles.reset();
    UI.hideGameOver();
    Tracker.trackEvent("revive_used", this.getTelemetry({ revive_count: 1 }));
    this.loop();
  }

  loop() {
    cancelAnimationFrame(this.animationId);

    const tick = () => {
      if (this.state !== GameState.RUNNING) {
        return;
      }

      this.update();
      this.draw();
      this.animationId = requestAnimationFrame(tick);
    };

    tick();
  }

  update() {
    this.frame += 1;
    this.speed = CONFIG.GAME_SPEED + Math.floor(this.frame / 600);
    this.score = Math.floor(this.frame / 4);
    this.distance = Math.floor(this.frame * this.speed * 0.18);

    this.player.update();
    this.obstacles.update(this.speed, this.frame);
    this.coins.update(this.speed);
    this.rewards.update(this.speed);

    const coinResult = collectCoins(this.player, this.coins.items);
    if (coinResult.collected.length > 0) {
      this.coinCount += coinResult.collected.length;
      this.coins.items = coinResult.remaining;
      Tracker.trackEvent("coin_collected", this.getTelemetry({
        count: coinResult.collected.length,
        total_coins: this.coinCount,
      }));
    }

    const rewardResult = collectCoins(this.player, this.rewards.items);
    if (rewardResult.collected.length > 0) {
      this.rewards.items = rewardResult.remaining;
      rewardResult.collected.forEach((reward) => {
        this.rewardsCollected[reward.label] = (this.rewardsCollected[reward.label] || 0) + 1;
        Tracker.trackEvent("reward_collected", this.getTelemetry({
          reward_name: reward.key,
          reward_label: reward.label,
          reward_count: this.rewardsCollected[reward.label],
        }));
      });
    }

    if (checkObstacleCollision(this.player, this.obstacles.items)) {
      Tracker.trackEvent("obstacle_hit", this.getTelemetry({ reason: "obstacle_hit" }));
      this.endGame();
    }

    UI.updateHud(this.score, this.coinCount, this.distance, this.rewardsCollected);
  }

  endGame() {
    this.state = GameState.GAME_OVER;
    cancelAnimationFrame(this.animationId);
    this.lastEndReason = "obstacle_hit";
    this.sessionEndTime = new Date().toISOString();
    const report = this.getPostRunReport("Obstacle Hit");
    Tracker.trackEvent("game_over", this.getTelemetry({
      start_time: this.sessionStartTime,
      end_time: this.sessionEndTime,
      reason: "obstacle_hit",
      game_status: "crashed",
    }));
    UI.showGameOver(this.score, this.coinCount, !this.usedRevive, report);
  }

  getPostRunReport(reasonLabel = "Obstacle Hit") {
    const laneNames = ["Left", "Center", "Right"];
    const runTime = this.getRunTime();
    let tip = "Try holding the center lane until a safe coin path appears.";
    if (this.getRewardsTotal() >= 2) {
      tip = "Strong reward route. Next goal: keep reward collection high while extending distance.";
    } else if (this.coinCount >= 10) {
      tip = "Great coin run. Next goal: keep the same coin pace while reducing risky lane switches.";
    } else if (runTime < 12) {
      tip = "Early crash pattern detected. Focus on one lane and react only when obstacles force it.";
    } else if (this.score > 250) {
      tip = "Strong survival. Push for a personal best by timing jumps before the speed ramp.";
    }

    return {
      run_time: runTime,
      lane: laneNames[this.player?.laneIndex ?? CONFIG.PLAYER_START_LANE],
      reason: reasonLabel,
      distance: this.distance,
      rewards: this.getRewardsTotal(),
      tip,
    };
  }

  draw() {
    this.drawRoad();
    this.coins.draw(this.ctx);
    this.rewards.draw(this.ctx);
    this.obstacles.draw(this.ctx);
    this.player.draw(this.ctx);
  }

  drawRoad() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    ctx.fillStyle = "#8bd3c7";
    ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    ctx.fillStyle = "#f6d48f";
    ctx.beginPath();
    ctx.moveTo(72, 0);
    ctx.lineTo(328, 0);
    ctx.lineTo(386, CONFIG.CANVAS_HEIGHT);
    ctx.lineTo(14, CONFIG.CANVAS_HEIGHT);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(32, 19, 11, 0.28)";
    ctx.lineWidth = 4;
    CONFIG.LANES.forEach((laneX) => {
      ctx.beginPath();
      ctx.moveTo(laneX, 0);
      ctx.lineTo(laneX, CONFIG.CANVAS_HEIGHT);
      ctx.stroke();
    });

    for (let y = -80; y < CONFIG.CANVAS_HEIGHT; y += 90) {
      const offsetY = (y + this.frame * this.speed) % 90;
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.fillRect(196, offsetY, 8, 42);
    }
  }
}
