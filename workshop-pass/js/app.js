/* ============================================================================
   Innovation Week ’27 Workshop pass: shared UI
   App bars, footer, toasts, time and status helpers, the QR renderer and the
   workshop illustrations. Loaded on every page after mock-api.js.
   ============================================================================ */
(() => {
  'use strict';

  const IW = (window.IW = {});
  const INK = '#1B1A33', DARK = '#2F2D4D', METAL = '#C9CCD8', BLUE = '#2B59C3', AMBER = '#F5A623',
    AMBER2 = '#FFC85A', SKY = '#5DA9E9', GREEN = '#3DBE6B', RED = '#E5483A', TEAL = '#1C8C92', ROSE = '#FF9FB2', LILAC = '#B9A8FF';

  /* ---------- Small helpers ---------- */
  IW.$ = (sel, root) => (root || document).querySelector(sel);
  IW.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  IW.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  IW.plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  IW.qs = name => new URLSearchParams(location.search).get(name);

  const wsById = Object.fromEntries(API.workshops.map(w => [w.id, w]));
  const dayById = Object.fromEntries(API.days.map(d => [d.id, d]));
  const trackById = Object.fromEntries(API.tracks.map(t => [t.id, t]));
  IW.ws = id => wsById[id];
  IW.day = id => dayById[id];
  IW.track = id => trackById[id];

  /* ---------- Time ---------- */
  IW.mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  // "14:30" → "2:30 pm"; whole hours drop the minutes: "10:00" → "10 am"
  IW.t = hhmm => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? ' am' : ' pm');
  };
  IW.range = w => `${IW.t(w.start)} – ${IW.t(w.end)}`;
  IW.when = w => `${dayById[w.day].short}, ${IW.range(w)}`;
  IW.sortWs = (a, b) => dayById[a.day].n - dayById[b.day].n || IW.mins(a.start) - IW.mins(b.start) || a.title.localeCompare(b.title);
  IW.clock = iso => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  IW.stamp = iso => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

  /* ---------- Booking status ---------- */
  IW.status = b => {
    switch (b.status) {
      case 'reserved': return { label: 'Seat reserved', tone: 'green' };
      case 'waitlist': return { label: b.pos ? `Waitlist, #${b.pos}` : 'On the waitlist', tone: 'amber' };
      case 'in': return { label: b.walkin ? 'Checked in, walk-in' : 'Checked in', tone: 'indigo' };
      case 'released': return { label: 'Seat released', tone: 'red' };
      case 'cancelled': return { label: 'Cancelled', tone: 'grey' };
      default: return { label: b.status, tone: 'grey' };
    }
  };
  IW.chip = b => { const s = IW.status(b); return `<span class="chip tone-${s.tone}">${IW.esc(s.label)}</span>`; };
  IW.kind = p => (p.kind === 'vit' ? 'VIT student' : 'Visiting student');
  IW.kindChip = p => `<span class="chip ${p.kind === 'vit' ? 'tone-sky' : 'tone-amber'}">${IW.kind(p)}</span>`;

  // Seat meter and the line under it
  IW.isLow = w => w.free > 0 && w.free <= Math.max(3, Math.ceil(w.cap * 0.1));
  IW.meter = (w, cls) => {
    const pct = Math.min(100, Math.round((w.booked / w.cap) * 100));
    return `<span class="meter${cls ? ' ' + cls : ''}${w.free ? (IW.isLow(w) ? ' is-low' : '') : ' is-full'}" aria-hidden="true"><i style="--fill:${pct}%"></i></span>`;
  };
  IW.seatText = w => (w.free > 0 ? (IW.isLow(w) ? `Only ${w.free} left` : `${w.free} seats left`) : w.wait ? `Full, ${w.wait} waiting` : 'Full');

  /* ---------- UI glyphs (24 px, inherit text colour) ---------- */
  const GLYPHS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    alert: '<path d="M12 3.5 21.5 20h-19z"/><path d="M12 10v4.5M12 17.2v.1"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>',
    out: '<path d="M10 4H5v16h5"/><path d="m14 8 4 4-4 4M18 12H9"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="1"/><path d="M5 15V4h11"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    team: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3 6"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    laptop: '<rect x="4.5" y="5" width="15" height="10" rx="1"/><path d="M2.5 19h19l-1.5-4h-16z"/>',
    qr: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2.5v2.5M20 14v.1M14 20h6v-3.5M17.5 17.5h.1"/>',
    cal: '<rect x="4" y="5.5" width="16" height="14.5" rx="1"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    swap: '<path d="M7 4 3.5 7.5 7 11"/><path d="M3.5 7.5H17"/><path d="m17 13 3.5 3.5L17 20"/><path d="M20.5 16.5H7"/>',
    wait: '<path d="M7 3.5h10M7 20.5h10"/><path d="M8 3.5c0 5 8 5.5 8 8.5s-8 3.5-8 8.5M16 3.5c0 5-8 5.5-8 8.5s8 3.5 8 8.5"/>',
    download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4 15v5h16v-5"/>',
    camera: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    door: '<path d="M5 21V3.5h11V21"/><path d="M3 21h16"/><path d="M12.5 12v.1"/><path d="M16 6.5h3.5V21"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  IW.ui = name => `<svg class="ui" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[name] || ''}</svg>`;

  /* ---------- Workshop illustrations (64 px, ink outlines) ---------- */
  const dotRow = (y, x0, x1, step, w, fill) => {
    let s = '';
    for (let x = x0; x <= x1; x += step) s += `<rect x="${x}" y="${y}" width="${w}" height="${w}" fill="${fill}" stroke="none"/>`;
    return s;
  };
  const sparkle = (cx, cy, r, fill) =>
    `<path d="M${cx} ${cy - r}q${r * 0.18} ${r * 0.82} ${r} ${r}q-${r * 0.82} ${r * 0.18}-${r} ${r}q-${r * 0.18}-${r * 0.82}-${r}-${r}q${r * 0.82}-${r * 0.18} ${r}-${r}z" fill="${fill}"/>`;

  const ART = {
    uno: () =>
      `<rect x="8" y="12" width="50" height="40" rx="3" fill="${TEAL}"/>` +
      `<rect x="2" y="17" width="14" height="11" fill="${METAL}"/><rect x="3" y="36" width="11" height="10" fill="${DARK}"/>` +
      `<rect x="24" y="16" width="30" height="5" fill="${DARK}"/><rect x="28" y="43" width="26" height="5" fill="${DARK}"/>` +
      `<rect x="26" y="28" width="22" height="8" fill="${DARK}"/><circle cx="52" cy="32" r="2" fill="#fff" stroke="none"/>`,
    esp32: () =>
      `<rect x="6" y="18" width="52" height="28" rx="2" fill="${DARK}"/><rect x="2" y="27" width="9" height="10" fill="${METAL}"/>` +
      dotRow(20.5, 14, 22, 4, 2, '#E8B54A') + dotRow(41.5, 14, 22, 4, 2, '#E8B54A') +
      `<rect x="27" y="22" width="20" height="20" fill="${METAL}"/><path d="M51 23v18M55 23v18" stroke="#E8B54A" stroke-width="2"/>`,
    cube: () =>
      `<path d="M32 6 56 19v26L32 58 8 45V19z" fill="${AMBER2}"/><path d="M32 6 56 19 32 32 8 19z" fill="#fff"/>` +
      `<path d="M56 19v26L32 58V32z" fill="${AMBER}"/>`,
    pcb: () =>
      `<rect x="5" y="9" width="54" height="46" rx="2" fill="#1F9D55"/>` +
      `<path d="M12 18h14l6 6v6M12 46h18l6-6h10M50 16v12" stroke="${AMBER2}" stroke-width="2.5"/>` +
      `<rect x="30" y="28" width="18" height="12" fill="${DARK}"/>` +
      `<circle cx="12" cy="18" r="3" fill="${AMBER2}" stroke-width="2"/><circle cx="12" cy="46" r="3" fill="${AMBER2}" stroke-width="2"/><circle cx="50" cy="16" r="3" fill="${AMBER2}" stroke-width="2"/>`,
    drone: () =>
      `<path d="M15 15l34 34M49 15 15 49" stroke-width="5"/>` +
      [[13, 13], [51, 13], [13, 51], [51, 51]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#fff"/><path d="M${x - 6} ${y}h12" stroke-width="2.5"/>`).join('') +
      `<rect x="23" y="23" width="18" height="18" rx="3" fill="${BLUE}"/><circle cx="32" cy="32" r="2.6" fill="${RED}" stroke="none"/>`,
    chat: () =>
      `<path d="M7 11h50v32H27L16 54V43H7z" fill="#fff"/>` + sparkle(32, 27, 10, AMBER) + sparkle(46, 18, 4, LILAC),
    eye: () =>
      `<path d="M6 32s10-14 26-14 26 14 26 14-10 14-26 14S6 32 6 32z" fill="#fff"/>` +
      `<circle cx="32" cy="32" r="9" fill="${BLUE}"/><circle cx="32" cy="32" r="3.5" fill="${INK}" stroke="none"/>` +
      `<path d="M4 14V5h9M51 5h9v9M60 50v9h-9M13 59H4v-9" stroke-width="3.5"/>`,
    net: () =>
      `<path d="M12 16 32 22M12 32 32 22M12 48 32 22M12 16 32 42M12 32 32 42M12 48 32 42M32 22 52 32M32 42 52 32" stroke-width="2.2"/>` +
      `<circle cx="12" cy="16" r="5" fill="#fff"/><circle cx="12" cy="32" r="5" fill="#fff"/><circle cx="12" cy="48" r="5" fill="#fff"/>` +
      `<circle cx="32" cy="22" r="6" fill="${LILAC}"/><circle cx="32" cy="42" r="6" fill="${LILAC}"/><circle cx="52" cy="32" r="7" fill="${AMBER}"/>`,
    chart: () =>
      `<rect x="14" y="36" width="9" height="20" fill="${SKY}"/><rect x="28" y="20" width="9" height="36" fill="${AMBER}"/><rect x="42" y="28" width="9" height="28" fill="${GREEN}"/>` +
      `<path d="M7 5v51h52"/><path d="M14 26 32 12l10 7 14-11" stroke-width="2.5"/>`,
    laptop: () =>
      `<rect x="10" y="12" width="44" height="31" rx="2" fill="#fff"/><rect x="14" y="16" width="36" height="23" fill="${DARK}" stroke="none"/>` +
      `<path d="M26 23.5 21 27.5l5 4M38 23.5l5 4-5 4M34.5 21.5 29.5 33.5" stroke="${AMBER2}" stroke-width="2.6"/>` +
      `<path d="M5 43h54l3 8H2z" fill="${METAL}"/>`,
    cloud: () =>
      `<path d="M19 48a11 11 0 0 1-1.5-21.9A15 15 0 0 1 46 23a12.5 12.5 0 0 1 .5 25z" fill="#fff"/>` +
      `<path d="M32 42V29M26.5 34 32 28.5l5.5 5.5" stroke-width="3.2"/>`,
    sparkles: () =>
      sparkle(28, 34, 20, AMBER) + sparkle(50, 14, 8, SKY) + sparkle(50, 50, 6, GREEN) + sparkle(12, 12, 5, RED),
    git: () =>
      `<path d="M18 8v48"/><path d="M18 44c0-14 28-10 28-24" />` +
      `<circle cx="18" cy="14" r="6" fill="#fff"/><circle cx="18" cy="32" r="6" fill="#fff"/><circle cx="18" cy="50" r="6" fill="${AMBER}"/>` +
      `<circle cx="46" cy="16" r="6" fill="${SKY}"/>`,
    pen: () =>
      `<path d="M4 24h16M44 24h16" stroke-width="2.5"/><rect x="2" y="20" width="8" height="8" fill="#fff" stroke-width="2.5"/><rect x="54" y="20" width="8" height="8" fill="#fff" stroke-width="2.5"/>` +
      `<path d="M32 6 45 30 38 49H26L19 30z" fill="${ROSE}"/><path d="M32 6v21"/><circle cx="32" cy="31" r="3.2" fill="${INK}" stroke="none"/>` +
      `<rect x="25" y="49" width="14" height="8" fill="${AMBER}"/>`,
    sticky: () =>
      `<rect x="6" y="9" width="25" height="25" fill="${AMBER2}" transform="rotate(-7 18.5 21.5)"/>` +
      `<rect x="33" y="7" width="25" height="25" fill="${ROSE}" transform="rotate(5 45.5 19.5)"/>` +
      `<rect x="19" y="31" width="25" height="25" fill="${SKY}" transform="rotate(-3 31.5 43.5)"/>` +
      `<path d="M24 40h14M24 46h10" stroke-width="2.5"/>`,
    persona: () =>
      `<circle cx="25" cy="21" r="10" fill="${ROSE}"/><path d="M7 57a18 18 0 0 1 36 0z" fill="${SKY}"/>` +
      `<circle cx="45" cy="36" r="10" fill="#fff"/><path d="M52.5 43.5 60 51" stroke-width="5"/>`,
    bulb: () =>
      `<path d="M32 5a17 17 0 0 0-9.5 31c2 1.5 3 3.8 3 6V45h13v-3c0-2.2 1-4.5 3-6A17 17 0 0 0 32 5z" fill="${AMBER2}"/>` +
      `<path d="M27 31l5-7 5 7" stroke-width="2.5"/><rect x="25" y="45" width="14" height="9" rx="1.5" fill="${METAL}"/><path d="M28 59h8"/>` +
      `<path d="M6 18h4M54 18h4M11 5l3 3M53 5l-3 3" stroke-width="2.5"/>`,
    megaphone: () =>
      `<rect x="6" y="25" width="10" height="16" fill="#fff"/><path d="M16 25 44 11v44L16 41z" fill="${AMBER}"/>` +
      `<path d="M21 41l3 13h7l-3-11.5" fill="${DARK}"/><path d="M50 26q4 7 0 14M55 20q8 13 0 26" stroke-width="2.6"/>`,
    coins: () =>
      `<rect x="8" y="44" width="28" height="9" rx="4.5" fill="${AMBER2}"/><rect x="8" y="35" width="28" height="9" rx="4.5" fill="${AMBER2}"/><rect x="8" y="26" width="28" height="9" rx="4.5" fill="${AMBER2}"/>` +
      `<circle cx="44" cy="22" r="15" fill="${AMBER}"/><path d="M38 15h12M38 20h12M41 15c7 0 7 10 0 10h-3l10 9" stroke-width="2.4"/>`,
    patent: () =>
      `<path d="M10 5h28l12 12v42H10z" fill="#fff"/><path d="M38 5v12h12"/>` +
      `<path d="M17 22h15M17 30h25M17 38h13" stroke-width="2.5"/>` +
      `<path d="M38 52l-3 9 6-3 4 4 1-9" fill="${RED}" stroke-width="2.4"/><circle cx="43" cy="46" r="9" fill="${AMBER}"/><path d="M39 46l3 3 5-5.5" stroke-width="2.5"/>`,
    cal: () =>
      `<rect x="8" y="12" width="48" height="44" rx="2" fill="#fff"/><path d="M8 24h48"/><rect x="9.5" y="13.5" width="45" height="9" fill="${AMBER}" stroke="none"/>` +
      `<path d="M20 6v12M44 6v12"/><rect x="16" y="31" width="9" height="8" fill="${SKY}" stroke-width="2.4"/><rect x="28" y="31" width="9" height="8" fill="#fff" stroke-width="2.4"/>` +
      `<rect x="40" y="31" width="9" height="8" fill="#fff" stroke-width="2.4"/><rect x="16" y="43" width="9" height="8" fill="#fff" stroke-width="2.4"/><rect x="28" y="43" width="9" height="8" fill="${ROSE}" stroke-width="2.4"/>`
  };
  IW.art = (name, cls) =>
    `<svg class="art${cls ? ' ' + cls : ''}" viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${(ART[name] || ART.cal)()}</svg>`;

  /* ---------- QR code for the pass ----------
     Uses qrcode-generator (loaded from cdnjs on pass.html). Returns '' if it
     didn't load, and the page shows the code as text instead. */
  IW.qr = text => {
    if (typeof window.qrcode !== 'function') return '';
    const q = window.qrcode(0, 'M');
    q.addData(text);
    q.make();
    const n = q.getModuleCount(), pad = 2, size = n + pad * 2;
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + pad} ${r + pad}h1v1h-1z`;
    return `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="QR code for pass ${IW.esc(text)}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="${INK}"/></svg>`;
  };

  /* ---------- Session ---------- */
  IW.requireSession = () => {
    // BACKEND: the server should redirect unauthenticated requests itself.
    //   This client-side guard only keeps the prototype's flow honest.
    const s = API.session();
    if (!s) {
      const here = location.pathname.split('/').pop() + location.search;
      location.replace('index.html?next=' + encodeURIComponent(here));
      return null;
    }
    API.guard();
    return s;
  };
  IW.signOut = () => Promise.resolve(API.logout()).then(() => { location.href = 'index.html'; });

  const logo = sub => `<a class="logo" href="${sub ? 'door.html' : 'workshops.html'}"><span class="logo__mark">IW’27</span><span class="logo__txt">${sub || 'Workshops'}</span></a>`;

  /* ---------- Student app bar ---------- */
  IW.appBar = active => {
    const s = IW.requireSession();
    if (!s) return null;
    const host = IW.$('#appbar');
    const links = [['workshops.html', 'Workshops', 'workshops'], ['pass.html', 'My pass', 'pass']];
    host.innerHTML = `
      <div class="wrap appbar__in">
        ${logo()}
        <nav class="nav" aria-label="Main">
          ${links.map(l => `<a href="${l[0]}"${active === l[2] ? ' aria-current="page"' : ''}>${l[2] === 'pass' ? IW.ui('qr') : ''}${l[1]}${l[2] === 'pass' ? '<b class="nav__n" data-held hidden></b>' : ''}</a>`).join('')}
        </nav>
        <div class="appbar__end">
          <span class="teamtag" title="Signed in as ${IW.esc(s.email)}">${IW.ui('user')}<span>${IW.esc(s.name)}</span></span>
          <button class="iconbtn" type="button" data-signout aria-label="Sign out" title="Sign out">${IW.ui('out')}</button>
        </div>
      </div>`;
    host.querySelector('[data-signout]').addEventListener('click', IW.signOut);
    return s;
  };
  // Number of workshops held, shown on the "My pass" tab
  IW.setHeld = n => {
    const el = IW.$('[data-held]');
    if (!el) return;
    el.hidden = !n;
    el.textContent = n;
    el.closest('a').setAttribute('aria-label', n ? `My pass, ${IW.plural(n, 'workshop')} held` : 'My pass');
  };

  /* ---------- Staff app bar (door check-in and organiser panel) ---------- */
  IW.staffBar = active => {
    // BACKEND: staff pages need a signed-in staff account. "door" volunteers
    //   see Door check-in only; "organiser" accounts see both. The prototype
    //   opens them directly so the whole flow can be shown.
    const host = IW.$('#appbar');
    host.classList.add('appbar--staff');
    const links = [['door.html', 'Door check-in', 'door'], ['admin.html', 'Organiser panel', 'admin']];
    host.innerHTML = `
      <div class="wrap appbar__in">
        ${logo('Staff')}
        <nav class="nav" aria-label="Staff">
          ${links.map(l => `<a href="${l[0]}"${active === l[2] ? ' aria-current="page"' : ''}>${l[1]}</a>`).join('')}
        </nav>
        <div class="appbar__end">
          <span class="teamtag">${IW.ui('team')}<span>${active === 'door' ? 'Door volunteer' : 'Organiser'}</span></span>
        </div>
      </div>`;
    return true;
  };

  /* ---------- Footer: a timeline ruler ---------- */
  IW.footer = () => {
    const f = document.createElement('footer');
    f.className = 'foot';
    f.innerHTML = `
      <div class="ruler" aria-hidden="true"></div>
      <div class="wrap foot__in">
        <p>Innovation Week ’27 workshops, 15–19 March 2027. Run by IIC VIT Vellore.</p>
        <p class="foot__proto">
          <span>Prototype views:</span>
          <a href="workshops.html">Student</a>
          <a href="door.html">Door check-in</a>
          <a href="admin.html">Organiser panel</a>
          <button type="button" class="linkbtn" data-reset>Reset demo data</button>
          <span data-ask hidden>
            Restore the sample seats and clear your bookings and the door log?
            <button type="button" class="linkbtn" data-reset-yes>Reset</button>
            <button type="button" class="linkbtn" data-reset-no>Cancel</button>
          </span>
        </p>
      </div>`;
    IW.$('main').after(f);
    // Confirm in the page itself: confirm() dialogs are blocked where this is embedded.
    const resetBtn = f.querySelector('[data-reset]'), ask = f.querySelector('[data-ask]');
    f.addEventListener('click', e => {
      if (e.target.closest('[data-reset]')) {
        resetBtn.hidden = true;
        ask.hidden = false;
        ask.querySelector('[data-reset-yes]').focus();
      } else if (e.target.closest('[data-reset-no]')) {
        ask.hidden = true;
        resetBtn.hidden = false;
        resetBtn.focus();
      } else if (e.target.closest('[data-reset-yes]')) {
        API.resetDemo();
        location.reload();
      }
    });
  };

  /* ---------- Toasts ---------- */
  IW.toast = (msg, tone) => {
    let host = IW.$('.toasts');
    if (!host) {
      host = document.createElement('div');
      host.className = 'toasts';
      host.setAttribute('role', 'status');
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    const t = document.createElement('div');
    t.className = 'toast' + (tone ? ' toast--' + tone : '');
    t.innerHTML = IW.ui(tone === 'err' ? 'alert' : 'check') + `<span>${IW.esc(msg)}</span>`;
    host.appendChild(t);
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 260); }, 3200);
  };

  /* ---------- Copy to clipboard ---------- */
  IW.copy = (text, btn) => {
    const done = () => {
      IW.toast('Copied ' + text);
      if (btn) { const old = btn.innerHTML; btn.innerHTML = IW.ui('check') + 'Copied'; setTimeout(() => { btn.innerHTML = old; }, 1600); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => IW.toast('Select the code and copy it by hand.', 'err'));
    else IW.toast('Select the code and copy it by hand.', 'err');
  };

  /* ---------- Download a generated file ---------- */
  IW.download = (name, type, text) => {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /* ---------- Pass code field: format as XXXX-XXXX ---------- */
  // Keeps the "IW27-" prefix a scanner types, drops characters codes never use.
  IW.formatCode = v => {
    let s = String(v).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if ('IW27'.startsWith(s)) return s;
    if (s.startsWith('IW27')) s = s.slice(4);
    s = s.split('').filter(c => API.CODE_CHARS.includes(c)).join('').slice(0, 8);
    return s.length > 4 ? s.slice(0, 4) + '-' + s.slice(4) : s;
  };
})();
