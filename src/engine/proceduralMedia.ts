// Procedural high-FPS demo video & image generator for built-in stock clips
// Renders crisp vector/shader-like visuals at any resolution and timestamp t.

const thumbCache = new Map<string, string>();

export function drawProceduralMedia(
  ctx: CanvasRenderingContext2D,
  proceduralId: string,
  width: number,
  height: number,
  t: number
): void {
  ctx.save();
  switch (proceduralId) {
    case 'neon_city':
      drawNeonCity(ctx, width, height, t);
      break;
    case 'aurora':
      drawAurora(ctx, width, height, t);
      break;
    case 'sunset_ocean':
      drawSunsetOcean(ctx, width, height, t);
      break;
    case 'nebula':
      drawNebula(ctx, width, height, t);
      break;
    case 'synthwave':
      drawSynthwave(ctx, width, height, t);
      break;
    case 'green_screen_rocket':
      drawGreenScreenRocket(ctx, width, height, t);
      break;
    case 'countdown':
      drawCountdown(ctx, width, height, t);
      break;
    case 'studio_bg':
    default:
      drawStudioBg(ctx, width, height, t);
      break;
  }
  ctx.restore();
}

export function getProceduralThumbnail(proceduralId: string): string {
  const cached = thumbCache.get(proceduralId);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 135;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawProceduralMedia(ctx, proceduralId, 240, 135, 1.5);
  }
  const url = canvas.toDataURL('image/jpeg', 0.8);
  thumbCache.set(proceduralId, url);
  return url;
}

function drawNeonCity(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#07041c');
  sky.addColorStop(0.55, '#1d0b42');
  sky.addColorStop(1, '#3b0764');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Glowing moon/sun
  const sunY = h * 0.42 + Math.sin(t * 0.6) * h * 0.02;
  const sunR = Math.min(w, h) * 0.22;
  const sunGrad = ctx.createRadialGradient(w * 0.5, sunY, sunR * 0.1, w * 0.5, sunY, sunR * 1.4);
  sunGrad.addColorStop(0, '#ff6ad5');
  sunGrad.addColorStop(0.5, '#c026d3');
  sunGrad.addColorStop(1, 'rgba(192, 38, 211, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(w * 0.5, sunY, sunR * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Skyline buildings
  const count = 18;
  for (let i = 0; i < count; i++) {
    const bw = w / count;
    const bh = h * (0.22 + ((i * 37) % 10) * 0.042);
    const bx = ((i * bw - t * w * 0.04) % (w + bw) + (w + bw)) % (w + bw) - bw;
    ctx.fillStyle = '#0c0820';
    ctx.fillRect(bx, h - bh, bw * 0.88, bh);

    // Neon windows
    ctx.fillStyle = i % 2 === 0 ? '#00e5d4' : '#f472b6';
    const rows = Math.floor(bh / (h * 0.045));
    for (let r = 1; r < rows; r++) {
      if ((i + r + Math.floor(t * 2)) % 3 !== 0) {
        ctx.globalAlpha = 0.65;
        ctx.fillRect(bx + bw * 0.16, h - bh + r * h * 0.04, bw * 0.52, h * 0.012);
      }
    }
    ctx.globalAlpha = 1;
  }

  // Moving light streaks
  for (let i = 0; i < 6; i++) {
    const lx = ((t * w * (0.3 + i * 0.07) + i * w * 0.2) % (w * 1.4)) - w * 0.2;
    const ly = h * (0.76 + (i % 3) * 0.07);
    const grad = ctx.createLinearGradient(lx, ly, lx + w * 0.18, ly);
    grad.addColorStop(0, 'rgba(0, 229, 212, 0)');
    grad.addColorStop(0.5, i % 2 === 0 ? '#00e5d4' : '#fb7185');
    grad.addColorStop(1, 'rgba(0, 229, 212, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(lx, ly, w * 0.18, Math.max(2, h * 0.005));
  }
}

function drawAurora(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#020617');
  bg.addColorStop(0.65, '#071a2b');
  bg.addColorStop(1, '#042f2e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Twinkling stars
  for (let i = 0; i < 45; i++) {
    const sx = ((i * 97.3) % 1) * w;
    const sy = ((i * 43.7) % 0.65) * h;
    const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 2 + i));
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1, w * 0.0014), 0, Math.PI * 2);
    ctx.fill();
  }

  // Flowing aurora ribbons
  const colors = [
    ['rgba(16, 185, 129, 0.55)', 'rgba(6, 182, 212, 0)'],
    ['rgba(56, 189, 248, 0.45)', 'rgba(139, 92, 246, 0)'],
    ['rgba(168, 85, 247, 0.38)', 'rgba(16, 185, 129, 0)'],
  ];

  colors.forEach(([c1, c2], idx) => {
    ctx.beginPath();
    const baseY = h * (0.3 + idx * 0.12);
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 36) {
      const y =
        baseY +
        Math.sin(x * 0.006 + t * (0.9 + idx * 0.25) + idx) * h * 0.1 +
        Math.cos(x * 0.012 - t * 0.6) * h * 0.04;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, baseY - h * 0.15, 0, baseY + h * 0.35);
    g.addColorStop(0, c2);
    g.addColorStop(0.35, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.fill();
  });
}

