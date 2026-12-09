import * as THREE from 'three';
import { blobURL, preload } from './assets.js';
import { shared } from './metal.js';
import { Post } from './post.js';
import { World } from './world.js';
import { Hud } from './hud.js';

const C = window.SHAKSDEN, still = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(hover:none)').matches;
const { clamp, lerp } = THREE.MathUtils, body = document.body, canvas = document.getElementById('gl');

function start() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance', premultipliedAlpha: true }); } catch { body.classList.add('flat'); document.documentElement.style.overflow = 'auto'; const no = () => {}; new Hud(C, { go: no, openActive: no, close: async () => {}, joined: no, focus: no, openBy: no }); return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false;
  const q = { still, embers: touch ? 2600 : 8000, dprMax: touch ? Math.min(devicePixelRatio, 1.75) : clamp(devicePixelRatio, 1.3, 2), dpr: 1 }; q.dpr = Math.min(q.dprMax, 1.6);
  const post = new Post(renderer, shared), world = new World(post, C, q);

  /* ---------- scroll: weighty, snaps gently. The end leads back to the landing page; the landing page is the top, so you can't scroll up past it ---------- */
  const PX = 640; let S = 0, target = 0, vel = 0, lastInput = -1e9, dir = 0, cut = null, opened = null, landed = 0, wheeled = 0;
  const N = () => world.N, mod = (x) => ((x % N()) + N()) % N();
  const push = (px) => { if (cut || opened) return; target += px / PX; dir = Math.sign(px) || dir; lastInput = performance.now(); target = clamp(clamp(target, S - 2.2, S + 2.2), 0, N()); };
  const step = (d) => { if (cut || opened) return; target = clamp(Math.round(target) + d, 0, N()); lastInput = -1e9; dir = 0; };
  const to = (i) => { target = i === 0 && S > N() / 2 ? N() : i; dir = 0; lastInput = -1e9; };
  addEventListener('wheel', (e) => { if (opened) return; e.preventDefault(); const now = performance.now(), gap = now - wheeled; wheeled = now; if (landed) { if (gap < 250 && now - landed < 1500) return; landed = 0; } push(clamp(e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1), -260, 260)); }, { passive: false });
  let ty = null, tx = 0, tv = 0, moved = 0;
  addEventListener('touchstart', (e) => { ty = e.touches[0].clientY; tx = e.touches[0].clientX; tv = 0; moved = 0; }, { passive: true });
  addEventListener('touchmove', (e) => { if (opened || ty === null) return; if (e.cancelable && !e.target.closest('input')) e.preventDefault(); const y = e.touches[0].clientY, x = e.touches[0].clientX, d = ty - y + (tx - x) * 0.9; ty = y; tx = x; tv = lerp(tv, d, 0.5); moved += Math.abs(d); push(d * 2.1); }, { passive: false });
  addEventListener('touchend', () => { if (ty !== null && Math.abs(tv) > 2) push(tv * 14); ty = null; }, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (opened) api.close(); return; }
    if (opened || e.target.matches('input')) return;
    if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.target.matches('button,a'))) { e.preventDefault(); step(1); }
    if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); step(-1); }
    if (e.key === 'Home') to(0); if (e.key === 'End') to(N() - 1);
    if (e.key === 'Enter' && e.target === body) { if (Math.round(mod(S)) % N() === 0) api.start(); else api.openActive(); }
  });

  /* ---------- pointer ---------- */
  const mouse = new THREE.Vector2(), mt = new THREE.Vector2(); let down = null;
  const ret = document.getElementById('reticle'), fine = matchMedia('(hover:hover) and (pointer:fine)').matches; if (fine) body.classList.add('aim');
  addEventListener('pointermove', (e) => { mt.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); if (fine) { ret.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`; ret.classList.add('on'); ret.classList.toggle('ui', !!e.target.closest?.('button,a')); ret.classList.toggle('type', !!e.target.closest?.('input,video')); } });
  document.addEventListener('pointerleave', () => ret.classList.remove('on'));
  addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, ui: !!e.target.closest('button,a,input,form,.menu,#detail') }; moved = 0; });
  addEventListener('pointerup', (e) => { if (!down || down.ui || opened || cut || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) return; mt.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); const p = world.pick(mt.x, mt.y); if (!p) return; if (Math.abs(p.stop - mod(S)) > 0.6) to(p.stop); else open(p); });

  /* ---------- the slash ---------- */
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
  const tween = (ms, fn) => new Promise((r) => { const t0 = performance.now(); const f = (t) => { const k = clamp((t - t0) / ms, 0, 1); fn(k); k < 1 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
  async function open(p) {
    if (cut || opened) return; cut = p; hud.fillDetail(p, blobURL); body.classList.add('cut'); document.getElementById('detail').setAttribute('aria-hidden', 'false');
    if (still) { post.u.uFade.value = 0; } else { await tween(170, (k) => (post.u.uLine.value = k * 1.8)); shake = 1; await tween(620, (k) => (post.u.uSplit.value = ease(k) * 1.15)); }
    opened = p; cut = null; canvas.style.display = 'none'; world.paused = true; body.classList.add('open'); hud.opened();
  }
  async function close() {
    if (!opened) return; hud.closing(); const p = opened; canvas.style.display = ''; world.paused = false; body.classList.remove('open'); opened = null; cut = p;
    if (!still) await tween(430, (k) => (post.u.uSplit.value = (1 - k * k * k) * 1.15));
    post.u.uSplit.value = 0; post.u.uLine.value = 0; shake = 1; glitch = 1; body.classList.remove('cut'); document.getElementById('detail').setAttribute('aria-hidden', 'true'); cut = null;
  }
  const find = (kind, i) => world.panels.find((p) => p.kind === kind && p.i === +i);
  const api = {
    go: (id) => { const i = world.stops.findIndex((s) => s.id === id); if (i >= 0) to(i); }, openActive: () => world.active && open(world.active), close,
    start: () => { if (cut || opened) return; world.charge = 1.6; shake = 1; glitch = 0.9; setTimeout(() => step(1), still ? 0 : 420); }, joined: () => { if (mod(S) > N() - 1.6) world.ripple(); glitch = 0.6; },
    focus: (k, i) => { const p = find(k, i); if (p) to(p.stop); }, openBy: (k, i) => { const p = find(k, i); if (p) { to(p.stop); open(p); } },
  };

  /* ---------- the manifesto: big type in front of the sword ---------- */
  let inkP = -1;
  function drawInk(p) {
    if (p === inkP) return; inkP = p; const c = world.inkCanvas, d = Math.min(q.dpr, 1.5), W = Math.round(innerWidth * d), H = Math.round(innerHeight * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; world.ink.dispose(); }
    const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); if (p <= 0) { world.ink.needsUpdate = true; return; }
    const tall = W / H < 0.95, L = C.headline.map((s) => s.toUpperCase()), longest = Math.max(...L.map((s) => s.length)), fs = Math.min((W * (tall ? 0.90 : 0.56)) / (longest * 0.6), H * (tall ? 0.085 : 0.145)), x0 = W * (tall ? 0.05 : 0.042), y0 = H * (tall ? 0.15 : 0.16) + fs * 0.8;
    const type = (s, px, py, n) => { let o = ''; for (let i = 0; i < s.length; i++) { const k = n - i; o += k > 3 ? s[i] : k > 0 && s[i] !== ' ' ? '/\\|<>-_=+#%01'[(Math.random() * 13) | 0] : ' '; } x.fillText(o, px, py); };
    x.font = `400 ${fs}px 'Kode Mono'`; const show = (i) => (p * 1.5 - i * 0.12) * L[i].length * 1.3, y = (i) => y0 + i * fs * 1.02;
    x.globalCompositeOperation = 'lighter'; x.fillStyle = x.shadowColor = '#0f0'; x.shadowBlur = fs * 0.30; L.forEach((s, i) => { const n = Math.floor(show(i)) - 3; if (n > 0) x.fillText(s.slice(0, n), x0, y(i)); }); // halo
    x.globalCompositeOperation = 'source-over'; x.shadowBlur = 0; x.shadowColor = 'transparent'; L.forEach((s, i) => { x.fillStyle = i === L.length - 1 ? '#f00' : '#fff'; type(s, x0, y(i), show(i)); });
    world.ink.needsUpdate = true;
  }

  /* ---------- size ---------- */
  function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(q.dpr); renderer.setSize(w, h, false); world.resize(w, h); post.resize(w, h, q.dpr); inkP = -1; }
  addEventListener('resize', resize); resize();
  const hud = new Hud(C, api);

  /* ---------- frame ---------- */
  let last = performance.now(), T = 0, shake = 0, glitch = 0, nextGlitch = 5, slow = 0, frames = 0, raises = 0, locked = null, born = null; world.fadeIn = 1;
  function tick(now) {
    if (!dbg) requestAnimationFrame(tick); const raw = (now - last) / 1000; last = now; if (opened) return; const dt = clamp(raw, 0.001, 0.05); T += dt; advance(dt); draw(dt);
    // keep it smooth: drop resolution when frames run long, raise it again when there's room
    if (!dbg && document.visibilityState === 'visible' && raw < 0.4) {
      slow += raw; if (++frames >= 40) {
        const ms = (slow / frames) * 1000; frames = slow = 0;
        if (ms > 22 && q.dpr > 0.75) { q.dpr = Math.max(0.75, q.dpr * (ms > 40 ? 0.7 : 0.85)); resize(); } else if (ms < 12 && q.dpr < q.dprMax && raises < 2) { raises++; q.dpr = Math.min(q.dprMax, q.dpr * 1.15); resize(); }
      }
    }
  }
  function advance(dt) {
    if (performance.now() - lastInput > 150 && ty === null && !cut) { const f = target - Math.floor(target), g = dir > 0 ? (f > 0.2 ? Math.ceil(target) : Math.floor(target)) : dir < 0 ? (f < 0.8 ? Math.floor(target) : Math.ceil(target)) : Math.round(target); target = lerp(target, g, 1 - Math.exp(-dt * 4)); }
    const before = S; S = lerp(S, target, 1 - Math.exp(-dt * (still ? 14 : 5.2))); S = clamp(S, before - 11 * dt, before + 11 * dt); if (S > N() - 0.5) target = N(); // the landing page is in sight: finish the trip
    vel = lerp(vel, clamp(((S - before) / dt) * 0.16, -1, 1), 1 - Math.exp(-dt * 9)); if (S > N() - 0.004) { S = target = 0; dir = 0; landed = performance.now(); } // back at the top: swallow what's left of the scroll that got here mouse.lerp(mt, 1 - Math.exp(-dt * 6));
  }
  function draw(dt) {
    const s = mod(S); shared.uTime.value = T; shared.uMouse.value.copy(mouse); born ??= T; world.fadeIn = still ? 0 : 1 - clamp((T - born) / 1.6, 0, 1) ** 0.7;
    if (!still && T > nextGlitch) { glitch = 0.5 + Math.random() * 0.4; nextGlitch = T + 6 + Math.random() * 7; } glitch = Math.max(0, glitch - dt * 3.6); shake = Math.max(0, shake - dt * 3);
    const u = post.u; u.uVel.value = still ? 0 : vel; u.uGlitch.value = still ? 0 : Math.max(0, glitch) ** 1.5; shared.uFlash.value = still ? 0 : Math.max(0, glitch - 0.25) * 0.6;
    drawInk(Math.round(clamp((s - 0.45) / 0.5, 0, 1) * (s < 2 ? 1 : 0) * 60) / 60);
    if (!touch || down) { const h = cut ? null : world.pick(mt.x, mt.y); if (h !== world.hover) { world.hover = h; ret.classList.toggle('lock', !!h); } }
    world.update(s, still ? 0 : vel, T, dt, mouse); if (world.active !== locked) { locked = world.active; if (locked && !still && !cut) { glitch = Math.max(glitch, 0.32); shake = Math.max(shake, 0.22); } } // a small hit as each panel locks on
    if (shake > 0 && !still) { world.cam.position.x += Math.sin(T * 91) * 0.05 * shake; world.cam.position.y += Math.cos(T * 77) * 0.05 * shake; world.cam.updateMatrixWorld(); }
    post.render(world.scene, world.cam);
    const i = Math.round(s) % N(), st = world.stops[i]; hud.state(s > N() - 0.06 ? 'home' : s > N() - 0.85 ? 'void' : st.id, world.active, s / N(), Math.max(0, -world.camY * 2.4)); hud.frame(T, dt, vel, still);
  }
  const dbg = location.hash === '#debug'; if (dbg) window.__dbg = { world, post, q, show(s, t = 12, m = [0.1, 0.1]) { S = target = s; T = t; born = -9; nextGlitch = 1e9; vel = 0; mt.set(...m); mouse.copy(mt); for (let i = 0; i < 40; i++) { world.update(mod(S), 0, T, 0.05, mouse); } inkP = -1; T = t; shared.uTime.value = t; draw(0.05); return world.N; }, open: (i) => open(world.panels[i]), close, set: (k, v) => { post.u[k].value = v; } };
  if (!dbg) requestAnimationFrame(tick); else window.__ready = true;
  if (!touch) setTimeout(() => { for (const v of Object.values(world.videos)) v.el.preload = 'auto'; }, 2500); // fetch the footage once the landing page is up
}
Promise.all([document.fonts.load("400 40px 'Kode Mono'"), document.fonts.load("500 40px 'Kode Mono'"), document.fonts.load("600 40px 'Kode Mono'"), document.fonts.load("400 20px 'Saira Stencil One'")]).catch(() => {})
  .then(() => preload((k) => { document.getElementById('load').style.transform = `scaleX(${0.08 + 0.92 * k})`; }))
  .then(() => { body.classList.remove('wait'); start(); }, (e) => { console.error('[SHAKSDEN]', e); document.getElementById('load').insertAdjacentHTML('afterend', '<p class="lost">Connection lost. <a href="">Try again</a></p>'); });
