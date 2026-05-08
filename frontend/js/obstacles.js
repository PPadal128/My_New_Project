class ObstacleManager {
  constructor() {
    this.items = [];
    this.spawnTimer = 0;
  }

  reset() {
    this.items = [];
    this.spawnTimer = 0;
  }

  update(speed, frame) {
    this.spawnTimer -= 1;

    if (this.spawnTimer <= 0) {
      this.spawn(frame);
      this.spawnTimer = Math.max(42, 92 - Math.floor(frame / 420));
    }

    this.items.forEach((item) => {
      item.y += speed;
    });

    this.items = this.items.filter((item) => item.y < CONFIG.CANVAS_HEIGHT + 80);
  }

  spawn(frame) {
    const lane = Math.floor(Math.random() * CONFIG.LANES.length);
    const type = frame % 5 === 0 ? "wide_block" : "block";
    const width = type === "wide_block" ? 62 : 52;
    const height = type === "wide_block" ? 42 : 58;

    this.items.push({
      type,
      lane,
      x: CONFIG.LANES[lane] - width / 2,
      y: -height,
      width,
      height,
    });
  }

  draw(ctx) {
    this.items.forEach((item) => {
      ctx.save();
      ctx.fillStyle = "#20130b";
      ctx.fillRect(item.x - 4, item.y - 4, item.width + 8, item.height + 8);
      ctx.fillStyle = "#16697a";
      ctx.fillRect(item.x, item.y, item.width, item.height);
      ctx.restore();
    });
  }
}
