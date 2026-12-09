// Everything that isn't 3D: navigation bar, menu, forms, detail pages, hidden index for keyboards and screen readers.
const $ = (s, r = document) => r.querySelector(s), el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const SAFE = (u) => (/^(https?:|mailto:|#|\/)/i.test(u || '') ? u : '');
const GLYPHS = '/\\|<>-_=+*#%01';
// The line under each area title is the site's own section line.
const LINES = { event: 'Unmarked locations', resident: 'The core operators', set: 'Captured live', footage: 'Filmed in the dark', apparel: 'Wear the noise', signup: 'Join the community' }, LAST = 'Enter the Den';
const NAMES = { event: 'Operations', resident: 'Residents', set: 'Sets', footage: 'Footage', apparel: 'Apparel' };

// Text arrives by flickering through random characters, left to right.
export function scramble(node, text, ms = 520) {
  cancelAnimationFrame(node._sc); const t0 = performance.now();
  const run = (t) => { const p = Math.min(1, (t - t0) / ms), k = Math.floor(p * text.length); let s = text.slice(0, k); for (let i = k; i < Math.min(text.length, k + 4); i++) s += text[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0]; node.textContent = p < 1 ? s : text; if (p < 1) node._sc = requestAnimationFrame(run); };
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) node.textContent = text; else run(t0);
}

export async function submitSignup(email, url, to) {
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, msg: 'Enter a valid email' };
  if (!url) { location.href = `mailto:${to}?subject=${encodeURIComponent('Sign me up')}&body=${encodeURIComponent(`Add me to the SHAKSDEN list: ${email}`)}`; return { ok: true, msg: 'Press send in your email app to join' }; } // no mailing list yet: the visitor emails you instead
  try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ email }) }); if (!r.ok) throw new Error(r.status); return { ok: true, msg: '✓ You’re on the list — watch your inbox' }; } catch { return { ok: false, msg: 'That didn’t go through. Try again.' }; }
}

const sec0 = (id, panel) => (id === 'signup' ? 'signup' : panel ? panel.kind : '');

