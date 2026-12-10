import {
  Clip,
  ColorAdjustments,
  EasingType,
  MediaAsset,
  ProjectSettings,
  Track,
  TransformSettings,
} from '../types/editor';
import { FILTER_PRESETS, STICKER_PRESETS } from '../data/presets';
import { drawProceduralMedia } from './proceduralMedia';
import { clamp } from '../utils/time';

// Media element caches for fast playback & frame-exact export
const videoCache = new Map<string, HTMLVideoElement>();
const imageCache = new Map<string, HTMLImageElement>();

// Reusable offscreen scratch canvas for chroma key / masks / effects
let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;
let maskCanvas: HTMLCanvasElement | null = null;
let maskCtx: CanvasRenderingContext2D | null = null;

function getScratch(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (scratchCanvas.width !== w || scratchCanvas.height !== h) {
    scratchCanvas.width = w;
    scratchCanvas.height = h;
  }
  return { canvas: scratchCanvas, ctx: scratchCtx! };
}

function getMaskCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!maskCanvas) {
    maskCanvas = document.createElement('canvas');
    maskCtx = maskCanvas.getContext('2d');
  }
  if (maskCanvas.width !== w || maskCanvas.height !== h) {
    maskCanvas.width = w;
    maskCanvas.height = h;
  }
  return { canvas: maskCanvas, ctx: maskCtx! };
}

export function getVideoElement(asset: MediaAsset): HTMLVideoElement | null {
  if (!asset.url || asset.url.startsWith('procedural://')) return null;
  let el = videoCache.get(asset.id);
  if (!el) {
    el = document.createElement('video');
    el.src = asset.url;
    el.muted = true;
    el.playsInline = true;
    el.crossOrigin = 'anonymous';
    el.preload = 'auto';
    el.load();
    videoCache.set(asset.id, el);
  }
  return el;
}

export function getImageElement(asset: MediaAsset): HTMLImageElement | null {
  if (!asset.url || asset.url.startsWith('procedural://')) return null;
  let el = imageCache.get(asset.id);
  if (!el) {
    el = document.createElement('img');
    el.crossOrigin = 'anonymous';
    el.src = asset.url;
    imageCache.set(asset.id, el);
  }
  return el;
}

export async function seekVideoExact(video: HTMLVideoElement, targetTime: number): Promise<void> {
  const safeTime = clamp(targetTime, 0, Math.max(0, (video.duration || 10) - 0.02));
  if (Math.abs(video.currentTime - safeTime) < 0.015 && video.readyState >= 2) return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', done);
      resolve();
    };
    video.addEventListener('seeked', done, { once: true });
    video.currentTime = safeTime;
    window.setTimeout(done, 180);
  });
}

function applyEasing(p: number, easing: EasingType): number {
  const t = clamp(p, 0, 1);
  switch (easing) {
    case 'easeIn':
      return t * t;
    case 'easeOut':
      return 1 - (1 - t) * (1 - t);
    case 'easeInOut':
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    default:
      return t;
  }
}

export function evaluateClipTransformAndColor(clip: Clip, localTime: number): {
  transform: TransformSettings;
  color: ColorAdjustments;
} {
  const transform: TransformSettings = { ...clip.transform };
  const color: ColorAdjustments = { ...clip.color };

  if (!clip.keyframes || clip.keyframes.length === 0) {
    return { transform, color };
  }

  const kfs = [...clip.keyframes].sort((a, b) => a.time - b.time);
  const propKeys = ['x', 'y', 'scaleX', 'scaleY', 'rotation', 'opacity', 'brightness', 'contrast', 'saturation'] as const;

  for (const prop of propKeys) {
    const withProp = kfs.filter((k) => k.values[prop] !== undefined);
    if (withProp.length === 0) continue;

    let val: number;
    if (localTime <= withProp[0].time) {
      val = withProp[0].values[prop]!;
    } else if (localTime >= withProp[withProp.length - 1].time) {
      val = withProp[withProp.length - 1].values[prop]!;
    } else {
      let prev = withProp[0];
      let next = withProp[withProp.length - 1];
      for (let i = 0; i < withProp.length - 1; i++) {
        if (localTime >= withProp[i].time && localTime <= withProp[i + 1].time) {
          prev = withProp[i];
          next = withProp[i + 1];
          break;
        }
      }
      const span = Math.max(0.0001, next.time - prev.time);
      const frac = applyEasing((localTime - prev.time) / span, next.easing);
      val = prev.values[prop]! + (next.values[prop]! - prev.values[prop]!) * frac;
    }

    if (prop === 'brightness' || prop === 'contrast' || prop === 'saturation') {
      color[prop] = val;
    } else {
      transform[prop] = val;
    }
  }

  return { transform, color };
}

export function computeSourceTime(clip: Clip, localTime: number): number {
  if (clip.speed.freezeFrame) {
    return clip.speed.freezeTime ?? clip.trimStart;
  }
  const dur = Math.max(0.01, clip.duration);
  let elapsed = 0;

  if (clip.speed.curvePreset !== 'none' && clip.speed.curvePoints.length >= 2) {
    // Integrate piecewise linear speed curve
    const steps = 24;
    const normT = clamp(localTime / dur, 0, 1);
    const dt = normT / steps;
    const pts = [...clip.speed.curvePoints].sort((a, b) => a.t - b.t);

    const sampleSpeed = (u: number) => {
      if (u <= pts[0].t) return pts[0].speed;
      if (u >= pts[pts.length - 1].t) return pts[pts.length - 1].speed;
      for (let i = 0; i < pts.length - 1; i++) {
        if (u >= pts[i].t && u <= pts[i + 1].t) {
          const f = (u - pts[i].t) / Math.max(0.0001, pts[i + 1].t - pts[i].t);
          return pts[i].speed + (pts[i + 1].speed - pts[i].speed) * f;
        }
      }
      return 1;
    };

    for (let i = 0; i < steps; i++) {
      elapsed += sampleSpeed((i + 0.5) * dt) * dt * dur;
    }
  } else {
    elapsed = localTime * (clip.speed.rate || 1);
  }

  let srcT = clip.trimStart + elapsed;
  if (clip.speed.reverse) {
    srcT = Math.max(0, clip.sourceDuration - srcT);
  }
  return clip.sourceDuration > 0 ? srcT % Math.max(0.05, clip.sourceDuration) : srcT;
}

