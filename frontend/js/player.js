class Player {
  constructor() {
    this.width = CONFIG.PLAYER_WIDTH;
    this.height = CONFIG.PLAYER_HEIGHT;
    this.laneIndex = CONFIG.PLAYER_START_LANE;
    this.x = CONFIG.LANES[this.laneIndex] - this.width / 2;
    this.groundY = CONFIG.CANVAS_HEIGHT - 120;
    this.y = this.groundY;
    this.jumpVelocity = 0;
    this.isJumping = false;
    this.isSliding = false;
    this.slideTimer = 0;
  }

  moveLeft() {
    if (this.laneIndex > 0) {
      this.laneIndex -= 1;
      Tracker.trackEvent("lane_changed", { lane: this.laneIndex });
    }
  }

  moveRight() {
    if (this.laneIndex < CONFIG.LANES.length - 1) {
      this.laneIndex += 1;
      Tracker.trackEvent("lane_changed", { lane: this.laneIndex });
    }
  }

  jump() {
    if (!this.isJumping && !this.isSliding) {
      this.isJumping = true;
      this.jumpVelocity = -18;
      Tracker.trackEvent("player_jumped", { lane: this.laneIndex });
    }
  }

  slide() {
    if (!this.isJumping && !this.isSliding) {
      this.isSliding = true;
      this.slideTimer = 36;
      Tracker.trackEvent("player_slid", { lane: this.laneIndex });
    }
  }

  update() {
    const targetX = CONFIG.LANES[this.laneIndex] - this.width / 2;
    this.x += (targetX - this.x) * 0.25;

    if (this.isJumping) {
      this.y += this.jumpVelocity;
      this.jumpVelocity += 0.9;

      if (this.y >= this.groundY) {
        this.y = this.groundY;
        this.isJumping = false;
        this.jumpVelocity = 0;
      }
    }

    if (this.isSliding) {
      this.slideTimer -= 1;
      if (this.slideTimer <= 0) {
        this.isSliding = false;
      }
    }
  }

  getHitbox() {
    const height = this.isSliding ? this.height * 0.55 : this.height;
    const y = this.isSliding ? this.y + this.height * 0.45 : this.y;
    return { x: this.x + 6, y, width: this.width - 12, height };
  }

  draw(ctx) {
    const box = this.getHitbox();
    const cx = box.x + box.width / 2;
    const headY = box.y + 15;
    const bodyY = box.y + box.height * 0.56;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Tail
    ctx.strokeStyle = "#20130b";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(box.x + box.width - 3, bodyY + 8);
    ctx.bezierCurveTo(box.x + box.width + 28, bodyY - 10, box.x + box.width + 18, bodyY - 42, box.x + box.width - 2, bodyY - 30);
    ctx.stroke();
    ctx.strokeStyle = "#8a4a24";
    ctx.lineWidth = 5;
    ctx.stroke();

    // Body
    ctx.fillStyle = "#20130b";
    ctx.beginPath();
    ctx.ellipse(cx, bodyY, box.width * 0.47, box.height * 0.33, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8a4a24";
    ctx.beginPath();
    ctx.ellipse(cx, bodyY, box.width * 0.38, box.height * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();

    // Belly
    ctx.fillStyle = "#f6d48f";
    ctx.beginPath();
    ctx.ellipse(cx, bodyY + 4, box.width * 0.2, box.height * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ears and head
    ctx.fillStyle = "#20130b";
    ctx.beginPath();
    ctx.arc(cx - 20, headY + 4, 12, 0, Math.PI * 2);
    ctx.arc(cx + 20, headY + 4, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8a4a24";
    ctx.beginPath();
    ctx.arc(cx - 20, headY + 4, 8, 0, Math.PI * 2);
    ctx.arc(cx + 20, headY + 4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#20130b";
    ctx.beginPath();
    ctx.arc(cx, headY, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8a4a24";
    ctx.beginPath();
    ctx.arc(cx, headY, 16, 0, Math.PI * 2);
    ctx.fill();

    // Face
    ctx.fillStyle = "#f6d48f";
    ctx.beginPath();
    ctx.ellipse(cx, headY + 7, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#20130b";
    ctx.beginPath();
    ctx.arc(cx - 6, headY - 3, 2.5, 0, Math.PI * 2);
    ctx.arc(cx + 6, headY - 3, 2.5, 0, Math.PI * 2);
    ctx.arc(cx, headY + 7, 2, 0, Math.PI * 2);
    ctx.fill();

    // Legs change shape while sliding for a tiny animation cue.
    ctx.strokeStyle = "#20130b";
    ctx.lineWidth = 7;
    const legY = box.y + box.height - 5;
    ctx.beginPath();
    ctx.moveTo(cx - 10, bodyY + 16);
    ctx.lineTo(cx - (this.isSliding ? 22 : 14), legY);
    ctx.moveTo(cx + 10, bodyY + 16);
    ctx.lineTo(cx + (this.isSliding ? 22 : 14), legY);
    ctx.stroke();
    ctx.restore();
  }
}
