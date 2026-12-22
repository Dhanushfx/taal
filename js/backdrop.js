/* backdrop.js
   The moving field behind everything: a grid of tiny keys on a flat canvas.
   Left alone, a slow wave passes through it. Each key press sends out a ripple. */

const Backdrop = (() => {
  const GAP = 34, LEVELS = 7;             // distance between dots, steps of brightness
  let canvas, c, w = 0, h = 0, time = 0, tint = "#fff", still = false, small = false;
  const rings = [];

  function resize() {
    w = canvas.width = canvas.clientWidth; h = canvas.height = canvas.clientHeight; small = w < 700;
    draw(0);
  }

  function draw(dt) {
    if (!w) return;
    time += dt;
    for (let i = rings.length - 1; i >= 0; i--) { rings[i].age += dt; if (rings[i].age > 1.9) rings.splice(i, 1); }
    c.clearRect(0, 0, w, h); c.fillStyle = tint;

    // Sort the dots by brightness, so the browser fills only a few shapes per frame.
    const groups = Array.from({ length: LEVELS }, () => []);
    const cols = Math.ceil(w / GAP) + 1, rows = Math.ceil(h / GAP) + 1, ox = (w % GAP) / 2, oy = (h % GAP) / 2;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const x = ox + col * GAP, y = oy + row * GAP;
      // two slow waves crossing each other
      let v = .5 + .27 * Math.sin(x * .0052 + y * .0031 + time * .55) + .23 * Math.sin(x * -.0034 + y * .0071 - time * .38);
      v *= .42; let push = 0;
      for (const r of rings) {
        const d = Math.hypot(x - r.x, y - r.y), edge = d - r.age * 760, band = Math.exp(-(edge * edge) / 5200);
        const power = band * r.power * (1 - r.age / 1.9) ** 1.5; v += power; push += power;
      }
      if (v < .06) continue;
      v = Math.min(1, v);
      groups[Math.min(LEVELS - 1, Math.floor(v * LEVELS))].push(x, y - push * 5, 2.2 + v * 9);
    }
    groups.forEach((g, i) => {
      if (!g.length) return;
      c.globalAlpha = .05 + (i / (LEVELS - 1)) * .44;
      c.beginPath();
      for (let k = 0; k < g.length; k += 3) { const s = g[k + 2]; c.roundRect(g[k] - s / 2, g[k + 1] - s / 2, s, s, s * .28); }
      c.fill();
    });
  }

  return {
    start(element, reducedMotion) { canvas = element; c = canvas.getContext("2d"); still = reducedMotion; new ResizeObserver(resize).observe(canvas); resize(); },
    setTint(colour) { tint = colour; if (canvas) draw(0); },
    ripple(x, y, power = 1) { if (still) return; if (rings.length > 9) rings.shift(); rings.push({ x, y, age: 0, power: power * (small ? .65 : 1.05) }); },
    step(dt) { if (!still) draw(dt); }
  };
})();