export class Hud {
  constructor(c, api) {
    this.c = c; this.api = api; const mark = $('#mark').innerHTML;
    $('.coords').innerHTML = c.coords.map(esc).join('<br>'); $('.home .tag').textContent = c.tagline; $('.statusline').innerHTML = `<b>●</b> ${esc(c.status)}`;
    $('.facts').innerHTML = c.facts.map((f) => `<p data-t="${esc(f.replace('\n', ' / '))}">${esc(f).replace('\n', '<br>')}</p>`).join('');
    $('.brand').insertAdjacentHTML('afterbegin', mark); $('#detail .mk').innerHTML = mark; $('#detail svg').classList.add('mark');
    const list = $('.menu .list'); for (const [id, name] of Object.entries(NAMES)) list.append(el(`<button class="ln" data-go="${id}">${name}</button>`));
    $('.foot').innerHTML = [...c.social.map((s) => (SAFE(s.link) ? `<a href="${esc(s.link)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : `<span>${esc(s.name)}</span>`)), `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`, '<span>© MMXXVI — All frequencies reserved</span>'].join('');
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) { e.preventDefault(); $('.menu').classList.remove('show'); $('.toggle').setAttribute('aria-expanded', 'false'); if (document.body.classList.contains('open')) api.close().then(() => api.go(b.dataset.go)); else api.go(b.dataset.go); } });
    $('.toggle').onclick = () => { const on = $('.menu').classList.toggle('show'); $('.toggle').setAttribute('aria-expanded', on); };
    $('#close').onclick = () => api.close(); document.addEventListener('click', (e) => { if (e.detail) e.target.closest('#hud button')?.blur(); if (e.target.closest('[data-open-active]')) api.openActive(); if (e.target.closest('[data-next]')) api.start(); });
    for (const f of document.querySelectorAll('form')) f.addEventListener('submit', async (e) => { e.preventDefault(); const i = $('input', f), m = f.parentElement.querySelector('.msg'); const r = await submitSignup(i.value.trim(), c.signupUrl, c.email); scramble(m, r.msg.toUpperCase(), 400); if (r.ok) { i.value = ''; api.joined(); } else i.focus(); });
    this.buildIndex(); this.bar();
  }
  // Real headings and buttons, so keyboards, screen readers and search engines get everything in the 3D world.
  buildIndex() {
    const c = this.c, li = (kind, i, text) => `<li><button data-open="${kind}:${i}">${esc(text)}</button></li>`;
    $('.index').innerHTML = `<h1>SHAKSDEN</h1><p>${esc(c.headline.join(' '))}. ${esc(c.tagline)}. ${esc(c.status)}.</p>` +
      `<h2>Operations</h2><ul>${c.events.map((e, i) => li('event', i, `${e.name}, ${e.day} ${e.month}. ${e.lineup}. ${e.venue}, ${e.area}`)).join('')}</ul>` +
      `<h2>Residents</h2><ul>${c.residents.map((e, i) => li('resident', i, `${e.name}, ${e.genre}`)).join('')}</ul>` +
      `<h2>Recorded sets</h2><ul>${c.sets.map((e, i) => li('set', i, `${e.title}, ${e.by}`)).join('')}</ul>` +
      `<h2>From the floor</h2><ul>${c.footage.map((e, i) => li('footage', i, e.title)).join('')}</ul>` +
      `<h2>Apparel</h2><ul>${c.apparel.map((e, i) => li('apparel', i, `${e.name}, ${e.price}`)).join('')}</ul><p>${esc(c.email)}</p>`;
    $('.index').addEventListener('focusin', (e) => e.target.dataset.open && this.api.focus(...e.target.dataset.open.split(':')));
    $('.index').addEventListener('click', (e) => e.target.dataset.open && this.api.openBy(...e.target.dataset.open.split(':')));
  }
  bar() {
    const cv = $('.bar canvas'), d = Math.min(devicePixelRatio, 2); this.rx = cv.getContext('2d'); cv.width = 248 * d; cv.height = 54 * d; this.rx.scale(d, d);
    this.drops = Array.from({ length: 34 }, () => ({ x: 30 + Math.random() * 188, y: Math.random() * 54, l: 3 + Math.random() * 9, v: 14 + Math.random() * 34, a: Math.random() })); this.bend = 0;
  }
  frame(t, dt, vel, still) {
    this.bend += (Math.max(-9, Math.min(9, vel * 26)) - this.bend) * Math.min(1, dt * 7); const b = this.bend, W = $('.bar').clientWidth, h = 44, r = 22, y = 8;
    $('.bar .shape path').setAttribute('d', `M${r} ${y} Q${W / 2} ${y + b} ${W - r} ${y} A${r} ${r} 0 0 1 ${W - r} ${y + h} Q${W / 2} ${y + h + b} ${r} ${y + h} A${r} ${r} 0 0 1 ${r} ${y}Z`);
    const w = $('.bar .wave'), ww = w.clientWidth, amp = 1.6 + Math.min(5, Math.abs(vel) * 14); let p = ''; for (let x = 0; x <= ww; x += 2) { const e = Math.sin((x / ww) * Math.PI); p += `${x ? 'L' : 'M'}${x} ${(7 + Math.sin(x * 0.28 + t * 3.2) * amp * e).toFixed(2)}`; } $('path', w).setAttribute('d', p);
    const g = this.rx; g.clearRect(0, 0, 248, 54); for (const k of this.drops) { if (!still) k.y += k.v * dt * (1 + Math.abs(vel) * 4); if (k.y > 54) { k.y = -8; k.x = 24 + Math.random() * 200; } g.fillStyle = `rgba(255,${70 + 90 * k.a},${80 + 90 * k.a},${(0.55 * (1 - k.y / 54) * (0.3 + k.a * 0.7)).toFixed(3)})`; g.fillRect(k.x, k.y, 1, k.l); }
  }
  // Game-style area title, shown the first time you enter each section.
  area(id) {
    if (id === this.areaId) return; this.areaId = id; this.seen ??= new Set(); if (this.seen.has(id)) return; if (id) this.seen.add(id); const a = $('.area'), kinds = Object.keys(NAMES), i = kinds.indexOf(id); a.classList.remove('go'); if (!id || !LINES[id]) return;
    $('small', a).textContent = i >= 0 ? `Level ${String(i + 1).padStart(2, '0')}` : 'Final level'; $('em', a).textContent = LINES[id]; void a.offsetWidth; a.classList.add('go'); scramble($('b', a), i >= 0 ? NAMES[id] : LAST, 520);
  }
  state(id, panel, f, depth) {
    const sec = id === 'void' ? 'void' : id === 'home' ? 'home' : id === 'signup' ? 'signup' : id === 'manifesto' ? 'manifesto' : 'work';
    const top = `calc(${(f * 100).toFixed(2)}% - ${(f * 28).toFixed(1)}px)`; $('.rail i').style.top = top; const dp = $('.rail span'); dp.style.top = top; dp.style.opacity = depth > 4 ? 1 : 0; dp.textContent = `−${String(Math.round(depth)).padStart(3, '0')}m`;
    this.area(sec0(id, panel));
    if (sec !== this.sec) {
      this.sec = sec; $('.coords').classList.toggle('on', sec === 'home'); $('.home').classList.toggle('on', sec === 'home'); $('.statusline').classList.toggle('on', sec === 'home'); $('.facts').classList.toggle('on', sec === 'manifesto'); $('.menu').classList.toggle('on', sec === 'work'); $('.altar').classList.toggle('on', sec === 'signup'); $('.toggle').classList.toggle('on', sec === 'work' || sec === 'manifesto'); $('.menu').classList.remove('show');
      if (sec === 'work') for (const b of document.querySelectorAll('.menu .ln')) scramble(b, b.textContent.length ? NAMES[b.dataset.go] : '', 420); if (sec === 'signup') scramble($('.altar h2'), 'Sign up', 420); if (sec === 'home') scramble($('.home .tag'), this.c.tagline, 700);
    }
    $('.where').classList.toggle('on', sec === 'work' && !!panel); const key = panel ? panel.kind + panel.i : ''; if (key !== this.key) { this.key = key; for (const b of document.querySelectorAll('.menu .ln')) b.classList.toggle('now', !!panel && b.dataset.go === panel.kind); if (panel) { scramble($('.where b'), panel.data.name || panel.data.title, 380); $('.where span').textContent = `${NAMES[panel.kind]} ${String(panel.i + 1).padStart(2, '0')}/${String(panel.n).padStart(2, '0')}`; } }
  }
  fillDetail(p, blobURL) {
    const d = p.data, k = `<p class="k">${NAMES[p.kind]}<span>${String(p.i + 1).padStart(2, '0')}/${String(p.n).padStart(2, '0')}</span></p>`, soon = '<button class="go" disabled>Coming soon</button>';
    const link = (u, t) => (SAFE(u) ? `<a class="go" href="${esc(u)}" target="_blank" rel="noopener">${t}</a>` : soon);
    const rows = (o) => `<dl>${Object.entries(o).filter(([, v]) => v).map(([a, v]) => `<div><dt>${a}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
    let html = '', cls = '';
    if (p.kind === 'event') html = `<div>${k}<h2>${esc(d.name)}</h2><p class="sub">${esc(d.lineup)}</p>${rows({ Venue: d.venue, Area: d.area, Doors: '22:00 → 06:00+', Sound: d.tags.join(' · '), Tickets: d.tickets ? 'On sale' : 'Coming soon' })}${SAFE(d.tickets) ? link(d.tickets, 'Tickets') : '<button class="go" data-go="signup">Notify me</button>'}</div><div class="big">${esc(d.day)}<small>${esc(d.month)}</small></div>`;
    if (p.kind === 'resident') html = `<div>${k}<h2>${esc(d.name)}</h2><p class="sub">${esc(d.genre)}</p>${rows({ Unit: String(p.i + 1).padStart(2, '0'), SoundCloud: d.link ? 'Live' : 'Coming soon' })}${link(d.link, 'SoundCloud ↗')}</div><img class="face" src="${blobURL('face' + ((p.i % 6) + 1))}" alt="">`;
    if (p.kind === 'set') html = `<div>${k}<h2>${esc(d.title)}</h2><p class="sub">${esc(d.by)}</p><p style="margin:26px 0"></p>${link(d.link, 'Listen ↗')}</div><div class="big">${String(p.i + 1).padStart(2, '0')}<small>Archive</small></div>`;
    if (p.kind === 'apparel') html = `<div>${k}<h2>${esc(d.name)}</h2><p class="sub">${esc(d.price)}</p>${rows({ Run: 'Limited', Status: d.link ? d.tag || 'Available' : 'Coming soon' })}${link(d.link, 'Acquire ↗')}</div><img src="${blobURL(d.image)}" alt="${esc(d.name)}">`;
    if (p.kind === 'footage') { cls = 'film'; html = `<div class="tx"><div>${k}<h2>${esc(d.title)}</h2></div></div><video src="${blobURL(d.video)}" controls muted playsinline loop></video>`; }
    const b = $('#detail .body'); b.className = 'body ' + cls; b.innerHTML = html; $('#detail').scrollTop = 0; $('#detail').setAttribute('aria-label', d.name || d.title);
  }
  opened() { $('.index').inert = true; const v = $('#detail video'); if (v) v.play().catch(() => {}); $('#close').focus({ preventScroll: true }); }
  closing() { $('.index').inert = false; const v = $('#detail video'); if (v) v.pause(); }
}