function drawSunsetOcean(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const horizon = h * 0.56;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#1e1b4b');
  sky.addColorStop(0.45, '#be185d');
  sky.addColorStop(0.8, '#f97316');
  sky.addColorStop(1, '#fde047');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon);

  // Sun
  const sunR = Math.min(w, h) * 0.14;
  const sunY = horizon - sunR * 0.45 + Math.sin(t * 0.4) * h * 0.015;
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(w * 0.5, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Ocean
  const sea = ctx.createLinearGradient(0, horizon, 0, h);
  sea.addColorStop(0, '#9a3412');
  sea.addColorStop(0.5, '#1e1b4b');
  sea.addColorStop(1, '#09090b');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, w, h - horizon);

  // Shimmering sun reflection ripples
  for (let i = 0; i < 22; i++) {
    const p = i / 22;
    const y = horizon + p * (h - horizon);
    const rw = (1 - p * 0.65) * sunR * 2.2 + Math.sin(t * 3 + i) * sunR * 0.3;
    const rx = w * 0.5 - rw / 2 + Math.sin(t * 2 + i * 1.3) * w * 0.015;
    ctx.fillStyle = `rgba(254, 240, 138, ${(0.55 - p * 0.42).toFixed(2)})`;
    ctx.fillRect(rx, y, rw, Math.max(2, (h - horizon) * 0.018));
  }
}

