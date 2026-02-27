// 3D Football Break & Reassemble Background
const canvas = document.getElementById("bg-football");
const ctx = canvas.getContext("2d");

let pieces = [];
let center = { x: 0, y: 0 };
let radius = 120;
let time = 0;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  center = { x: canvas.width / 2, y: canvas.height / 2 };
}
resize();
window.addEventListener("resize", resize);

// Create ball pieces
for (let i = 0; i < 60; i++) {
  pieces.push({
    angle: Math.random() * Math.PI * 2,
    dist: radius,
    speed: 0.02 + Math.random() * 0.02,
    size: 4 + Math.random() * 6,
    offset: Math.random() * 100
  });
}

function drawBall(x, y, size, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // white panels
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.fill();

  // black pentagon illusion
  ctx.fillStyle = "#111";
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.6);
  ctx.lineTo(size * 0.50, -size * 0.2);
  ctx.lineTo(size * 0.30, size * 0.5);
  ctx.lineTo(-size * 0.30, size * 0.5);
  ctx.lineTo(-size * 0.50, -size * 0.2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function animate() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  time += 0.01;

  pieces.forEach(p => {
    const explode = Math.sin(time + p.offset) * 80; // spread
    const dist = radius + explode;

    const x = center.x + Math.cos(p.angle + time) * dist;
    const y = center.y + Math.sin(p.angle + time) * dist;

    drawBall(x, y, p.size, time);
  });

  requestAnimationFrame(animate);
}
animate();