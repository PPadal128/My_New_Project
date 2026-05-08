class CoinManager {
  constructor() {
    this.items = [];
    this.spawnTimer = 30;
  }

  reset() {
    this.items = [];
    this.spawnTimer = 30;
  }

  update(speed) {
    this.spawnTimer -= 1;

    if (this.spawnTimer <= 0) {
      this.spawn();
      this.spawnTimer = 34 + Math.floor(Math.random() * 34);
    }

    this.items.forEach((coin) => {
      coin.y += speed;
    });

    this.items = this.items.filter((coin) => coin.y < CONFIG.CANVAS_HEIGHT + 40);
  }

  spawn() {
    const lane = Math.floor(Math.random() * CONFIG.LANES.length);
    const size = 24;

    this.items.push({
      lane,
      x: CONFIG.LANES[lane] - size / 2,
      y: -size,
      width: size,
      height: size,
    });
  }

  draw(ctx) {
    this.items.forEach((coin) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(coin.x + coin.width / 2, coin.y + coin.height / 2, coin.width / 2, 0, Math.PI * 2);
      ctx.fillStyle = "#ffbf47";
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#20130b";
      ctx.stroke();
      ctx.restore();
    });
  }
}