function drawNebula(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  ctx.fillStyle = '#05030e';
  ctx.fillRect(0, 0, w, h);

  const blobs = [
    { x: 0.35 + Math.sin(t * 0.5) * 0.12, y: 0.4 + Math.cos(t * 0.4) * 0.1, c: '#7c3aed' },
    { x: 0.65 + Math.cos(t * 0.6) * 0.12, y: 0.55 + Math.sin(t * 0.5) * 0.1, c: '#06b6d4' },
    { x: 0.5 + Math.sin(t * 0.3) * 0.15, y: 0.5 + Math.cos(t * 0.7) * 0.12, c: '#ec4899' },
  ];

  blobs.forEach((b) => {
    const r = Math.max(w, h) * 0.45;
    const g = ctx.createRadialGradient(b.x * w, b.y * h, 0, b.x * w, b.y * h, r);
    g.addColorStop(0, b.c + 'aa');
    g.addColorStop(1, b.c + '00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  // Orbiting glowing particles
  for (let i = 0; i < 65; i++) {
    const angle = i * 1.37 + t * (0.3 + (i % 5) * 0.12);
    const dist = ((i * 29) % 100) / 100 * Math.min(w, h) * 0.52;
    const px = w * 0.5 + Math.cos(angle) * dist * 1.4;
    const py = h * 0.5 + Math.sin(angle) * dist;
    const size = Math.max(1.5, ((i % 4) + 1) * w * 0.0018);
    ctx.fillStyle = i % 3 === 0 ? '#00e5d4' : i % 3 === 1 ? '#f472b6' : '#ffffff';
    ctx.globalAlpha = 0.45 + 0.55 * Math.sin(t * 3 + i);
    ctx.beginPath();
    ctx.arc(px, py, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSynthwave(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const horizon = h * 0.52;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#09001f');
  sky.addColorStop(1, '#3b0764');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Striped retro sun
  const sunR = Math.min(w, h) * 0.2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(w * 0.5, horizon - sunR * 0.25, sunR, 0, Math.PI * 2);
  ctx.clip();
  const sg = ctx.createLinearGradient(0, horizon - sunR * 1.25, 0, horizon + sunR);
  sg.addColorStop(0, '#fde047');
  sg.addColorStop(0.5, '#f97316');
  sg.addColorStop(1, '#ec4899');
  ctx.fillStyle = sg;
  ctx.fillRect(w * 0.5 - sunR, horizon - sunR * 1.3, sunR * 2, sunR * 2.2);
  ctx.fillStyle = '#240446';
  for (let i = 0; i < 6; i++) {
    const sy = horizon - sunR * 0.1 + i * sunR * 0.14;
    ctx.fillRect(w * 0.5 - sunR, sy, sunR * 2, sunR * 0.045);
  }
  ctx.restore();

  // Perspective grid
  ctx.fillStyle = '#120329';
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.strokeStyle = '#00e5d4';
  ctx.lineWidth = Math.max(1, h * 0.0022);
  ctx.globalAlpha = 0.75;

  for (let i = -10; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + i * w * 0.04, horizon);
    ctx.lineTo(w * 0.5 + i * w * 0.22, h);
    ctx.stroke();
  }
  for (let j = 0; j < 12; j++) {
    const p = ((j / 12 + t * 0.45) % 1);
    const y = horizon + p * p * (h - horizon);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawGreenScreenRocket(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  // Pure chroma green screen background (#00ff00)
  ctx.fillStyle = '#00ff00';
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5 + Math.sin(t * 2.2) * w * 0.04;
  const cy = h * 0.5 + Math.cos(t * 3.1) * h * 0.04;
  const s = Math.min(w, h) * 0.22;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(t * 2) * 0.12 - Math.PI * 0.12);

  // Rocket flame
  const flameH = s * (0.7 + Math.sin(t * 30) * 0.2);
  const fg = ctx.createLinearGradient(0, s * 0.55, 0, s * 0.55 + flameH);
  fg.addColorStop(0, '#fef08a');
  fg.addColorStop(0.5, '#f97316');
  fg.addColorStop(1, '#ef4444');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-s * 0.22, s * 0.55);
  ctx.lineTo(0, s * 0.55 + flameH);
  ctx.lineTo(s * 0.22, s * 0.55);
  ctx.closePath();
  ctx.fill();

  // Fins
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(-s * 0.35, s * 0.15);
  ctx.lineTo(-s * 0.65, s * 0.6);
  ctx.lineTo(-s * 0.28, s * 0.55);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(s * 0.35, s * 0.15);
  ctx.lineTo(s * 0.65, s * 0.6);
  ctx.lineTo(s * 0.28, s * 0.55);
  ctx.closePath();
  ctx.fill();

  // Body
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.38, s * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nose cone
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(0, -s * 0.45, s * 0.28, Math.PI, 0);
  ctx.fill();

  // Window
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = Math.max(3, s * 0.06);
  ctx.beginPath();
  ctx.arc(0, -s * 0.08, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawCountdown(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * 0.34;
  const frac = t % 1;
  const num = Math.max(1, 5 - Math.floor(t % 5));

  // Sweeping radar pie
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, Math.max(w, h), -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.closePath();
  ctx.fill();

  // Crosshair & circles
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = Math.max(2, h * 0.004);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.lineTo(w, cy);
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, h);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(r * 1.15)}px Montserrat, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), cx, cy);
}

function drawStudioBg(ctx: CanvasRenderingContext2D, w: number, h: number, _t: number) {
  const g = ctx.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  g.addColorStop(0, '#1e293b');
  g.addColorStop(0.6, '#0f172a');
  g.addColorStop(1, '#020617');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