interface AnimDelta {
  dx: number;
  dy: number;
  scaleX: number;
  scaleY: number;
  rot: number;
  opacityMul: number;
  blurPx: number;
  typewriterProgress: number;
}

function evaluateAnimations(clip: Clip, localTime: number): AnimDelta {
  const res: AnimDelta = {
    dx: 0,
    dy: 0,
    scaleX: 1,
    scaleY: 1,
    rot: 0,
    opacityMul: 1,
    blurPx: 0,
    typewriterProgress: 1,
  };

  const { inType, inDuration, outType, outDuration, comboType, comboSpeed } = clip.animation;

  // IN animation
  if (inType !== 'none' && inDuration > 0 && localTime < inDuration) {
    const p = clamp(localTime / inDuration, 0, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    switch (inType) {
      case 'fadeIn':
        res.opacityMul *= ease;
        break;
      case 'zoomIn':
        res.scaleX *= 0.25 + 0.75 * ease;
        res.scaleY *= 0.25 + 0.75 * ease;
        res.opacityMul *= Math.min(1, p * 2);
        break;
      case 'slideUp':
        res.dy += (1 - ease) * 0.45;
        res.opacityMul *= ease;
        break;
      case 'slideDown':
        res.dy -= (1 - ease) * 0.45;
        res.opacityMul *= ease;
        break;
      case 'slideLeft':
        res.dx += (1 - ease) * 0.55;
        res.opacityMul *= ease;
        break;
      case 'slideRight':
        res.dx -= (1 - ease) * 0.55;
        res.opacityMul *= ease;
        break;
      case 'bounceIn': {
        const bounce = p < 0.7 ? (p / 0.7) * 1.12 : 1.12 - ((p - 0.7) / 0.3) * 0.12;
        res.scaleX *= bounce;
        res.scaleY *= bounce;
        res.opacityMul *= Math.min(1, p * 3);
        break;
      }
      case 'popIn': {
        const pop = Math.sin(p * Math.PI * 0.72) / Math.sin(Math.PI * 0.72);
        res.scaleX *= Math.max(0.05, pop);
        res.scaleY *= Math.max(0.05, pop);
        break;
      }
      case 'spinIn':
        res.rot += (1 - ease) * -180;
        res.scaleX *= 0.2 + 0.8 * ease;
        res.scaleY *= 0.2 + 0.8 * ease;
        res.opacityMul *= ease;
        break;
      case 'glitchIn':
        res.dx += (Math.sin(p * 45) * 0.06) * (1 - p);
        res.opacityMul *= p > 0.15 ? 1 : 0.4;
        break;
      case 'blurIn':
        res.blurPx += (1 - ease) * 20;
        res.opacityMul *= ease;
        break;
      case 'typewriter':
        res.typewriterProgress = p;
        break;
    }
  }

  // OUT animation
  const timeLeft = clip.duration - localTime;
  if (outType !== 'none' && outDuration > 0 && timeLeft < outDuration) {
    const p = clamp(1 - timeLeft / outDuration, 0, 1); // 0 -> 1 as exiting
    const ease = p * p;
    switch (outType) {
      case 'fadeOut':
        res.opacityMul *= 1 - ease;
        break;
      case 'zoomOut':
        res.scaleX *= 1 + ease * 0.65;
        res.scaleY *= 1 + ease * 0.65;
        res.opacityMul *= 1 - ease;
        break;
      case 'shrinkOut':
        res.scaleX *= Math.max(0.01, 1 - ease);
        res.scaleY *= Math.max(0.01, 1 - ease);
        res.opacityMul *= 1 - ease;
        break;
      case 'slideUp':
        res.dy -= ease * 0.5;
        res.opacityMul *= 1 - ease;
        break;
      case 'slideDown':
        res.dy += ease * 0.5;
        res.opacityMul *= 1 - ease;
        break;
      case 'slideLeft':
        res.dx -= ease * 0.55;
        res.opacityMul *= 1 - ease;
        break;
      case 'slideRight':
        res.dx += ease * 0.55;
        res.opacityMul *= 1 - ease;
        break;
      case 'spinOut':
        res.rot += ease * 180;
        res.scaleX *= 1 - ease * 0.8;
        res.scaleY *= 1 - ease * 0.8;
        res.opacityMul *= 1 - ease;
        break;
      case 'blurOut':
        res.blurPx += ease * 20;
        res.opacityMul *= 1 - ease;
        break;
    }
  }

  // COMBO / LOOP animation
  if (comboType !== 'none') {
    const w = localTime * Math.PI * 2 * (comboSpeed || 1);
    switch (comboType) {
      case 'pendulum':
        res.rot += Math.sin(w * 0.6) * 14;
        break;
      case 'pulse': {
        const s = 1 + Math.sin(w) * 0.08;
        res.scaleX *= s;
        res.scaleY *= s;
        break;
      }
      case 'float':
        res.dy += Math.sin(w * 0.5) * 0.035;
        break;
      case 'jitter':
        res.dx += Math.sin(w * 6) * 0.012;
        res.dy += Math.cos(w * 7.3) * 0.012;
        break;
      case 'wobble':
        res.rot += Math.sin(w * 1.4) * 6;
        res.dx += Math.cos(w * 1.4) * 0.02;
        break;
      case 'spin':
        res.rot += (localTime * 90 * (comboSpeed || 1)) % 360;
        break;
      case 'heartbeat': {
        const beat = Math.pow(Math.max(0, Math.sin(w * 0.8)), 6) * 0.16;
        res.scaleX *= 1 + beat;
        res.scaleY *= 1 + beat;
        break;
      }
      case 'wave':
        res.dy += Math.sin(w * 0.8) * 0.03;
        res.rot += Math.cos(w * 0.8) * 5;
        break;
    }
  }

  return res;
}

function buildFilterString(clip: Clip, color: ColorAdjustments, extraBlurPx = 0): string {
  const parts: string[] = [];

  // Preset filter
  if (clip.filter.presetId && clip.filter.presetId !== 'none' && clip.filter.intensity > 0) {
    const preset = FILTER_PRESETS.find((f) => f.id === clip.filter.presetId);
    if (preset && preset.cssFilter !== 'none') {
      parts.push(preset.cssFilter);
    }
  }

  const bright = 1 + (color.brightness + color.exposure * 0.8) / 100;
  const contr = 1 + color.contrast / 100;
  const sat = 1 + (color.saturation + color.vibrance * 0.5) / 100;
  if (Math.abs(bright - 1) > 0.01) parts.push(`brightness(${clamp(bright, 0.1, 3).toFixed(2)})`);
  if (Math.abs(contr - 1) > 0.01) parts.push(`contrast(${clamp(contr, 0.1, 3).toFixed(2)})`);
  if (Math.abs(sat - 1) > 0.01) parts.push(`saturate(${clamp(sat, 0, 3).toFixed(2)})`);
  if (Math.abs(color.tint) > 1) parts.push(`hue-rotate(${(color.tint * 0.6).toFixed(1)}deg)`);
  if (color.temperature > 2) parts.push(`sepia(${clamp(color.temperature / 220, 0, 0.55).toFixed(2)})`);
  if (extraBlurPx > 0.5) parts.push(`blur(${extraBlurPx.toFixed(1)}px)`);

  return parts.length > 0 ? parts.join(' ') : 'none';
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function applyChromaKeyAndBgRemoval(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clip: Clip
): void {
  const { enabled, color, tolerance, feather, spillSuppression, smartCutout } = clip.chromaKey;
  if (!enabled && !smartCutout) return;

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // For Smart BG Removal, sample average border pixel color as background reference
  let targetR = 0;
  let targetG = 255;
  let targetB = 0;
  if (smartCutout && !enabled) {
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;
    const sampleStep = Math.max(1, Math.floor(w / 24));
    for (let x = 0; x < w; x += sampleStep) {
      const idxTop = x * 4;
      const idxBot = ((h - 1) * w + x) * 4;
      rSum += d[idxTop] + d[idxBot];
      gSum += d[idxTop + 1] + d[idxBot + 1];
      bSum += d[idxTop + 2] + d[idxBot + 2];
      count += 2;
    }
    targetR = rSum / Math.max(1, count);
    targetG = gSum / Math.max(1, count);
    targetB = bSum / Math.max(1, count);
  } else {
    [targetR, targetG, targetB] = hexToRgb(color || '#00ff00');
  }

  const tol = (smartCutout && !enabled ? Math.max(38, tolerance) : tolerance) * 2.4;
  const fth = Math.max(4, feather * 1.8);
  const spill = spillSuppression / 100;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const dr = r - targetR;
    const dg = g - targetG;
    const db = b - targetB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);

    if (dist < tol) {
      d[i + 3] = 0;
    } else if (dist < tol + fth) {
      const alpha = (dist - tol) / fth;
      d[i + 3] = Math.round(d[i + 3] * alpha);
    }

    // Green spill suppression
    if (spill > 0 && d[i + 3] > 0 && targetG > targetR && targetG > targetB) {
      const avgRB = (r + b) * 0.5;
      if (g > avgRB) {
        d[i + 1] = Math.round(g - (g - avgRB) * spill * 0.75);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

function buildMaskPath(ctx: CanvasRenderingContext2D, clip: Clip, w: number, h: number): void {
  const m = clip.mask;
  const cx = w * (0.5 + m.x);
  const cy = h * (0.5 + m.y);
  const mw = w * m.width;
  const mh = h * m.height;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((m.rotation * Math.PI) / 180);

  ctx.beginPath();
  switch (m.type) {
    case 'split':
      ctx.rect(-w, -h, w * 2, h);
      break;
    case 'horizontal':
      ctx.rect(-w, -mh / 2, w * 2, mh);
      break;
    case 'mirror':
      ctx.rect(-mw / 2, -h, mw, h * 2);
      break;
    case 'circle':
      ctx.ellipse(0, 0, mw / 2, mh / 2, 0, 0, Math.PI * 2);
      break;
    case 'rectangle': {
      const r = Math.min(mw, mh) * (m.cornerRadius / 100);
      ctx.roundRect(-mw / 2, -mh / 2, mw, mh, r);
      break;
    }
    case 'heart': {
      const s = Math.min(mw, mh) * 0.52;
      ctx.moveTo(0, s * 0.85);
      ctx.bezierCurveTo(-s * 1.3, s * 0.1, -s * 0.9, -s * 0.95, 0, -s * 0.3);
      ctx.bezierCurveTo(s * 0.9, -s * 0.95, s * 1.3, s * 0.1, 0, s * 0.85);
      break;
    }
    case 'star': {
      const outer = Math.min(mw, mh) * 0.52;
      const inner = outer * 0.42;
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? outer : inner;
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
  }
  ctx.restore();
}

function applyMaskToCanvas(targetCtx: CanvasRenderingContext2D, w: number, h: number, clip: Clip): void {
  if (clip.mask.type === 'none') return;
  const scale = Math.min(1, 480 / Math.max(w, h));
  const mw = Math.max(2, Math.round(w * scale));
  const mh = Math.max(2, Math.round(h * scale));
  const { canvas: mc, ctx: mctx } = getMaskCanvas(mw, mh);
  mctx.clearRect(0, 0, mw, mh);
  mctx.save();
  if (clip.mask.feather > 0) {
    mctx.filter = `blur(${(clip.mask.feather * 0.35 * scale).toFixed(1)}px)`;
  }
  mctx.fillStyle = '#ffffff';
  buildMaskPath(mctx, clip, mw, mh);
  mctx.fill();
  mctx.restore();

  targetCtx.save();
  targetCtx.globalCompositeOperation = clip.mask.invert ? 'destination-out' : 'destination-in';
  targetCtx.drawImage(mc, 0, 0, mw, mh, 0, 0, w, h);
  targetCtx.restore();
}

function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  clip: Clip,
  w: number,
  h: number,
  localTime: number,
  typewriterProgress: number
): void {
  const ts = clip.textStyle;
  if (!ts) return;

  const fullText = ts.content || '';
  const visibleLen = typewriterProgress < 1 ? Math.max(1, Math.floor(fullText.length * typewriterProgress)) : fullText.length;
  const textToDraw = fullText.slice(0, visibleLen);
  const lines = textToDraw.split('\n');

  const scaleRef = h / 1080;
  const fontSize = Math.max(14, Math.round(ts.fontSize * scaleRef));
  const italic = ts.italic ? 'italic ' : '';
  ctx.font = `${italic}${ts.fontWeight} ${fontSize}px "${ts.fontFamily}", sans-serif`;
  ctx.textAlign = ts.align;
  ctx.textBaseline = 'middle';

  const lineHeightPx = fontSize * ts.lineHeight;
  const totalH = lines.length * lineHeightPx;

  let maxLineW = 0;
  for (const line of lines) {
    maxLineW = Math.max(maxLineW, ctx.measureText(line).width);
  }

  // Optional background box
  if (ts.bgEnabled) {
    const pad = ts.bgPadding * scaleRef;
    const rad = ts.bgRadius * scaleRef;
    const boxW = maxLineW + pad * 2.2;
    const boxH = totalH + pad * 1.3;
    ctx.save();
    ctx.globalAlpha *= ts.bgOpacity / 100;
    ctx.fillStyle = ts.bgColor;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, rad);
    ctx.fill();
    ctx.restore();
  }

  // Shadow
  if (ts.shadowEnabled) {
    ctx.shadowColor = ts.shadowColor;
    ctx.shadowBlur = ts.shadowBlur * scaleRef;
    ctx.shadowOffsetX = ts.shadowOffsetX * scaleRef;
    ctx.shadowOffsetY = ts.shadowOffsetY * scaleRef;
  }

  // Fill style (solid or gradient)
  let fillStyle: string | CanvasGradient = ts.color;
  if (ts.gradientEnabled) {
    const g = ctx.createLinearGradient(-maxLineW / 2, -totalH / 2, maxLineW / 2, totalH / 2);
    g.addColorStop(0, ts.color);
    g.addColorStop(1, ts.gradientColor2);
    fillStyle = g;
  }

  // Curved arc text
  if (Math.abs(ts.curveAngle) > 2 && lines.length === 1) {
    const str = lines[0];
    const radius = Math.max(fontSize * 1.4, (maxLineW * 180) / (Math.abs(ts.curveAngle) * Math.PI));
    const sign = ts.curveAngle > 0 ? 1 : -1;
    const totalAngle = (Math.abs(ts.curveAngle) * Math.PI) / 180;
    const startAngle = -totalAngle / 2;

    for (let i = 0; i < str.length; i++) {
      const frac = str.length > 1 ? i / (str.length - 1) : 0.5;
      const ang = startAngle + frac * totalAngle;
      ctx.save();
      ctx.translate(0, sign * radius * 0.5);
      ctx.rotate(sign * ang);
      ctx.translate(0, -sign * radius);
      if (ts.strokeEnabled && ts.strokeWidth > 0) {
        ctx.strokeStyle = ts.strokeColor;
        ctx.lineWidth = ts.strokeWidth * scaleRef * 2;
        ctx.lineJoin = 'round';
        ctx.strokeText(str[i], 0, 0);
      }
      ctx.fillStyle = fillStyle;
      ctx.fillText(str[i], 0, 0);
      ctx.restore();
    }
    return;
  }

  // Standard / Karaoke multi-line text
  const words = textToDraw.split(/\s+/).filter(Boolean);
  const activeWordIdx = ts.karaokeEnabled
    ? Math.floor((localTime / Math.max(0.1, clip.duration)) * words.length)
    : -1;
  let globalWordCounter = 0;

  lines.forEach((line, idx) => {
    const y = -totalH / 2 + (idx + 0.5) * lineHeightPx;
    if (ts.karaokeEnabled && words.length > 1) {
      const lineWords = line.split(/\s+/).filter(Boolean);
      const spaceW = ctx.measureText(' ').width;
      const totalLineW =
        lineWords.reduce((acc, wd) => acc + ctx.measureText(wd).width, 0) +
        Math.max(0, lineWords.length - 1) * spaceW;
      let cursorX = -totalLineW / 2;
      ctx.textAlign = 'left';

      for (const wd of lineWords) {
        const wWidth = ctx.measureText(wd).width;
        const isCurrent = globalWordCounter === activeWordIdx;
        if (ts.strokeEnabled && ts.strokeWidth > 0) {
          ctx.strokeStyle = ts.strokeColor;
          ctx.lineWidth = ts.strokeWidth * scaleRef * 2;
          ctx.lineJoin = 'round';
          ctx.strokeText(wd, cursorX, y);
        }
        ctx.fillStyle = isCurrent ? ts.karaokeHighlightColor : fillStyle;
        ctx.fillText(wd, cursorX, y);
        cursorX += wWidth + spaceW;
        globalWordCounter++;
      }
      ctx.textAlign = ts.align;
    } else {
      if (ts.strokeEnabled && ts.strokeWidth > 0) {
        ctx.strokeStyle = ts.strokeColor;
        ctx.lineWidth = ts.strokeWidth * scaleRef * 2;
        ctx.lineJoin = 'round';
        ctx.strokeText(line, 0, y);
      }
      ctx.fillStyle = fillStyle;
      ctx.fillText(line, 0, y);
    }

    if (ts.underline) {
      const lw = ctx.measureText(line).width;
      ctx.fillStyle = ts.color;
      ctx.fillRect(-lw / 2, y + fontSize * 0.45, lw, Math.max(2, fontSize * 0.06));
    }
  });
}

function drawStickerLayer(ctx: CanvasRenderingContext2D, clip: Clip, w: number, h: number, t: number): void {
  const preset = STICKER_PRESETS.find((s) => s.id === clip.stickerId);
  if (!preset) return;
  const s = Math.min(w, h) * 0.28;

  if (preset.emoji) {
    ctx.font = `${Math.round(s * 0.9)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(preset.emoji, 0, 0);
    return;
  }

  if (preset.shape === 'rec') {
    const blink = Math.floor(t * 2) % 2 === 0;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath();
    ctx.roundRect(-s * 0.7, -s * 0.28, s * 1.4, s * 0.56, s * 0.14);
    ctx.fill();
    if (blink) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-s * 0.38, 0, s * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(s * 0.28)}px JetBrains Mono, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('REC', s * 0.14, 0);
    return;
  }

  if (preset.shape === 'frame') {
    const fw = w * 0.88;
    const fh = h * 0.84;
    const corner = Math.min(fw, fh) * 0.08;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(3, h * 0.005);
    const drawCorner = (x: number, y: number, sx: number, sy: number) => {
      ctx.beginPath();
      ctx.moveTo(x + sx * corner, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + sy * corner);
      ctx.stroke();
    };
    drawCorner(-fw / 2, -fh / 2, 1, 1);
    drawCorner(fw / 2, -fh / 2, -1, 1);
    drawCorner(-fw / 2, fh / 2, 1, -1);
    drawCorner(fw / 2, fh / 2, -1, -1);
    return;
  }

  if (preset.shape === 'arrow') {
    ctx.strokeStyle = '#00e5d4';
    ctx.fillStyle = '#00e5d4';
    ctx.lineWidth = s * 0.12;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#00e5d4';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(-s * 0.6, 0);
    ctx.lineTo(s * 0.4, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.65, 0);
    ctx.lineTo(s * 0.2, -s * 0.34);
    ctx.lineTo(s * 0.2, s * 0.34);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (preset.shape === 'sparkle') {
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + t * 1.4;
      const dist = i === 0 ? 0 : s * 0.55;
      const px = Math.cos(ang) * dist;
      const py = Math.sin(ang) * dist;
      const r = (i === 0 ? s * 0.38 : s * 0.2) * (0.75 + 0.25 * Math.sin(t * 5 + i));
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#00e5d4';
      ctx.beginPath();
      ctx.moveTo(px, py - r);
      ctx.quadraticCurveTo(px, py, px + r, py);
      ctx.quadraticCurveTo(px, py, px, py + r);
      ctx.quadraticCurveTo(px, py, px - r, py);
      ctx.quadraticCurveTo(px, py, px, py - r);
      ctx.fill();
    }
    return;
  }

  if (preset.shape === 'star') {
    ctx.fillStyle = '#facc15';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? s * 0.6 : s * 0.26;
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (preset.shape === 'heart') {
    ctx.fillStyle = '#ec4899';
    ctx.shadowColor = '#ec4899';
    ctx.shadowBlur = 22;
    const hs = s * 0.55;
    ctx.beginPath();
    ctx.moveTo(0, hs * 0.85);
    ctx.bezierCurveTo(-hs * 1.3, hs * 0.1, -hs * 0.9, -hs * 0.95, 0, -hs * 0.3);
    ctx.bezierCurveTo(hs * 0.9, -hs * 0.95, hs * 1.3, hs * 0.1, 0, hs * 0.85);
    ctx.fill();
    return;
  }

  if (preset.badgeText) {
    const bw = s * 1.85;
    const bh = s * 0.62;
    ctx.fillStyle = preset.badgeBg || '#ef4444';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, bh * 0.35);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = preset.badgeBg === '#00e5d4' ? '#09090b' : '#ffffff';
    ctx.font = `900 ${Math.round(bh * 0.45)}px Montserrat, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(preset.badgeText, 0, 1);
  }
}

function applyVideoEffectPass(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clip: Clip,
  t: number
): void {
  const type = clip.effectType;
  if (!type) return;
  const intensity = clamp((clip.effectIntensity ?? 70) / 100, 0, 1);
  const speed = clip.effectSpeed ?? 1;
  const st = t * speed;

  ctx.save();
  switch (type) {
    case 'vignette': {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${(0.85 * intensity).toFixed(2)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'crtScanlines':
    case 'vhs': {
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.28 * intensity).toFixed(2)})`;
      for (let y = 0; y < h; y += 4) {
        ctx.fillRect(0, y, w, 1.5);
      }
      if (type === 'vhs') {
        const bandY = ((st * h * 0.35) % h);
        ctx.fillStyle = `rgba(255,255,255,${(0.14 * intensity).toFixed(2)})`;
        ctx.fillRect(0, bandY, w, h * 0.03);
      }
      break;
    }
    case 'glitch':
    case 'rgbSplit':
    case 'chromatic': {
      const { canvas: sc, ctx: sctx } = getScratch(w, h);
      sctx.clearRect(0, 0, w, h);
      sctx.drawImage(ctx.canvas, 0, 0, w, h);
      const shift = Math.round((type === 'chromatic' ? 8 : 16) * intensity * (type === 'glitch' ? Math.sin(st * 28) : 1));
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.45 * intensity;
      ctx.drawImage(sc, shift, 0);
      ctx.drawImage(sc, -shift, 0);
      if (type === 'glitch') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.85;
        for (let i = 0; i < 4; i++) {
          const sy = Math.abs(Math.sin(st * 13 + i * 7.1)) * h * 0.85;
          const sh = h * 0.04;
          const dx = Math.sin(st * 40 + i) * 35 * intensity;
          ctx.drawImage(sc, 0, sy, w, sh, dx, sy, w, sh);
        }
      }
      break;
    }
    case 'blur':
    case 'motionBlur': {
      const { canvas: sc, ctx: sctx } = getScratch(w, h);
      sctx.clearRect(0, 0, w, h);
      sctx.drawImage(ctx.canvas, 0, 0, w, h);
      ctx.filter = `blur(${(intensity * 10).toFixed(1)}px)`;
      ctx.drawImage(sc, 0, 0);
      ctx.filter = 'none';
      break;
    }
    case 'pixelate': {
      const factor = Math.max(4, Math.round(28 * intensity));
      const pw = Math.max(8, Math.floor(w / factor));
      const ph = Math.max(8, Math.floor(h / factor));
      const { canvas: sc, ctx: sctx } = getScratch(pw, ph);
      sctx.imageSmoothingEnabled = false;
      sctx.drawImage(ctx.canvas, 0, 0, pw, ph);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sc, 0, 0, pw, ph, 0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
      break;
    }
    case 'shake':
    case 'zoomPulse': {
      const { canvas: sc, ctx: sctx } = getScratch(w, h);
      sctx.clearRect(0, 0, w, h);
      sctx.drawImage(ctx.canvas, 0, 0, w, h);
      ctx.clearRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2);
      if (type === 'shake') {
        const dx = Math.sin(st * 38) * 18 * intensity;
        const dy = Math.cos(st * 43) * 14 * intensity;
        ctx.translate(dx, dy);
        ctx.scale(1.06, 1.06);
      } else {
        const z = 1 + Math.pow(Math.abs(Math.sin(st * 4.5)), 4) * 0.22 * intensity;
        ctx.scale(z, z);
      }
      ctx.drawImage(sc, -w / 2, -h / 2);
      break;
    }
    case 'flash': {
      const pulse = Math.pow(Math.max(0, Math.sin(st * 12)), 6) * 0.75 * intensity;
      ctx.fillStyle = `rgba(255,255,255,${pulse.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'lightLeak': {
      const lx = (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(st * 1.1))) * w;
      const g = ctx.createRadialGradient(lx, h * 0.3, 0, lx, h * 0.3, w * 0.65);
      g.addColorStop(0, `rgba(255, 130, 40, ${(0.55 * intensity).toFixed(2)})`);
      g.addColorStop(0.5, `rgba(236, 72, 153, ${(0.25 * intensity).toFixed(2)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'sparkle': {
      for (let i = 0; i < 24; i++) {
        const sx = ((i * 73.1) % 1) * w;
        const sy = ((i * 41.9 + st * 0.04) % 1) * h;
        const size = (4 + (i % 4) * 4) * intensity * (0.4 + 0.6 * Math.abs(Math.sin(st * 4 + i)));
        ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#00e5d4';
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.moveTo(sx, sy - size);
        ctx.quadraticCurveTo(sx, sy, sx + size, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy + size);
        ctx.quadraticCurveTo(sx, sy, sx - size, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy - size);
        ctx.fill();
      }
      break;
    }
    case 'rain': {
      ctx.strokeStyle = `rgba(186, 230, 253, ${(0.55 * intensity).toFixed(2)})`;
      ctx.lineWidth = Math.max(1, w * 0.0014);
      for (let i = 0; i < 70; i++) {
        const rx = ((i * 53.7) % 1) * w;
        const ry = ((i * 29.3 + st * 1.6) % 1) * h;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + h * 0.045);
        ctx.stroke();
      }
      break;
    }
    case 'snow': {
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.85 * intensity).toFixed(2)})`;
      for (let i = 0; i < 65; i++) {
        const sx = (((i * 37.9) % 1) + Math.sin(st + i) * 0.03) * w;
        const sy = ((i * 19.1 + st * 0.25) % 1) * h;
        ctx.beginPath();
        ctx.arc(sx, sy, 2 + (i % 4) * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'filmGrain':
    case 'oldFilm': {
      ctx.fillStyle = `rgba(255,255,255,${(0.08 * intensity).toFixed(2)})`;
      for (let i = 0; i < 140; i++) {
        const gx = Math.abs(Math.sin(i * 12.9898 + st * 60)) * w;
        const gy = Math.abs(Math.cos(i * 78.233 + st * 45)) * h;
        ctx.fillRect(gx, gy, 2, 2);
      }
      if (type === 'oldFilm') {
        ctx.strokeStyle = `rgba(255,245,220,${(0.28 * intensity).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        const sx = ((st * 173) % 1) * w;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
      }
      break;
    }
    case 'mirror':
    case 'kaleidoscope': {
      const { canvas: sc, ctx: sctx } = getScratch(w, h);
      sctx.clearRect(0, 0, w, h);
      sctx.drawImage(ctx.canvas, 0, 0, w, h);
      ctx.save();
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(sc, 0, 0, w / 2, h, 0, 0, w / 2, h);
      ctx.restore();
      if (type === 'kaleidoscope') {
        sctx.drawImage(ctx.canvas, 0, 0, w, h);
        ctx.save();
        ctx.translate(0, h);
        ctx.scale(1, -1);
        ctx.drawImage(sc, 0, 0, w, h / 2, 0, 0, w, h / 2);
        ctx.restore();
      }
      break;
    }
    case 'thermal': {
      const { canvas: sc, ctx: sctx } = getScratch(w, h);
      sctx.clearRect(0, 0, w, h);
      sctx.drawImage(ctx.canvas, 0, 0, w, h);
      ctx.filter = `hue-rotate(175deg) saturate(3.2) contrast(1.4)`;
      ctx.drawImage(sc, 0, 0);
      ctx.filter = 'none';
      break;
    }
    case 'neonEdge': {
      const { canvas: sc, ctx: sctx } = getScratch(w, h);
      sctx.clearRect(0, 0, w, h);
      sctx.drawImage(ctx.canvas, 0, 0, w, h);
      ctx.filter = `invert(${intensity.toFixed(2)}) saturate(2.4) contrast(1.3)`;
      ctx.drawImage(sc, 0, 0);
      ctx.filter = 'none';
      break;
    }
    case 'halftone': {
      ctx.fillStyle = `rgba(0,0,0,${(0.32 * intensity).toFixed(2)})`;
      const step = Math.max(6, Math.round(w / 90));
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, step * 0.24, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
  }
  ctx.restore();
}

export interface RenderFrameOptions {
  exactSeek?: boolean;
  showSafeZones?: boolean;
}

export async function renderCompositionFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  project: ProjectSettings,
  tracks: Track[],
  clips: Clip[],
  assets: MediaAsset[],
  options: RenderFrameOptions = {}
): Promise<void> {
  // 1. Background fill
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.filter = 'none';
  if (project.canvasBgType === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, project.canvasGradient[0]);
    g.addColorStop(1, project.canvasGradient[1]);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = project.backgroundColor || '#000000';
  }
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  const assetMap = new Map(assets.map((a) => [a.id, a]));

  // Render tracks from bottom (video) to top (text/effects)
  // Note: tracks array is ordered top-to-bottom in UI, so iterate in reverse!
  const orderedTracks = [...tracks].reverse();

  for (const track of orderedTracks) {
    if (track.hidden || track.type === 'audio') continue;

    const activeClips = clips.filter(
      (c) => c.trackId === track.id && time >= c.startTime && time <= c.startTime + c.duration
    );

    for (const clip of activeClips) {
      const localTime = time - clip.startTime;

      // Effect track applies directly over current composition
      if (clip.type === 'effect') {
        applyVideoEffectPass(ctx, width, height, clip, localTime);
        continue;
      }

      // Adjustment layer applies color grade/filter to whole frame
      if (clip.type === 'adjustment') {
        const { color } = evaluateClipTransformAndColor(clip, localTime);
        const filterStr = buildFilterString(clip, color);
        if (filterStr !== 'none') {
          const { canvas: sc, ctx: sctx } = getScratch(width, height);
          sctx.clearRect(0, 0, width, height);
          sctx.drawImage(ctx.canvas, 0, 0, width, height);
          ctx.save();
          ctx.filter = filterStr;
          ctx.drawImage(sc, 0, 0);
          ctx.restore();
        }
        continue;
      }

      const { transform, color } = evaluateClipTransformAndColor(clip, localTime);
      const anim = evaluateAnimations(clip, localTime);

      // Transition In / Out progress
      let transOpacity = 1;
      let transDx = 0;
      let transDy = 0;
      let transScale = 1;
      let transRot = 0;
      let transBlur = 0;
      let transWipe: { dir: 'left' | 'right' | 'circle' | 'split'; p: number } | null = null;
      let transFlash = 0;

      if (clip.transitionIn.type !== 'none' && localTime < clip.transitionIn.duration) {
        const p = clamp(localTime / Math.max(0.05, clip.transitionIn.duration), 0, 1);
        const e = 1 - Math.pow(1 - p, 2);
        switch (clip.transitionIn.type) {
          case 'dissolve':
          case 'fadeBlack':
            transOpacity *= e;
            break;
          case 'fadeWhite':
          case 'flash':
            transOpacity *= e;
            transFlash = (1 - p) * 0.85;
            break;
          case 'slideLeft':
            transDx += (1 - e);
            break;
          case 'slideRight':
            transDx -= (1 - e);
            break;
          case 'slideUp':
            transDy += (1 - e);
            break;
          case 'slideDown':
            transDy -= (1 - e);
            break;
          case 'zoomIn':
            transScale *= 0.35 + 0.65 * e;
            transOpacity *= e;
            break;
          case 'zoomOut':
            transScale *= 1.8 - 0.8 * e;
            transOpacity *= e;
            break;
          case 'spin':
            transRot += (1 - e) * 180;
            transScale *= 0.4 + 0.6 * e;
            break;
          case 'blur':
            transBlur += (1 - e) * 24;
            transOpacity *= e;
            break;
          case 'glitch':
            transDx += Math.sin(p * 40) * 0.08 * (1 - p);
            transOpacity *= p > 0.15 ? 1 : 0.3;
            break;
          case 'wipeLeft':
            transWipe = { dir: 'left', p: e };
            break;
          case 'wipeRight':
            transWipe = { dir: 'right', p: e };
            break;
          case 'circleIris':
            transWipe = { dir: 'circle', p: e };
            break;
          case 'split':
            transWipe = { dir: 'split', p: e };
            break;
        }
      }

      // Render clip into scratch if it needs chroma key or mask
      const needsOffscreen =
        (clip.type === 'video' || clip.type === 'image') &&
        (clip.chromaKey.enabled || clip.chromaKey.smartCutout || clip.mask.type !== 'none');

      const finalOpacity = clamp((transform.opacity / 100) * anim.opacityMul * transOpacity, 0, 1);
      const filterStr = buildFilterString(clip, color, anim.blurPx + transBlur);

      ctx.save();
      ctx.globalAlpha = finalOpacity;
      ctx.globalCompositeOperation = transform.blendMode || 'source-over';

      // Transition wipe clipping
      if (transWipe) {
        ctx.beginPath();
        if (transWipe.dir === 'left') ctx.rect(0, 0, width * transWipe.p, height);
        else if (transWipe.dir === 'right') ctx.rect(width * (1 - transWipe.p), 0, width * transWipe.p, height);
        else if (transWipe.dir === 'circle') {
          ctx.arc(width / 2, height / 2, Math.hypot(width, height) * 0.6 * transWipe.p, 0, Math.PI * 2);
        } else if (transWipe.dir === 'split') {
          const hw = (width * transWipe.p) / 2;
          ctx.rect(width / 2 - hw, 0, hw * 2, height);
        }
        ctx.clip();
      }

      // Position, rotation, scale, flip
      const cx = width * (0.5 + transform.x + anim.dx + transDx);
      const cy = height * (0.5 + transform.y + anim.dy + transDy);
      ctx.translate(cx, cy);
      ctx.rotate(((transform.rotation + anim.rot + transRot) * Math.PI) / 180);
      ctx.scale(
        transform.scaleX * anim.scaleX * transScale * (transform.flipH ? -1 : 1),
        transform.scaleY * anim.scaleY * transScale * (transform.flipV ? -1 : 1)
      );

      if (clip.type === 'text') {
        if (filterStr !== 'none') ctx.filter = filterStr;
        drawTextLayer(ctx, clip, width, height, localTime, anim.typewriterProgress);
      } else if (clip.type === 'sticker') {
        if (filterStr !== 'none') ctx.filter = filterStr;
        drawStickerLayer(ctx, clip, width, height, localTime);
      } else if (clip.type === 'video' || clip.type === 'image') {
        const asset = clip.assetId ? assetMap.get(clip.assetId) : undefined;
        const srcTime = computeSourceTime(clip, localTime);

        const drawMediaSource = async (target: CanvasRenderingContext2D, dw: number, dh: number) => {
          if (!asset) return;
          if (asset.proceduralId) {
            drawProceduralMedia(target, asset.proceduralId, dw, dh, srcTime);
          } else if (asset.type === 'image') {
            const img = getImageElement(asset);
            if (img && img.complete && img.naturalWidth > 0) {
              drawCoverOrContain(target, img, img.naturalWidth, img.naturalHeight, dw, dh, clip.transform);
            }
          } else if (asset.type === 'video') {
            const vid = getVideoElement(asset);
            if (vid) {
              if (options.exactSeek) {
                await seekVideoExact(vid, srcTime);
              } else if (Math.abs(vid.currentTime - srcTime) > 0.12 && vid.readyState >= 1) {
                vid.currentTime = clamp(srcTime, 0, Math.max(0, (vid.duration || 10) - 0.05));
              }
              if (vid.readyState >= 2) {
                drawCoverOrContain(target, vid, vid.videoWidth || dw, vid.videoHeight || dh, dw, dh, clip.transform);
              }
            }
          }
        };

        if (needsOffscreen) {
          const { canvas: sc, ctx: sctx } = getScratch(width, height);
          sctx.clearRect(0, 0, width, height);
          sctx.save();
          if (filterStr !== 'none') sctx.filter = filterStr;
          await drawMediaSource(sctx, width, height);
          sctx.restore();
          applyChromaKeyAndBgRemoval(sctx, width, height, clip);
          applyMaskToCanvas(sctx, width, height, clip);
          ctx.drawImage(sc, -width / 2, -height / 2, width, height);
        } else {
          ctx.save();
          // Apply crop
          const cropL = transform.cropLeft * width;
          const cropR = transform.cropRight * width;
          const cropT = transform.cropTop * height;
          const cropB = transform.cropBottom * height;
          if (cropL > 0 || cropR > 0 || cropT > 0 || cropB > 0) {
            ctx.beginPath();
            ctx.rect(-width / 2 + cropL, -height / 2 + cropT, width - cropL - cropR, height - cropT - cropB);
            ctx.clip();
          }
          if (filterStr !== 'none') ctx.filter = filterStr;
          ctx.translate(-width / 2, -height / 2);
          await drawMediaSource(ctx, width, height);
          ctx.restore();
        }

        // Color grading Vignette / Fade / Preset tint overlay
        if (color.vignette > 0) {
          const g = ctx.createRadialGradient(0, 0, Math.min(width, height) * 0.25, 0, 0, Math.max(width, height) * 0.65);
          g.addColorStop(0, 'rgba(0,0,0,0)');
          g.addColorStop(1, `rgba(0,0,0,${(color.vignette / 115).toFixed(2)})`);
          ctx.fillStyle = g;
          ctx.fillRect(-width / 2, -height / 2, width, height);
        }
        if (color.fade > 0) {
          ctx.fillStyle = `rgba(30, 30, 38, ${(color.fade / 250).toFixed(2)})`;
          ctx.fillRect(-width / 2, -height / 2, width, height);
        }
        const preset = FILTER_PRESETS.find((f) => f.id === clip.filter.presetId);
        if (preset?.tintOverlay) {
          ctx.fillStyle = preset.tintOverlay;
          ctx.fillRect(-width / 2, -height / 2, width, height);
        }
      }

      ctx.restore();

      if (transFlash > 0.02) {
        ctx.save();
        ctx.fillStyle = `rgba(255,255,255,${transFlash.toFixed(2)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }
  }

  // Optional Safe Zones & Rule-of-Thirds Grid overlay (preview only)
  if (options.showSafeZones) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 229, 212, 0.35)';
    ctx.lineWidth = Math.max(1, height * 0.002);
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(width * 0.1, height * 0.1, width * 0.8, height * 0.8);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(width / 3, 0);
    ctx.lineTo(width / 3, height);
    ctx.moveTo((width * 2) / 3, 0);
    ctx.lineTo((width * 2) / 3, height);
    ctx.moveTo(0, height / 3);
    ctx.lineTo(width, height / 3);
    ctx.moveTo(0, (height * 2) / 3);
    ctx.lineTo(width, (height * 2) / 3);
    ctx.stroke();
    ctx.restore();
  }
}

function drawCoverOrContain(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  _transform: TransformSettings
): void {
  const srcRatio = srcW / Math.max(1, srcH);
  const dstRatio = dstW / Math.max(1, dstH);
  let drawW = dstW;
  let drawH = dstH;
  if (srcRatio > dstRatio) {
    drawH = dstW / srcRatio;
  } else {
    drawW = dstH * srcRatio;
  }
  const dx = (dstW - drawW) / 2;
  const dy = (dstH - drawH) / 2;
  ctx.drawImage(source, dx, dy, drawW, drawH);
}
