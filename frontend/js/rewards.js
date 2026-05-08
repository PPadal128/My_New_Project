const REWARD_TYPES = [
  { key: "banana", label: "Banana", color: "#ffbf47" },
  { key: "gem", label: "Gem", color: "#33c79a" },
  { key: "key", label: "Key", color: "#f6d48f" },
  { key: "shield", label: "Shield", color: "#16697a" },
];

class RewardManager {
  constructor() {
    this.items = [];
    this.spawnTimer = 160;
  }

  reset() {
    this.items = [];
    this.spawnTimer = 160;
  }

  update(speed) {
    this.spawnTimer -= 1;

    if (this.spawnTimer <= 0) {
      this.spawn();
      this.spawnTimer = 170 + Math.floor(Math.random() * 110);
    }

    this.items.forEach((reward) => {
      reward.y += speed;
      reward.rotation += 0.06;
    });

    this.items = this.items.filter((reward) => reward.y < CONFIG.CANVAS_HEIGHT + 50);
  }

  spawn() {
    const lane = Math.floor(Math.random() * CONFIG.LANES.length);
    const size = 28;
    const type = REWARD_TYPES[Math.floor(Math.random() * REWARD_TYPES.length)];

    this.items.push({
      ...type,
      lane,
      x: CONFIG.LANES[lane] - size / 2,
      y: -size,
      width: size,
      height: size,
      rotation: 0,
    });
  }

  draw(ctx) {
    this.items.forEach((reward) => {
      const cx = reward.x + reward.width / 2;
      const cy = reward.y + reward.height / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(reward.rotation);
      ctx.fillStyle = "#20130b";
      ctx.beginPath();
      ctx.roundRect(-reward.width / 2 - 3, -reward.height / 2 - 3, reward.width + 6, reward.height + 6, 8);
      ctx.fill();
      ctx.fillStyle = reward.color;

      if (reward.key === "gem") {
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(16, 0);
        ctx.lineTo(0, 16);
        ctx.lineTo(-16, 0);
        ctx.closePath();
        ctx.fill();
      } else if (reward.key === "key") {
        ctx.fillRect(-3, -14, 8, 28);
        ctx.beginPath();
        ctx.arc(-3, -11, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(3, 8, 10, 5);
      } else if (reward.key === "shield") {
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(15, -8);
        ctx.lineTo(10, 12);
        ctx.lineTo(0, 18);
        ctx.lineTo(-10, 12);
        ctx.lineTo(-15, -8);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 16, 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }
}
