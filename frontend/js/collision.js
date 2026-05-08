function rectanglesOverlap(a, b) {
  return a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y;
}

function checkObstacleCollision(player, obstacles) {
  const playerBox = player.getHitbox();
  return obstacles.some((obstacle) => rectanglesOverlap(playerBox, obstacle));
}

function collectCoins(player, coins) {
  const playerBox = player.getHitbox();
  const collected = [];
  const remaining = [];

  coins.forEach((coin) => {
    if (rectanglesOverlap(playerBox, coin)) {
      collected.push(coin);
    } else {
      remaining.push(coin);
    }
  });

  return { collected, remaining };
}
