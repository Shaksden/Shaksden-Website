// Draws the type that sits inside each glass panel.
import * as THREE from 'three';
const MONO = "'Kode Mono', monospace", WHITE = '#f4f1f1', RED = '#ff2a37';

function wrap(x, text, max) {
  const out = []; let line = '';
  for (const word of text.split(' ')) { const t = line ? line + ' ' + word : word; if (x.measureText(t).width > max && line) { out.push(line); line = word; } else line = t; }
  return [...out, line];
}
// Largest size at which the text fits the box, wrapped.
function fit(x, text, w, h, max, weight = 400) {
  for (let s = max; s > 20; s -= 2) { x.font = `${weight} ${s}px ${MONO}`; const L = wrap(x, text, w); if (L.length * s * 1.0 <= h && L.every((l) => x.measureText(l).width <= w)) return { s, L }; }
  return { s: 20, L: [text] };
}
function spaced(x, text, px, py, gap) { x.letterSpacing = gap + 'px'; x.fillText(text, px, py); x.letterSpacing = '0px'; }
function button(x, label, px, py, s, right) {
  x.font = `600 ${s}px ${MONO}`; x.letterSpacing = s * 0.08 + 'px'; const w = x.measureText(label).width + s * 2, h = s * 2.3, c = s * 0.8; if (right) px -= w;
  x.fillStyle = '#ec1a27'; x.beginPath(); x.moveTo(px, py); x.lineTo(px + w - c, py); x.lineTo(px + w, py + c); x.lineTo(px + w, py + h); x.lineTo(px + c, py + h); x.lineTo(px, py + h - c); x.fill();
  x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(label, px + s, py + h / 2 + s * 0.05); x.textBaseline = 'alphabetic'; x.letterSpacing = '0px'; return w;
}

// item: { kicker, count, title, sub, meta, tags, big, bigSub, cta, price }
export function panelType(item, w, h, opts = {}) {
  const S = opts.res ?? 400, W = Math.round(w * S), H = Math.round(h * S), c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.textBaseline = 'alphabetic';
  const u = Math.min(W, H) / 100, pad = u * 8, tall = H > W * 1.02;
  if (!item.low) { x.fillStyle = RED; x.font = `500 ${u * 3.5}px ${MONO}`; spaced(x, item.kicker.toUpperCase(), pad + u * 4, pad + u * 3, u * 0.35); }
  if (item.count) { x.fillStyle = WHITE; x.textAlign = 'right'; x.font = `400 ${u * 3.5}px ${MONO}`; x.fillText(item.count, W - pad, pad + u * 3); x.textAlign = 'left'; }

  const bx = opts.split && !tall ? W * 0.43 : pad, bw = W - bx - pad;
  let y = H - pad;
  // bottom row
  if (item.cta) { button(x, item.cta.toUpperCase(), W - pad, H - pad - u * 8.6, u * 3.8, true); }
  if (item.price) { x.fillStyle = WHITE; x.font = `400 ${u * (tall ? 9 : 11)}px ${MONO}`; x.fillText(item.price, pad, H - pad); }
  if (item.big) {
    x.fillStyle = WHITE; const bs = u * (tall ? 27 : 33); x.font = `400 ${bs}px ${MONO}`; const by = tall ? pad + u * 31 : H - pad; x.fillText(item.big, pad - u, by); const ww = x.measureText(item.big).width;
    x.fillStyle = RED; x.font = `500 ${u * 4.4}px ${MONO}`; const [m, yy] = item.bigSub.toUpperCase().split(' '); x.fillText(m, pad + ww + u * 1.4, by - bs * 0.5); x.fillText(yy ?? '', pad + ww + u * 1.4, by - bs * 0.5 + u * 5.4);
  }
  if (item.cta || item.price) y -= u * (tall ? 15 : 14);
  if (item.tags?.length) {
    x.font = `500 ${u * 3.1}px ${MONO}`; let tx = bx; const rows = []; 
    for (const t of item.tags) { const tw = x.measureText(t.toUpperCase()).width + u * 3.4; if (tx + tw > W - pad) break; rows.push([t, tx, tw]); tx += tw + u * 1.6; }
    for (const [t, px, tw] of rows) { x.strokeStyle = 'rgba(255,42,55,.8)'; x.lineWidth = u * 0.25; x.strokeRect(px, y - u * 5.4, tw, u * 5.4); x.fillStyle = WHITE; x.fillText(t.toUpperCase(), px + u * 1.7, y - u * 1.65); }
    y -= u * 9.5;
  }
  if (item.meta) { x.fillStyle = 'rgba(244,241,241,.82)'; x.font = `400 ${u * 3.8}px ${MONO}`; for (const l of wrap(x, item.meta.toUpperCase(), bw).reverse()) { x.fillText(l, bx, y); y -= u * 4.7; } y -= u * 0.6; }
  if (item.sub) { x.fillStyle = '#ffc9cc'; x.font = `500 ${u * 4.2}px ${MONO}`; for (const l of wrap(x, item.sub.toUpperCase(), bw).reverse()) { x.fillText(l, bx, y); y -= u * 5.2; } y -= u * 2.4; }
  const t = fit(x, item.title.toUpperCase(), bw, item.titleMax ? u * item.titleMax : u * 40, u * (item.titleSize ?? 17)); x.fillStyle = WHITE; x.font = `400 ${t.s}px ${MONO}`;
  for (const l of t.L.reverse()) { x.fillText(l, bx, y); y -= t.s * 1.0; }
  if (item.low) { x.fillStyle = '#ff5a64'; x.font = `500 ${u * 4.4}px ${MONO}`; spaced(x, item.kicker.toUpperCase(), bx, y - u * 0.5, u * 0.3); }
  if (item.wave) drawWave(x, W, H, u, item.wave);

  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace; tex.premultiplyAlpha = true; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}
function drawWave(x, W, H, u, seed) {
  const n = 96, x0 = W * 0.08, w = W * 0.84, cy = H * 0.30; let r = seed * 999; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const e = Math.sin((i / n) * Math.PI) ** 0.6, h = u * (2 + 17 * e * (0.25 + 0.75 * rnd()) * (i % 8 === 0 ? 1.15 : 0.8)); x.fillStyle = i < n * 0.34 ? '#ff2a37' : 'rgba(244,241,241,.5)'; x.fillRect(x0 + (w * i) / n, cy - h / 2, (w / n) * 0.45, h); }
}
