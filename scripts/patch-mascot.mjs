#!/usr/bin/env node
/**
 * Generic Obsidian Prism Custom Mascot Patcher (scripts/patch-mascot.mjs)
 *
 * Replaces any mascot slot (`cat` | `clawd` | `dragon` | `whale`) inside Obsidian Prism's
 * `dual-mascot-rig.js` with a transparent PNG sprite, complete with:
 *   - 60fps collar-pivot pendulum & 4-part articulated dangling drag physics
 *   - Autonomous patrolling + alternating leg stride animation (and disables forced 9s loaf sleep)
 *   - Canon-style skill FX presets (`lightning` | `sakura` | `flame` | `starlight` | `minimal`)
 *   - Automatic syntax check (`node --check`) & optional Obsidian Prism compiler verification
 *
 * Usage:
 *   node patch-mascot.mjs --png <sprite.png> --out <output.js> [options]
 *
 * Options:
 *   --src <path>         Source clean `dual-mascot-rig.js` (defaults to installed `.bak` or plugin file)
 *   --out <path>         Output patched JS path (required)
 *   --slot <kind>        Target slot: cat | clawd | dragon | whale (default: cat)
 *   --label <name>       Display aria-label (default: Custom Pet)
 *   --height <px>        Rendered height inside 96x84 canvas, 56..78 (default: 72)
 *   --faces <dir>        Default facing direction of source PNG: left | right (default: left)
 *   --fx <preset>        FX preset: lightning | sakura | flame | starlight | minimal (default: starlight)
 *   --eye-l <u,v>        Left eye normalized coords (default: 0.30,0.32)
 *   --eye-r <u,v>        Right eye normalized coords (default: 0.56,0.32)
 *   --hand <u,v>         Skill hand normalized coords (default: 0.82,0.72)
 *   --head-end <v>       Normalized Y split between head & torso (default: 0.42)
 *   --legs-start <v>     Normalized Y split where legs start (default: 0.76)
 *   --no-patrol          Disable autonomous roaming scheduler
 *   --verify-plugin <d>  Also compile-check via `<d>/cdp.js` `buildMascotChannelExpression`
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
function getArg(flag, fallback = null) {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === flag && i + 1 < args.length) return args[i + 1];
    if (args[i].startsWith(flag + '=')) return args[i].slice(flag.length + 1);
  }
  return fallback;
}
const hasFlag = (f) => args.includes(f);
const parsePair = (raw, def) => {
  const parts = String(raw || '').split(',').map(Number);
  return parts.length === 2 && parts.every(Number.isFinite) ? parts : def;
};

const pluginDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'obsidian-prism');
const defaultBak = path.join(pluginDir, 'dual-mascot-rig.js.bak');
const defaultRig = path.join(pluginDir, 'dual-mascot-rig.js');

const pngPath = getArg('--png');
const outPath = getArg('--out');
const srcPath = getArg('--src', fs.existsSync(defaultBak) ? defaultBak : defaultRig);
const slot = getArg('--slot', 'cat');
const label = getArg('--label', 'Custom Pet');
const drawHeight = Math.max(48, Math.min(78, Number(getArg('--height', '72')) || 72));
const faces = getArg('--faces', 'left') === 'right' ? 'right' : 'left';
const fxPreset = getArg('--fx', 'starlight');
const [eyeLu, eyeLv] = parsePair(getArg('--eye-l'), [0.30, 0.32]);
const [eyeRu, eyeRv] = parsePair(getArg('--eye-r'), [0.56, 0.32]);
const [handU, handV] = parsePair(getArg('--hand'), [0.82, 0.72]);
const headEnd = Math.max(0.25, Math.min(0.60, Number(getArg('--head-end', '0.42')) || 0.42));
const legsStart = Math.max(0.55, Math.min(0.90, Number(getArg('--legs-start', '0.76')) || 0.76));
const enablePatrol = !hasFlag('--no-patrol');
const verifyDir = getArg('--verify-plugin', null);

if (!pngPath || !outPath) {
  console.error('Usage: node patch-mascot.mjs --png <sprite.png> --out <output.js> [--slot cat|clawd|dragon|whale] [--fx lightning|sakura|flame|starlight|minimal]');
  process.exit(1);
}
if (!['cat', 'clawd', 'dragon', 'whale'].includes(slot)) {
  console.error('Invalid --slot. Must be one of: cat, clawd, dragon, whale');
  process.exit(1);
}

const pngBuf = fs.readFileSync(pngPath);
const pngB64 = pngBuf.toString('base64');
let code = fs.readFileSync(srcPath, 'utf8');

if (code.includes('CUSTOM_PET_SPRITE_SRC')) {
  console.error('[ERROR] Source dual-mascot-rig.js is already patched. Pass a clean original file via --src (e.g. dual-mascot-rig.js.bak).');
  process.exit(1);
}

const SLOT_LABELS = {
  cat: "{ key: 'k', kind: 'cat', label: 'Gemini Cat', basePhase: 14 },",
  clawd: "{ key: 'c', kind: 'clawd', label: 'Claude Clawd', basePhase: 0 },",
  dragon: "{ key: 'd', kind: 'dragon', label: 'GPT Dragon', basePhase: 23 },",
  whale: "{ key: 'w', kind: 'whale', label: 'DeepSeek Whale', basePhase: 31 },",
};

const customHelper = `
  const CUSTOM_PET_SLOT = ${JSON.stringify(slot)};
  const CUSTOM_PET_FX = ${JSON.stringify(fxPreset)};
  const CUSTOM_PET_FACES = ${JSON.stringify(faces)};
  const CUSTOM_PET_DRAW_H = ${drawHeight};
  const CUSTOM_PET_EYE_L = [${eyeLu}, ${eyeLv}];
  const CUSTOM_PET_EYE_R = [${eyeRu}, ${eyeRv}];
  const CUSTOM_PET_HAND = [${handU}, ${handV}];
  const CUSTOM_PET_HEAD_END = ${headEnd};
  const CUSTOM_PET_LEGS_START = ${legsStart};
  const CUSTOM_PET_SPRITE_SRC = 'data:image/png;base64,${pngB64}';
  let CUSTOM_PET_IMG_OBJ = null;
  let CUSTOM_PET_IMG_READY = false;
  const CUSTOM_PET_ONLOAD_CBS = new Set();
  function getCustomPetSpriteImg(onReady) {
    if (typeof onReady === 'function' && !CUSTOM_PET_IMG_READY) CUSTOM_PET_ONLOAD_CBS.add(onReady);
    if (CUSTOM_PET_IMG_OBJ) return CUSTOM_PET_IMG_OBJ;
    const ImgCtor = (typeof window !== 'undefined' && window.Image) || (typeof globalThis !== 'undefined' && globalThis.Image);
    if (!ImgCtor) return null;
    const img = new ImgCtor();
    img.onload = () => {
      CUSTOM_PET_IMG_READY = true;
      for (const cb of CUSTOM_PET_ONLOAD_CBS) { try { cb(); } catch {} }
      CUSTOM_PET_ONLOAD_CBS.clear();
    };
    img.src = CUSTOM_PET_SPRITE_SRC;
    if (img.complete && img.naturalWidth > 0) CUSTOM_PET_IMG_READY = true;
    CUSTOM_PET_IMG_OBJ = img;
    return img;
  }
  function cpHash(n) {
    const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }
  function cpDrawBolt(ctx, x0, y0, x1, y1, segs, jitter, seed, width, outerColor, coreColor) {
    const pts = [[x0, y0]];
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const off = (cpHash(seed + i * 17.3) - 0.5) * 2 * jitter;
      pts.push([x0 + dx * t + nx * off, y0 + dy * t + ny * off]);
    }
    pts.push([x1, y1]);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = outerColor; ctx.lineWidth = width * 2.1; ctx.globalAlpha = 0.55; ctx.stroke();
    ctx.strokeStyle = coreColor; ctx.lineWidth = width; ctx.globalAlpha = 0.96; ctx.stroke();
    ctx.restore();
  }
  function cpDrawAuraBack(ctx, drawW, drawH, tk, preset) {
    ctx.save();
    const cy = -drawH * 0.48;
    const pulse = 0.88 + Math.sin(tk * 0.6) * 0.12;
    const palette = preset === 'flame'
      ? ['rgba(249,115,22,0.45)', 'rgba(220,38,38,0.28)', 'rgba(251,146,60,0.65)']
      : preset === 'sakura'
        ? ['rgba(244,114,182,0.38)', 'rgba(251,207,232,0.22)', 'rgba(244,114,182,0.58)']
        : preset === 'starlight'
          ? ['rgba(96,165,250,0.38)', 'rgba(129,140,248,0.24)', 'rgba(191,219,254,0.62)']
          : ['rgba(147,51,234,0.46)', 'rgba(109,40,217,0.28)', 'rgba(192,132,252,0.62)'];
    if (typeof ctx.createRadialGradient === 'function') {
      const g = ctx.createRadialGradient(0, cy, 4, 0, cy, drawH * 0.62);
      g.addColorStop(0, palette[0]);
      g.addColorStop(0.55, palette[1]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, cy, drawW * 1.05, drawH * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 6; i++) {
      const phase = ((tk * 0.22 + i * 0.19) % 1);
      const fx = (cpHash(i * 31 + Math.floor(tk / 3)) - 0.5) * drawW * 1.15;
      const fy = -drawH * (0.12 + phase * 0.85);
      const fh = (8 + cpHash(i * 19 + tk) * 10) * (1 - phase * 0.45);
      const fw = (3.2 + cpHash(i * 7) * 2.4) * (1 - phase * 0.35);
      ctx.fillStyle = i % 2 === 0 ? palette[0] : palette[1];
      ctx.beginPath();
      ctx.moveTo(fx - fw, fy);
      ctx.quadraticCurveTo(fx, fy - fh, fx + fw, fy);
      ctx.quadraticCurveTo(fx, fy + fh * 0.28, fx - fw, fy);
      ctx.fill();
    }
    if (preset === 'lightning') {
      ctx.strokeStyle = 'rgba(192,132,252,' + (0.62 * pulse).toFixed(2) + ')';
      ctx.lineWidth = 2.1; ctx.lineCap = 'round';
      for (let r = 0; r < 4; r++) {
        const ry = -drawH * (0.18 + r * 0.16);
        const span = drawW * (0.64 + (r === 1 || r === 2 ? 0.16 : 0.04));
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * drawW * 0.22, ry + 3);
          ctx.quadraticCurveTo(side * (span + 4), ry - 2, side * (span - 2), ry - 9);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  function cpDrawWorkFlames(ctx, drawW, drawH, tk, preset) {
    ctx.save();
    const spots = [[-drawW * 0.62, -4, 1.0], [drawW * 0.64, -5, 0.92], [-drawW * 0.48, -drawH * 0.34, 0.72], [drawW * 0.56, -drawH * 0.38, 0.78]];
    for (let i = 0; i < spots.length; i++) {
      const [bx, by, sc] = spots[i];
      const sway = Math.sin(tk * 0.9 + i * 2.1) * 2.2;
      const fh = (10 + Math.sin(tk * 1.1 + i * 1.7) * 3) * sc;
      const fw = 4.2 * sc;
      if (preset === 'sakura' || preset === 'starlight') {
        ctx.fillStyle = preset === 'sakura' ? '#f472b6' : '#93c5fd';
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(bx + sway, by - fh * 0.5, 2.2 * sc, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = preset === 'flame' ? 'rgba(249,115,22,0.82)' : (i % 2 === 0 ? 'rgba(168,85,247,0.75)' : 'rgba(220,38,38,0.68)');
        ctx.beginPath();
        ctx.moveTo(bx - fw, by);
        ctx.quadraticCurveTo(bx - fw * 0.6, by - fh * 0.55, bx + sway, by - fh);
        ctx.quadraticCurveTo(bx + fw * 0.7, by - fh * 0.5, bx + fw, by);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = preset === 'flame' ? '#fef08a' : '#09090b';
        ctx.beginPath();
        ctx.moveTo(bx - fw * 0.62, by - 0.5);
        ctx.quadraticCurveTo(bx - fw * 0.3, by - fh * 0.45, bx + sway * 0.7, by - fh * 0.78);
        ctx.quadraticCurveTo(bx + fw * 0.35, by - fh * 0.45, bx + fw * 0.62, by - 0.5);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
  function cpDrawEyeGlow(ctx, drawW, drawH, intensity, dxOff = 0, dyOff = 0) {
    if (intensity <= 0.05 || CUSTOM_PET_FX !== 'lightning') return;
    ctx.save();
    const eyePts = [
      [-drawW * 0.5 + drawW * CUSTOM_PET_EYE_L[0] + dxOff, -drawH + drawH * CUSTOM_PET_EYE_L[1] + dyOff],
      [-drawW * 0.5 + drawW * CUSTOM_PET_EYE_R[0] + dxOff, -drawH + drawH * CUSTOM_PET_EYE_R[1] + dyOff]
    ];
    for (const [ex, ey] of eyePts) {
      if (typeof ctx.createRadialGradient === 'function') {
        const g = ctx.createRadialGradient(ex, ey, 0.3, ex, ey, 3.8);
        g.addColorStop(0, 'rgba(254,202,202,' + (0.9 * intensity).toFixed(2) + ')');
        g.addColorStop(0.35, 'rgba(239,68,68,' + (0.85 * intensity).toFixed(2) + ')');
        g.addColorStop(1, 'rgba(220,38,38,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(ex, ey, 3.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(239,68,68,' + (0.92 * intensity).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(ex, ey, 1.35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(15,15,20,' + (0.85 * intensity).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(ex, ey, 0.45, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function cpDrawHandSkill(ctx, drawW, drawH, tk, strong) {
    const hx = -drawW * 0.5 + drawW * CUSTOM_PET_HAND[0];
    const hy = -drawH + drawH * CUSTOM_PET_HAND[1];
    ctx.save();
    if (CUSTOM_PET_FX === 'lightning') {
      const radius = strong ? 15 : 8;
      if (typeof ctx.createRadialGradient === 'function') {
        const g = ctx.createRadialGradient(hx, hy, 1, hx, hy, radius);
        g.addColorStop(0, 'rgba(255,255,255,' + (strong ? '0.96' : '0.75') + ')');
        g.addColorStop(0.35, 'rgba(125,211,252,' + (strong ? '0.82' : '0.45') + ')');
        g.addColorStop(1, 'rgba(14,165,233,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, radius, 0, Math.PI * 2); ctx.fill();
      }
      if (strong) {
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(hx, hy, 3.2 + (tk % 2) * 0.9, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 5; i++) {
          const seed = tk * 41 + i * 19, ang = cpHash(seed) * Math.PI * 2, len = 13 + cpHash(seed + 5) * 15;
          cpDrawBolt(ctx, hx, hy, hx + Math.cos(ang) * len, hy + Math.sin(ang) * len, 4, 3.6, seed + 11, 1.0, '#38bdf8', '#f0f9ff');
        }
      } else {
        for (let i = 0; i < 2; i++) {
          const seed = tk * 23 + i * 17, ang = cpHash(seed) * Math.PI * 2, len = 7 + cpHash(seed + 4) * 7;
          cpDrawBolt(ctx, hx, hy, hx + Math.cos(ang) * len, hy + Math.sin(ang) * len, 3, 2.2, seed + 8, 0.75, '#38bdf8', '#ffffff');
        }
      }
    } else if (strong && CUSTOM_PET_FX !== 'minimal') {
      const sym = CUSTOM_PET_FX === 'sakura' ? '\\u2665' : CUSTOM_PET_FX === 'flame' ? '\\u2739' : '\\u2726';
      const col = CUSTOM_PET_FX === 'sakura' ? '#f472b6' : CUSTOM_PET_FX === 'flame' ? '#fb923c' : '#60a5fa';
      for (let i = 0; i < 3; i++) {
        const p = ((tk * 0.14 + i * 0.33) % 1);
        ctx.globalAlpha = Math.max(0, 1 - p);
        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        ctx.fillText(sym, (i - 1) * 12, -drawH - p * 12);
      }
    }
    ctx.restore();
  }
  function cpDrawWalk(ctx, img, drawW, drawH, tk, eyeLevel) {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const phase = tk * 1.15, stride = Math.sin(phase);
    const liftL = Math.max(0, Math.cos(phase)) * 2.2, liftR = Math.max(0, -Math.cos(phase)) * 2.2;
    const syLegs = Math.floor(ih * CUSTOM_PET_LEGS_START) - 2, shLegs = ih - syLegs;
    const dyLegs = -drawH + drawH * (syLegs / ih), dhLegs = drawH * (shLegs / ih);
    const halfW = iw * 0.5, dHalfW = drawW * 0.5;
    ctx.save(); ctx.translate(-dHalfW * 0.42 + stride * 1.8, dyLegs - liftL); ctx.rotate(stride * 0.16);
    ctx.drawImage(img, 0, syLegs, halfW, shLegs, -dHalfW * 0.58, -0.5, dHalfW, dhLegs); ctx.restore();
    ctx.save(); ctx.translate(dHalfW * 0.34 - stride * 1.8, dyLegs - liftR); ctx.rotate(-stride * 0.16);
    ctx.drawImage(img, halfW, syLegs, iw - halfW, shLegs, -dHalfW * 0.34, -0.5, dHalfW, dhLegs); ctx.restore();
    const shUpper = Math.ceil(ih * CUSTOM_PET_LEGS_START) + 1, dhUpper = drawH * (shUpper / ih);
    ctx.save(); ctx.translate(0, dyLegs - Math.abs(stride) * 1.6); ctx.rotate(-0.045 + stride * 0.025);
    ctx.drawImage(img, 0, 0, iw, shUpper, -dHalfW, -dhUpper + 1, drawW, dhUpper);
    if (eyeLevel > 0) cpDrawEyeGlow(ctx, drawW, drawH, eyeLevel, 0, drawH - dhUpper + 1);
    ctx.restore();
  }
  function cpDrawDangle(ctx, img, drawW, drawH, sec, dragLag, eyeLevel) {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const kick = Math.sin(sec * 12.5), kick2 = Math.cos(sec * 12.5), sway = Math.sin(sec * 4.2) * 1.1;
    const lag = Math.max(-4.5, Math.min(4.5, dragLag));
    const syLegs = Math.floor(ih * CUSTOM_PET_LEGS_START) - 2, shLegs = ih - syLegs;
    const dyLegs = -drawH + drawH * (syLegs / ih), dhLegs = drawH * (shLegs / ih);
    const halfW = iw * 0.5, dHalfW = drawW * 0.5;
    ctx.save(); ctx.translate(-dHalfW * 0.45 + lag * 0.85 + sway * 0.6, dyLegs); ctx.rotate(kick * 0.24 + lag * 0.055);
    ctx.drawImage(img, 0, syLegs, halfW, shLegs, -dHalfW * 0.55, -0.5 + kick2 * 1.1, dHalfW, dhLegs); ctx.restore();
    ctx.save(); ctx.translate(dHalfW * 0.35 + lag * 0.85 + sway * 0.6, dyLegs); ctx.rotate(-kick * 0.24 + lag * 0.055);
    ctx.drawImage(img, halfW, syLegs, iw - halfW, shLegs, -dHalfW * 0.35, -0.5 - kick2 * 1.1, dHalfW, dhLegs); ctx.restore();
    const syMid = Math.floor(ih * CUSTOM_PET_HEAD_END) - 2, shMid = Math.ceil(ih * CUSTOM_PET_LEGS_START) - syMid + 2;
    const dyMid = -drawH + drawH * (syMid / ih), dhMid = drawH * (shMid / ih);
    ctx.save(); ctx.translate(lag * 0.45 + sway * 0.35, dyMid); ctx.rotate(lag * 0.032 + Math.sin(sec * 5.2) * 0.04); ctx.scale(0.97, 1.045);
    ctx.drawImage(img, 0, syMid, iw, shMid, -dHalfW, -0.5, drawW, dhMid); ctx.restore();
    const shHead = Math.ceil(ih * CUSTOM_PET_HEAD_END) + 1, dhHead = drawH * (shHead / ih);
    ctx.save(); ctx.translate(0, -drawH + dhHead * 0.85); ctx.rotate(Math.sin(sec * 6.0) * 0.035 - lag * 0.014);
    ctx.drawImage(img, 0, 0, iw, shHead, -dHalfW, -dhHead * 0.85, drawW, dhHead);
    if (eyeLevel > 0) cpDrawEyeGlow(ctx, drawW, drawH, eyeLevel, 0, drawH - dhHead * 0.85);
    ctx.restore();
  }
  function renderCustomPetActor(canvas, dpr, opts) {
    const img = getCustomPetSpriteImg(opts.onImgReady);
    if (!img || !img.complete || !(img.naturalWidth > 0)) return false;
    const ctx = opts.ctx || canvas._ctx || (canvas._ctx = canvas.getContext('2d'));
    if (!ctx) return false;
    const cssW = canvas.width / dpr, cssH = canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';

    const pose = String(opts.pose || 'idle');
    const sec = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
    const tk = opts.dragging ? sec * 8.5 : Number(opts.tickIdx || 0);
    const tyPx = Number(opts.tyPx || 0), sqW = Number(opts.sqW || 0), sqH = Number(opts.sqH || 0);
    const dragging = !!opts.dragging, leaping = !!opts.leaping || tyPx < -4;
    const working = pose === 'write' || !!opts.streaming;
    const angry = pose === 'angry' || pose === 'sulk';
    const dozing = !!opts.dozing || pose === 'sleep' || pose === 'doze';
    const isHappy = pose === 'happy' || pose === 'pet' || pose === 'cheer' || pose === 'trick';
    const isWalk = pose === 'walk';
    const mirror = isWalk && opts.patrolDir
      ? (CUSTOM_PET_FACES === 'left' ? opts.patrolDir > 0 : opts.patrolDir < 0)
      : !!opts.mirror;

    let bob = 0, rot = 0;
    let sx = Math.max(0.84, Math.min(1.18, 1 + sqW * 0.025));
    let sy = Math.max(0.84, Math.min(1.18, 1 + sqH * 0.032));
    if (dragging) { sx = 0.96; sy = 1.04 + Math.sin(sec * 7.5) * 0.015; bob = Math.sin(sec * 6.5) * 1.4; }
    else if (dozing) { rot = -0.04 + Math.sin(tk * 0.25) * 0.018; sy *= 0.985 + Math.sin(tk * 0.25) * 0.014; }
    else if (isHappy) { bob = -Math.abs(Math.sin(tk * 0.95)) * 4.2; rot = Math.sin(tk * 0.95) * 0.05; }
    else if (isWalk) { bob = -Math.abs(Math.sin(tk * 1.15)) * 1.4; }
    else { sy *= 1 + Math.sin(tk * 0.28) * 0.012; }

    const drawH = Math.min(cssH - 10, CUSTOM_PET_DRAW_H);
    const drawW = drawH * (img.naturalWidth / img.naturalHeight);
    const cx = cssW * 0.5, footY = cssH - 3 + tyPx + bob;
    const fxOn = CUSTOM_PET_FX !== 'minimal';
    const showAura = fxOn && !dozing && (dragging || angry);
    const showBurst = fxOn && !dozing && (isHappy || leaping);
    const showWork = fxOn && !dozing && (working || angry);
    const showAmbient = fxOn && !dozing && !showBurst && !showAura && (isWalk || working) && ((Math.floor(tk) % 18) < 5);
    const eyeLevel = dozing ? 0 : (showAura || showBurst || showWork) ? 1.0 : (isWalk || ((Math.floor(tk) % 30) < 9)) ? 0.65 : 0;

    ctx.save();
    ctx.translate(cx, footY);
    if (mirror) ctx.scale(-1, 1);
    if (rot) ctx.rotate(rot);
    ctx.scale(sx, sy);

    if (showAura) cpDrawAuraBack(ctx, drawW, drawH, tk, CUSTOM_PET_FX);
    if (showWork) cpDrawWorkFlames(ctx, drawW, drawH, tk, CUSTOM_PET_FX);
    if (dragging) cpDrawDangle(ctx, img, drawW, drawH, sec, -((mirror ? -1 : 1) * Number(opts.vx || 0)) * 0.42, eyeLevel);
    else if (isWalk) cpDrawWalk(ctx, img, drawW, drawH, tk, eyeLevel);
    else {
      ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
      if (eyeLevel > 0) cpDrawEyeGlow(ctx, drawW, drawH, eyeLevel);
    }
    if (showBurst) cpDrawHandSkill(ctx, drawW, drawH, tk, true);
    else if (showAmbient) cpDrawHandSkill(ctx, drawW, drawH, tk, false);
    ctx.restore();

    if (dozing) {
      const p = (tk % 16) / 16;
      ctx.save();
      ctx.globalAlpha = 0.55 + Math.sin(p * Math.PI) * 0.35;
      ctx.font = 'bold 10px sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'center';
      ctx.fillText(p < 0.5 ? 'z' : 'Z', cx + 16, Math.max(10, footY - drawH + 10 - p * 7));
      ctx.restore();
    }
    return true;
  }
`;

const anchor1 = '  const PALETTES = {};';
if (!code.includes(anchor1)) throw new Error('anchor1 not found');
code = code.replace(anchor1, anchor1 + customHelper);

const origLabelLine = SLOT_LABELS[slot];
if (code.includes(origLabelLine)) {
  const renamed = origLabelLine.replace(/label:\s*'[^']*'/, `label: ${JSON.stringify(label)}`);
  code = code.replace(origLabelLine, renamed);
}

// Disable forced 9s loaf trap if targeting cat or whale
if (slot === 'cat') {
  code = code.replace(
    "if (!isWorker && !clickedAwake && (actor.kind === 'cat' || actor.kind === 'whale') && floor(now / 9000) % 2 === 1) return 'loaf';",
    "if (!isWorker && !clickedAwake && actor.kind === 'whale' && floor(now / 9000) % 2 === 1) return 'loaf';"
  );
  code = code.replace(
    "return !w && now >= (a.awakeUntil || 0) && (streaming || ((a.kind === 'cat' || a.kind === 'whale') && floor(now / 9000) % 2 === 1));",
    "return !w && now >= (a.awakeUntil || 0) && (streaming || (a.kind === 'whale' && floor(now / 9000) % 2 === 1));"
  );
} else if (slot === 'whale') {
  code = code.replace(
    "if (!isWorker && !clickedAwake && (actor.kind === 'cat' || actor.kind === 'whale') && floor(now / 9000) % 2 === 1) return 'loaf';",
    "if (!isWorker && !clickedAwake && actor.kind === 'cat' && floor(now / 9000) % 2 === 1) return 'loaf';"
  );
  code = code.replace(
    "return !w && now >= (a.awakeUntil || 0) && (streaming || ((a.kind === 'cat' || a.kind === 'whale') && floor(now / 9000) % 2 === 1));",
    "return !w && now >= (a.awakeUntil || 0) && (streaming || (a.kind === 'cat' && floor(now / 9000) % 2 === 1));"
  );
}

// Smooth imageRendering on custom slot
const anchorDom = `      cv.width = round(CANVAS_W * dpr);
      cv.height = round(CANVAS_H * dpr);
      if (cv.style) cv.style.transformOrigin = \`\${(OX + 8) * PX}px \${(OY + 10) * PX}px\`;`;
if (!code.includes(anchorDom)) throw new Error('anchorDom not found');
code = code.replace(
  anchorDom,
  `      cv.width = round(CANVAS_W * dpr);
      cv.height = round(CANVAS_H * dpr);
      if (cv.style) {
        if (actor.kind === CUSTOM_PET_SLOT) cv.style.imageRendering = 'auto';
        cv.style.transformOrigin = \`\${(OX + 8) * PX}px \${(OY + 10) * PX}px\`;
      }`
);

// Collar-pivot pendulum transform while dragging
const anchorRotDom = `      // 60fps GPU rot on inner canvas
      const nextRot = snapRot(inspectState ? 0 : effectiveRot(actor, now));
      if (actor.lastDomRot !== nextRot) {
        actor.lastDomRot = nextRot;
        actor.lastRender.lastRot = nextRot;
        if (actor.canvas?.style) actor.canvas.style.transform = nextRot ? \`rotate(\${nextRot}deg)\` : '';
        perfStats.domTransformWrites += 1;
      }`;
if (!code.includes(anchorRotDom)) throw new Error('anchorRotDom not found');
code = code.replace(
  anchorRotDom,
  `      if (actor.kind === CUSTOM_PET_SLOT && actor.canvas?.style) {
        const wantOrigin = actor.dragging ? '48px 24px' : \`\${(OX + 8) * PX}px \${(OY + 10) * PX}px\`;
        if (actor._cpOrigin !== wantOrigin) {
          actor._cpOrigin = wantOrigin;
          actor.canvas.style.transformOrigin = wantOrigin;
          actor.canvas.style.transition = actor.dragging ? 'transform 85ms cubic-bezier(.22,1,.36,1)' : '';
        }
      }
      const rawRot = inspectState ? 0 : effectiveRot(actor, now);
      const nextRot = snapRot(actor.kind === CUSTOM_PET_SLOT && actor.dragging ? clamp(rawRot * 1.45, -24, 24) : rawRot);
      if (actor.lastDomRot !== nextRot) {
        actor.lastDomRot = nextRot;
        actor.lastRender.lastRot = nextRot;
        if (actor.canvas?.style) actor.canvas.style.transform = nextRot ? \`rotate(\${nextRot}deg)\` : '';
        perfStats.domTransformWrites += 1;
      }`
);

// Autonomous patrol + boundary turnaround
if (enablePatrol) {
  const anchorPatrol = `        // Idle patrol step (carries stacked riders)
        if (pose === 'walk' && !a.dragging && !a.stackedOn && !a.leap && now < a.overrideUntil && !reducedMotion && a.walkStepTick !== tickIdx) {
          a.walkStepTick = tickIdx; movedAny = true;
          const { lo, hi } = entBounds(false);
          const stepPx = now < a.passBoostUntil ? 1.4 * 1.55 : 1.4;
          a.x = clamp(a.x + a.patrolDir * stepPx, lo, hi);
          if (a.x <= lo + 2 || a.x >= hi - 2) a.patrolDir *= -1;
          if (hasStack) syncStack();
        }`;
  if (!code.includes(anchorPatrol)) throw new Error('anchorPatrol not found');
  code = code.replace(
    anchorPatrol,
    `        if (a.kind === CUSTOM_PET_SLOT && !a.dragging && !a.stackedOn && !a.leap && !a.ballisticActive && !dozing && !streaming && !reducedMotion && a.y === 0 && !(a.overridePose && now < a.overrideUntil)) {
          if (!a._cpNextRoamAt) a._cpNextRoamAt = now + 1500;
          if (now >= a._cpNextRoamAt) {
            const { lo, hi } = entBounds(false);
            const curDir = a.x <= lo + 24 ? 1 : a.x >= hi - 24 ? -1 : (random() < 0.5 ? -1 : 1);
            const walkDur = 2600 + round(random() * 2600);
            startClip(a, 'walk', walkDur, { patrolDir: curDir, mirror: CUSTOM_PET_FACES === 'left' ? curDir > 0 : curDir < 0 });
            a._cpNextRoamAt = now + walkDur + 2000 + round(random() * 2800);
            pose = 'walk';
          }
        }
        if (pose === 'walk' && !a.dragging && !a.stackedOn && !a.leap && now < a.overrideUntil && !reducedMotion && a.walkStepTick !== tickIdx) {
          a.walkStepTick = tickIdx; movedAny = true;
          const { lo, hi } = entBounds(false);
          const baseStep = a.kind === CUSTOM_PET_SLOT ? 2.4 : 1.4;
          const stepPx = now < a.passBoostUntil ? baseStep * 1.55 : baseStep;
          a.x = clamp(a.x + a.patrolDir * stepPx, lo, hi);
          if (a.x <= lo + 2 || a.x >= hi - 2) {
            a.patrolDir *= -1;
            if (a.kind === CUSTOM_PET_SLOT) a.mirror = CUSTOM_PET_FACES === 'left' ? a.patrolDir > 0 : a.patrolDir < 0;
          }
          if (hasStack) syncStack();
        }`
  );
}

// 60fps drag animation loop
const anchorDragStart = `          ent.ballisticActive = false; ent.dragging = true;
          syncDirectMotionDomAttr(ent, domNode); syncMascotDragRootAttr();`;
if (!code.includes(anchorDragStart)) throw new Error('anchorDragStart not found');
code = code.replace(
  anchorDragStart,
  `          ent.ballisticActive = false; ent.dragging = true;
          syncDirectMotionDomAttr(ent, domNode); syncMascotDragRootAttr();
          if (!mini && ent.kind === CUSTOM_PET_SLOT && !ent._cpDragRaf) {
            const dragAnimStep = () => {
              if (!ent.dragging || disposed || !ent.canvas || ent.canvas.isConnected === false) { ent._cpDragRaf = 0; return; }
              const tNow = nowMs();
              if (tNow - lastMoveT > 28) {
                ent.vx *= 0.86; ent.rot *= 0.84;
                if (abs(ent.rot) < 0.25) ent.rot = 0;
                applyActorTransform(ent, tNow);
              }
              renderCustomPetActor(ent.canvas, dpr, {
                ctx: ent._ctx, mirror: !!ent.mirror, tyPx: 0, sqW: 0, sqH: 0,
                pose: 'dangle', tickIdx, dragging: true, leaping: false, dozing: false, vx: ent.vx, streaming: !!streaming, patrolDir: ent.patrolDir
              });
              ent._cpDragRaf = rAF(dragAnimStep);
            };
            ent._cpDragRaf = rAF(dragAnimStep);
          }`
);

// Frame cache key & render dispatch
const anchorFrameIdx = '        const frameIdx = computeLayersFrameIdx(layers);';
if (!code.includes(anchorFrameIdx)) throw new Error('anchorFrameIdx not found');
code = code.replace(
  anchorFrameIdx,
  '        const frameIdx = a.kind === CUSTOM_PET_SLOT ? `cp_fx:${CUSTOM_PET_IMG_READY ? 1 : 0}:${effectivePose}:${tickIdx % 60}:${a.dragging ? 1 : 0}:${a.leap ? 1 : 0}:${streaming ? 1 : 0}:${a.patrolDir > 0 ? 1 : 0}` : computeLayersFrameIdx(layers);'
);

const anchorRender = `          renderPixelLayers(a.canvas, dpr, OX, OY, PX, PALETTES[a.kind], layers, {
            ctx: a._ctx, mirror: flip, tyPx: snappedTy, sqW, sqH, rotDeg: 0, colorResolver, overlayPainter, rimPainter,
          });`;
if (!code.includes(anchorRender)) throw new Error('anchorRender not found');
code = code.replace(
  anchorRender,
  `          const drewCustom = a.kind === CUSTOM_PET_SLOT && renderCustomPetActor(a.canvas, dpr, {
            ctx: a._ctx, mirror: flip, tyPx: snappedTy, sqW, sqH, pose: effectivePose, tickIdx, dragging: a.dragging, leaping: !!a.leap, dozing, vx: a.vx, streaming: !!streaming, patrolDir: a.patrolDir, onImgReady: () => { if (!disposed && a.lastRender) { a.lastRender.poseKey = null; a.lastRender.ek = null; renderAllFrames(); } }
          });
          if (!drewCustom) {
            renderPixelLayers(a.canvas, dpr, OX, OY, PX, PALETTES[a.kind], layers, {
              ctx: a._ctx, mirror: flip, tyPx: snappedTy, sqW, sqH, rotDeg: 0, colorResolver, overlayPainter, rimPainter,
            });
          }`
);

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, code, 'utf8');
execFileSync(process.execPath, ['--check', outPath], { stdio: 'inherit' });
console.log(`[OK] Syntax verified: ${outPath} (png=${pngBuf.length}B, rig=${Buffer.byteLength(code, 'utf8')}B, slot=${slot}, fx=${fxPreset})`);

if (verifyDir) {
  const cdp = require(path.join(verifyDir, 'cdp.js'));
  const expr = cdp.buildMascotChannelExpression({ mascot: 'quad-minis', features: { mascot: true } });
  new vm.Script(expr, { filename: 'verify-custom-mascot-bundle.js' });
  console.log(`[OK] Obsidian Prism bundle compiled: ${Buffer.byteLength(expr, 'utf8')}B`);
}
