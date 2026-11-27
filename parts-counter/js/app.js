/* ============================================================================
   InnoHack ’27 Parts counter: shared UI
   App bars, footer, toasts, status helpers and the component illustrations.
   Loaded on every page after mock-api.js.
   ============================================================================ */
(() => {
  'use strict';

  const IH = (window.IH = {});
  const INK = '#1B1A33', DARK = '#2F2D4D', METAL = '#C9CCD8', BLUE = '#2B59C3';

  /* ---------- Small helpers ---------- */
  IH.$ = (sel, root) => (root || document).querySelector(sel);
  IH.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  IH.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const parts = Object.fromEntries(API.catalog.map(p => [p.id, p]));
  const cats = Object.fromEntries(API.categories.map(c => [c.id, c]));
  IH.part = id => parts[id];
  IH.cat = id => cats[id];

  IH.no = n => '#' + String(n).padStart(4, '0');
  IH.time = iso => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  IH.clock = iso => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  IH.ago = iso => {
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    const h = Math.floor(m / 60);
    return h < 24 ? h + ' h ago' : IH.time(iso);
  };
  IH.size = b => (b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(1) + ' MB');
  IH.plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  IH.qs = name => new URLSearchParams(location.search).get(name);

  IH.returnables = o => o.items.filter(l => parts[l.id] && parts[l.id].returnable);
  IH.partCount = o => o.items.reduce((n, l) => n + l.qty, 0);

  /* ---------- Request status ---------- */
  IH.status = o => {
    switch (o.status) {
      case 'submitted': return { label: 'AI check running', tone: 'sky' };
      case 'review': return { label: 'Waiting for a moderator', tone: 'amber' };
      case 'approved': return { label: 'Ready to collect', tone: 'green' };
      case 'rejected': return { label: 'Not approved', tone: 'red' };
      case 'collected': return IH.returnables(o).length ? { label: 'Collected, return due', tone: 'indigo' } : { label: 'Collected', tone: 'grey' };
      case 'returned': return { label: 'Returned and closed', tone: 'grey' };
      default: return { label: o.status, tone: 'grey' };
    }
  };
  IH.chip = o => { const s = IH.status(o); return `<span class="chip tone-${s.tone}">${IH.esc(s.label)}</span>`; };

  // The six stops a request passes through. "Returned" only shows when something is on loan.
  IH.steps = o => {
    const at = s => { const h = (o.history || []).find(x => x.s === s); return h ? h.at : null; };
    const hasLoan = IH.returnables(o).length > 0;
    const steps = [
      { label: 'Submitted', at: at('submitted') },
      { label: 'AI check', at: at('ai'), note: o.ai ? (o.ai.verdict === 'pass' ? 'Passed' : 'Flagged for a closer look') : 'Running' },
      { label: 'Moderator review', at: at('approved') || at('rejected'), note: o.status === 'rejected' ? 'Not approved' : o.status === 'review' ? 'In the queue' : 'Approved' },
      { label: 'Ready to collect', at: at('approved'), note: o.status === 'approved' ? 'Show your code' : '' },
      { label: 'Collected', at: at('collected') }
    ];
    if (hasLoan) steps.push({ label: 'Returned', at: at('returned'), note: o.status === 'collected' ? 'Bring back borrowed items' : '' });
    const current = { submitted: 1, review: 2, rejected: 2, approved: 3, collected: 5, returned: 6 }[o.status];
    steps.forEach((s, i) => {
      if (o.status === 'rejected') s.state = i < 2 ? 'done' : i === 2 ? 'fail' : 'todo';
      else s.state = i < current ? 'done' : i === current ? 'current' : 'todo';
    });
    return steps;
  };

  /* ---------- UI glyphs (24 px, inherit text colour) ---------- */
  const GLYPHS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    bag: '<path d="M4 8h16l-1.5 12h-13z"/><path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8"/>',
    upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 15v5h16v-5"/>',
    ret: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="1"/><path d="M5 15V4h11"/>',
    file: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>',
    out: '<path d="M10 4H5v16h5"/><path d="m14 8 4 4-4 4M18 12H9"/>',
    spark: '<path d="M12 3.5q1 6.5 7.5 7.5q-6.5 1-7.5 7.5q-1-6.5-7.5-7.5q6.5-1 7.5-7.5z"/>',
    team: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3 6"/>',
    box: '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
    alert: '<path d="M12 3.5 21.5 20h-19z"/><path d="M12 10v4.5M12 17.2v.1"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'
  };
  IH.ui = name => `<svg class="ui" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[name] || ''}</svg>`;

  /* ---------- Component illustrations (64 px, ink outlines) ---------- */
  const dotRow = (y, x0, x1, step, w, fill) => {
    let s = '';
    for (let x = x0; x <= x1; x += step) s += `<rect x="${x}" y="${y}" width="${w}" height="${w}" fill="${fill}" stroke="none"/>`;
    return s;
  };
  const ledShape = (c, legs) =>
    `<path d="M23 37V24a9 9 0 0 1 18 0v13z" fill="${c}"/><rect x="19" y="37" width="26" height="5" fill="${c}"/>${legs}` +
    '<path d="M27.5 24a4.5 4.5 0 0 1 4.5-4.5" stroke="#fff" stroke-width="2.5"/>';
  const ic = pinsPerSide => {
    const w = pinsPerSide === 4 ? 38 : 52, x = 32 - w / 2, step = (w - 12) / (pinsPerSide - 1);
    let legs = '';
    for (let i = 0; i < pinsPerSide; i++) { const px = (x + 6 + i * step).toFixed(1); legs += `M${px} 20v-8M${px} 44v8`; }
    return `<path d="${legs}"/><rect x="${x}" y="20" width="${w}" height="24" rx="2" fill="${DARK}"/>` +
      `<path d="M${x} 28a4 4 0 0 1 0 8" fill="#fff" stroke-width="2.5"/><circle cx="${x + 8}" cy="39" r="1.8" fill="#fff" stroke="none"/>`;
  };
  const wire = (c, female) =>
    `<path d="M8 46C18 14 40 52 54 16" stroke="${INK}" stroke-width="10"/><path d="M8 46C18 14 40 52 54 16" stroke="${c}" stroke-width="4.5"/>` +
    `<rect x="3" y="44" width="10" height="14" rx="1" fill="${DARK}"/><path d="M8 58v4"/>` +
    (female ? `<rect x="48" y="2" width="12" height="17" rx="1" fill="${DARK}"/><rect x="52" y="4" width="4" height="3" fill="#fff" stroke="none"/>`
            : `<rect x="49" y="6" width="10" height="14" rx="1" fill="${DARK}"/><path d="M54 6V2"/>`);

  const ART = {
    led: () =>
      `<g stroke-width="4.6" transform="translate(-6 13) scale(.62)">${ledShape('#3DBE6B', '<path d="M28 42v15M36 42v11"/>')}</g>` +
      `<g stroke-width="4.6" transform="translate(30 13) scale(.62)">${ledShape('#FFC53D', '<path d="M28 42v15M36 42v11"/>')}</g>` +
      `<g stroke-width="4.6" transform="translate(12 8) scale(.62)">${ledShape('#E5483A', '<path d="M28 42v15M36 42v11"/>')}</g>`,
    rgb: () =>
      ledShape('#F4F4FB', '<path d="M25 42v15M30 42v11M35 42v14M40 42v10"/>') +
      '<circle cx="28.5" cy="28" r="2.6" fill="#E5483A" stroke="none"/><circle cx="35.5" cy="28" r="2.6" fill="#3DBE6B" stroke="none"/><circle cx="32" cy="33" r="2.6" fill="#2B59C3" stroke="none"/>',
    wire: () => wire('#E5483A', false),
    wire2: () => wire('#2B59C3', true),
    breadboard: () =>
      '<rect x="5" y="12" width="54" height="40" rx="2" fill="#fff"/>' +
      `<path d="M9 18h46" stroke="#D93A2B" stroke-width="2"/><path d="M9 46h46" stroke="${BLUE}" stroke-width="2"/>` +
      '<rect x="6.5" y="30.5" width="51" height="3" fill="#D7D9E5" stroke="none"/>' +
      dotRow(22.5, 10, 53, 4.3, 1.8, INK) + dotRow(26.5, 10, 53, 4.3, 1.8, INK) + dotRow(36, 10, 53, 4.3, 1.8, INK) + dotRow(40, 10, 53, 4.3, 1.8, INK),
    ic8: () => ic(4),
    ic16: () => ic(8),
    to220: () =>
      '<path d="M25 42v16M32 42v16M39 42v16"/>' +
      `<rect x="20" y="6" width="24" height="19" fill="${METAL}"/><circle cx="32" cy="15" r="4" fill="#fff"/>` +
      `<rect x="18" y="24" width="28" height="18" fill="${DARK}"/>`,
    uno: () =>
      '<rect x="8" y="12" width="50" height="40" rx="3" fill="#1C8C92"/>' +
      `<rect x="2" y="17" width="14" height="11" fill="${METAL}"/><rect x="3" y="36" width="11" height="10" fill="${DARK}"/>` +
      `<rect x="24" y="16" width="30" height="5" fill="${DARK}"/><rect x="28" y="43" width="26" height="5" fill="${DARK}"/>` +
      `<rect x="26" y="28" width="22" height="8" fill="${DARK}"/><circle cx="52" cy="32" r="2" fill="#fff" stroke="none"/>`,
    esp32: () =>
      `<rect x="6" y="18" width="52" height="28" rx="2" fill="${DARK}"/><rect x="2" y="27" width="9" height="10" fill="${METAL}"/>` +
      dotRow(20.5, 14, 22, 4, 2, '#E8B54A') + dotRow(41.5, 14, 22, 4, 2, '#E8B54A') +
      `<rect x="27" y="22" width="20" height="20" fill="${METAL}"/><path d="M51 23v18M55 23v18" stroke="#E8B54A" stroke-width="2"/>`,
    ultrasonic: () =>
      '<path d="M26 46v9M30 46v9M34 46v9M38 46v9"/>' +
      `<rect x="3" y="20" width="58" height="26" rx="2" fill="${BLUE}"/>` +
      `<circle cx="17" cy="33" r="11" fill="${METAL}"/><circle cx="17" cy="33" r="5" fill="${DARK}"/>` +
      `<circle cx="47" cy="33" r="11" fill="${METAL}"/><circle cx="47" cy="33" r="5" fill="${DARK}"/>`,
    dht: () =>
      '<path d="M24 44v14M29 44v14M35 44v14M40 44v14"/>' +
      '<rect x="18" y="6" width="28" height="38" rx="2" fill="#5DA9E9"/>' +
      '<path d="M23 14h18M23 20h18M23 26h18M23 32h18" stroke-width="2.5"/>',
    irsensor: () =>
      '<path d="M60 26h3M60 32h3M60 38h3"/>' +
      `<rect x="14" y="20" width="46" height="24" rx="2" fill="${BLUE}"/>` +
      `<path d="M14 22H8a4 4 0 0 0 0 8h6z" fill="#F4F4FB"/><path d="M14 34H8a4 4 0 0 0 0 8h6z" fill="${DARK}"/>` +
      '<rect x="30" y="25" width="13" height="13" fill="#5DA9E9"/><circle cx="36.5" cy="31.5" r="3" fill="#fff"/>',
    servo: () =>
      `<rect x="6" y="30" width="52" height="8" rx="1" fill="${BLUE}"/><rect x="14" y="22" width="36" height="28" rx="2" fill="${BLUE}"/>` +
      '<rect x="21" y="16" width="6" height="6" fill="#fff"/><rect x="12" y="10" width="28" height="7" rx="3.5" fill="#fff"/>' +
      `<circle cx="24" cy="13.5" r="1.8" fill="${INK}" stroke="none"/>`,
    motor: () =>
      '<path d="M22 20V8M22 56V44" stroke-width="5"/>' +
      '<rect x="8" y="20" width="34" height="24" rx="2" fill="#FFC53D"/>' +
      `<rect x="42" y="24" width="15" height="16" rx="4" fill="${METAL}"/><circle cx="22" cy="32" r="5" fill="#fff"/>`,
    relay: () =>
      '<rect x="6" y="34" width="52" height="18" rx="2" fill="#1C8C92"/>' +
      `<rect x="12" y="12" width="28" height="26" rx="2" fill="${BLUE}"/><path d="M17 19h18M17 25h12" stroke="#fff" stroke-width="2"/>` +
      `<rect x="44" y="38" width="10" height="10" fill="${BLUE}"/><circle cx="49" cy="43" r="1.8" fill="#fff" stroke="none"/>`,
    battery: () =>
      `<rect x="21" y="8" width="8" height="8" fill="${METAL}"/><circle cx="40" cy="12" r="4" fill="${METAL}"/>` +
      `<rect x="16" y="16" width="32" height="42" rx="3" fill="${DARK}"/><rect x="17.5" y="30" width="29" height="13" fill="#F5A623" stroke="none"/>` +
      '<path d="M16 30h32M16 43h32" stroke-width="2"/>',
    cap: () =>
      '<path d="M28 46v12M36 46v8"/>' +
      `<rect x="21" y="8" width="22" height="38" rx="5" fill="${BLUE}"/>` +
      `<rect x="35" y="10" width="5" height="34" fill="${METAL}" stroke="none"/><path d="M36 17h3M36 27h3M36 37h3" stroke="${INK}" stroke-width="1.6"/>`,
    resistor: () =>
      '<path d="M3 32h58"/><rect x="15" y="23" width="34" height="18" rx="8" fill="#E9D3A8"/>' +
      '<rect x="21" y="24.5" width="3.5" height="15" fill="#7A4A2A" stroke="none"/><rect x="27.5" y="24.5" width="3.5" height="15" fill="#1B1A33" stroke="none"/>' +
      '<rect x="34" y="24.5" width="3.5" height="15" fill="#F28C28" stroke="none"/><rect x="41.5" y="24.5" width="3.5" height="15" fill="#C9A227" stroke="none"/>',
    button: () =>
      '<path d="M18 18l-7-7M46 18l7-7M18 46l-7 7M46 46l7 7"/>' +
      `<rect x="16" y="16" width="32" height="32" rx="3" fill="${METAL}"/><circle cx="32" cy="32" r="10" fill="${DARK}"/>`,
    pot: () =>
      '<path d="M24 50v10M32 50v10M40 50v10"/>' +
      `<rect x="16" y="26" width="32" height="26" rx="3" fill="${BLUE}"/>` +
      `<rect x="26" y="6" width="12" height="20" rx="2" fill="${METAL}"/><path d="M32 10v12" stroke-width="2"/>`,
    cube: () =>
      '<path d="M32 6 56 19v26L32 58 8 45V19z" fill="#FFC85A"/><path d="M32 6 56 19 32 32 8 19z" fill="#fff"/>' +
      '<path d="M56 19v26L32 58V32z" fill="#F5A623"/>',
    sheet: () =>
      '<path d="M14 6h26l12 12v40H14z" fill="#fff"/><path d="M40 6v12h12"/>' +
      '<path d="M19 38h7l2-6 4 12 4-12 4 12 2-6h3" stroke-width="2.5"/>'
  };
  IH.art = (name, cls) =>
    `<svg class="art${cls ? ' ' + cls : ''}" viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${(ART[name] || ART.cube)()}</svg>`;

  /* ---------- Session ---------- */
  IH.requireSession = () => {
    // BACKEND: the server should redirect unauthenticated requests itself.
    //   This client-side guard only keeps the prototype's flow honest.
    const s = API.session();
    if (!s) {
      const here = location.pathname.split('/').pop() + location.search;
      location.replace('index.html?next=' + encodeURIComponent(here));
      return null;
    }
    API.guard(); // Firebase mode: leave the page if the sign-in expires
    return s;
  };

  // Where each role lands after signing in
  IH.home = s => (s && s.role === 'moderator' ? 'admin.html' : s && s.role === 'counter' ? 'counter.html' : 'catalog.html');
  IH.signOut = () => Promise.resolve(API.logout()).then(() => { location.href = 'index.html'; });

  const logo = sub => `<a class="logo" href="${sub ? 'admin.html' : 'catalog.html'}"><span class="logo__mark">IH’27</span><span class="logo__txt">${sub || 'Parts counter'}</span></a>`;

  /* ---------- Student app bar ---------- */
  IH.appBar = active => {
    const s = IH.requireSession();
    if (!s) return null;
    const host = IH.$('#appbar');
    const links = [['catalog.html', 'Components', 'catalog'], ['print.html', '3D prints', 'print'], ['status.html', 'My orders', 'status']];
    host.innerHTML = `
      <div class="wrap appbar__in">
        ${logo()}
        <nav class="nav" aria-label="Main">
          ${links.map(l => `<a href="${l[0]}"${active === l[2] ? ' aria-current="page"' : ''}>${l[1]}</a>`).join('')}
        </nav>
        <div class="appbar__end">
          <span class="teamtag" title="Signed in as ${IH.esc(s.username)}">${IH.ui('team')}<span>${IH.esc(s.team)}</span></span>
          <a class="cartlink" href="checkout.html"${active === 'checkout' ? ' aria-current="page"' : ''}>
            ${IH.ui('bag')}<span>Cart</span><b class="cartlink__n" data-cart-count>0</b>
          </a>
          <button class="iconbtn" type="button" data-signout aria-label="Sign out" title="Sign out">${IH.ui('out')}</button>
        </div>
      </div>`;
    host.querySelector('[data-signout]').addEventListener('click', IH.signOut);
    const sync = () => {
      const c = API.cartCount(), n = c.parts + c.prints, el = host.querySelector('[data-cart-count]');
      el.textContent = n;
      host.querySelector('.cartlink').setAttribute('aria-label', `Cart, ${IH.plural(c.parts, 'part')} and ${IH.plural(c.prints, 'print')}`);
    };
    sync();
    window.addEventListener('ih:change', sync);
    window.addEventListener('storage', e => { if (e.key === API.CART_KEY) sync(); });
    return s;
  };

  /* ---------- Staff app bar (moderator panel and counter) ---------- */
  IH.staffBar = active => {
    // Demo mode opens staff pages directly so the flow can be shown.
    // Firebase mode needs a signed-in account whose users/{uid}.role is
    // "moderator" (both pages) or "counter" (Counter only); firestore.rules
    // enforces the same roles on every read and write.
    const s = API.session();
    if (API.mode === 'firebase') {
      const ok = s && (s.role === 'moderator' || (s.role === 'counter' && active === 'counter'));
      if (!ok) {
        location.replace('index.html?next=' + encodeURIComponent(active + '.html'));
        return false;
      }
      API.guard();
    }
    const host = IH.$('#appbar');
    host.classList.add('appbar--staff');
    const links = [['admin.html', 'Moderator panel', 'admin'], ['counter.html', 'Counter', 'counter']]
      .filter(l => !(s && s.role === 'counter' && API.mode === 'firebase' && l[2] === 'admin'));
    const who = API.mode === 'firebase' ? s.team || s.username : active === 'admin' ? 'Moderator' : 'Counter desk';
    host.innerHTML = `
      <div class="wrap appbar__in">
        ${logo('Staff')}
        <nav class="nav" aria-label="Staff">
          ${links.map(l => `<a href="${l[0]}"${active === l[2] ? ' aria-current="page"' : ''}>${l[1]}</a>`).join('')}
        </nav>
        <div class="appbar__end">
          <span class="teamtag">${IH.ui('team')}<span>${IH.esc(who)}</span></span>
          ${API.mode === 'firebase' ? `<button class="iconbtn" type="button" data-signout aria-label="Sign out" title="Sign out">${IH.ui('out')}</button>` : ''}
        </div>
      </div>`;
    const out = host.querySelector('[data-signout]');
    if (out) out.addEventListener('click', IH.signOut);
    return true;
  };

  /* ---------- Footer: a breadboard power rail ---------- */
  IH.footer = () => {
    const f = document.createElement('footer');
    f.className = 'foot';
    const live = API.mode === 'firebase';
    f.innerHTML = `
      <div class="rail" aria-hidden="true"></div>
      <div class="wrap foot__in">
        <p>InnoHack ’27 Parts counter, run by IIC VIT Vellore.</p>
        ${live ? `<p class="foot__proto"><span>Staff:</span><a href="admin.html">Moderator panel</a><a href="counter.html">Counter</a></p>` : `
        <p class="foot__proto">
          <span>Prototype views:</span>
          <a href="catalog.html">Student</a>
          <a href="admin.html">Moderator panel</a>
          <a href="counter.html">Counter</a>
          <button type="button" class="linkbtn" data-reset>Reset demo data</button>
          <span class="foot__ask" data-ask hidden>
            Restore the sample requests and clear your cart, requests and counter log?
            <button type="button" class="linkbtn" data-reset-yes>Reset</button>
            <button type="button" class="linkbtn" data-reset-no>Cancel</button>
          </span>
        </p>`}
      </div>`;
    const main = IH.$('main');
    main.after(f);
    // Confirm in the page itself: confirm() dialogs are blocked where this is embedded.
    const resetBtn = f.querySelector('[data-reset]'), ask = f.querySelector('[data-ask]');
    if (live) return;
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
  IH.toast = (msg, tone) => {
    let host = IH.$('.toasts');
    if (!host) {
      host = document.createElement('div');
      host.className = 'toasts';
      host.setAttribute('role', 'status');
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    const t = document.createElement('div');
    t.className = 'toast' + (tone ? ' toast--' + tone : '');
    t.innerHTML = IH.ui(tone === 'err' ? 'alert' : 'check') + `<span>${IH.esc(msg)}</span>`;
    host.appendChild(t);
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 260); }, 2800);
  };

  /* ---------- Copy to clipboard ---------- */
  IH.copy = (text, btn) => {
    const done = () => {
      IH.toast('Copied ' + text);
      if (btn) { const old = btn.innerHTML; btn.innerHTML = IH.ui('check') + 'Copied'; setTimeout(() => { btn.innerHTML = old; }, 1600); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => IH.toast('Select the code and copy it by hand.', 'err'));
    else IH.toast('Select the code and copy it by hand.', 'err');
  };

  /* ---------- Shared line markup: one part or print job in a list ---------- */
  IH.partLine = (l, extra = '') => {
    const p = parts[l.id];
    return `
      <li class="line">
        <span class="tile" data-cat="${p.cat}">${IH.art(p.art)}</span>
        <div class="line__body">
          <p class="line__name">${IH.esc(p.name)}</p>
          <p class="line__sub"><span>Bin ${p.bin}</span>${p.returnable ? `<span class="loan">${IH.ui('ret')}Return after the event</span>` : ''}</p>
        </div>
        ${extra || `<span class="line__qty">× ${l.qty}</span>`}
      </li>`;
  };
  IH.printLine = (j, extra = '') => `
      <li class="line">
        <span class="tile tile--print">${IH.art('cube')}</span>
        <div class="line__body">
          <p class="line__name">${IH.esc(j.file)}</p>
          <p class="line__sub"><span>${IH.esc(j.material)}, ${IH.esc(j.colour)}</span><span>${j.infill}% infill</span></p>
        </div>
        ${extra || `<span class="line__qty">× ${j.copies}</span>`}
      </li>`;
})();
