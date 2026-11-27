/* Workshops: browse the week, reserve seats, keep the "My week" planner in view */
(() => {
  'use strict';
  const { $, $$, esc, ui, art, plural } = IW;
  if (!IW.appBar('workshops')) return;
  IW.footer();

  const MAX = API.MAX_PER_PASS;
  const listEl = $('#list'), weekEl = $('#week'), barEl = $('#weekbar'), countEl = $('#count');
  const state = { q: '', day: 'all', track: 'all', open: false };
  let board = API.workshops.map(w => Object.assign({ booked: 0, checked: 0, wait: 0, free: w.cap }, w));
  let mine = [];       // this pass's bookings, cancelled ones excluded
  let asking = null;   // workshop id with an open "are you sure?" for cancelling
  let busy = false;

  $$('[data-max]').forEach(el => { el.textContent = MAX; });
  if (API.mode === 'demo') {
    const s = $('#sample');
    s.hidden = false;
    s.innerHTML = ui('alert') + '<span>Prototype: a sample schedule. Only the Google workshop is confirmed; titles, times, venues and seat counts are placeholders until the organisers publish the programme.</span>';
  }

  const W = id => board.find(w => w.id === id);
  const active = () => mine.filter(b => API.ACTIVE.includes(b.status));
  const held = id => active().find(b => b.ws === id);
  const clashOf = w => active().map(b => IW.ws(b.ws)).find(o => o.id !== w.id && API.overlaps(o, w));

  /* ---------- Filters ---------- */
  const countBy = key => API.workshops.reduce((m, w) => (m[w[key]] = (m[w[key]] || 0) + 1, m), {});
  const perDay = countBy('day'), perTrack = countBy('track');
  $('#days').innerHTML = [{ id: 'all', short: 'All week' }, ...API.days].map(d => `
    <button type="button" class="filter" data-day="${d.id}" aria-pressed="${d.id === state.day}">
      ${esc(d.short)}<span class="n">${d.id === 'all' ? API.workshops.length : perDay[d.id] || 0}</span>
    </button>`).join('');
  $('#tracks').innerHTML = [{ id: 'all', name: 'All tracks' }, ...API.tracks].map(t => `
    <button type="button" class="filter" data-trk="${t.id}"${t.id !== 'all' ? ` data-track="${t.id}"` : ''} aria-pressed="${t.id === state.track}">
      ${esc(t.name)}<span class="n">${t.id === 'all' ? API.workshops.length : perTrack[t.id] || 0}</span>
    </button>`).join('');

  $('#days').addEventListener('click', e => {
    const b = e.target.closest('[data-day]');
    if (!b) return;
    state.day = b.dataset.day;
    $$('[data-day]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderList();
  });
  $('#tracks').addEventListener('click', e => {
    const b = e.target.closest('[data-trk]');
    if (!b) return;
    state.track = b.dataset.trk;
    $$('[data-trk]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderList();
  });
  $('#open').addEventListener('change', e => { state.open = e.target.checked; renderList(); });
  let typing;
  $('#q').addEventListener('input', e => {
    clearTimeout(typing);
    typing = setTimeout(() => { state.q = e.target.value.trim(); renderList(); }, 120);
  });

  const matches = w =>
    (state.day === 'all' || w.day === state.day) &&
    (state.track === 'all' || w.track === state.track) &&
    (!state.open || w.free > 0 || held(w.id)) &&
    (!state.q || `${w.title} ${w.blurb} ${w.venue} ${w.level} ${IW.track(w.track).name}`.toLowerCase().includes(state.q.toLowerCase()));

  /* ---------- Cards ---------- */
  function actHtml(w) {
    const b = held(w.id);
    if (b && asking === w.id) {
      const seat = b.status === 'reserved';
      return `
        <div class="ask" role="group" aria-labelledby="ask-${w.id}">
          <p id="ask-${w.id}">${seat ? `Give up your seat?${w.wait ? ' It goes to the next person on the waitlist.' : ''}` : 'Leave the waitlist? You’d lose your place.'}</p>
          <div class="btnrow">
            <button class="btn btn--sm btn--danger" type="button" data-cancel="${w.id}">${seat ? 'Give it up' : 'Leave'}</button>
            <button class="btn btn--sm" type="button" data-keep="${w.id}">Keep it</button>
          </div>
        </div>`;
    }
    if (b && b.status === 'in') return `<div class="held is-in"><span>${ui('check')}Checked in</span></div>`;
    if (b && b.status === 'waitlist') {
      return `<div class="held is-wait"><span>${ui('wait')}Waitlist, #${b.pos}</span>
        <button class="btn btn--sm" type="button" data-ask="${w.id}" aria-label="Leave the waitlist for ${esc(w.title)}">Leave</button></div>`;
    }
    if (b) {
      return `<div class="held"><span>${ui('check')}Reserved</span>
        <button class="btn btn--sm" type="button" data-ask="${w.id}" aria-label="Cancel your seat in ${esc(w.title)}">Cancel</button></div>`;
    }
    const clash = clashOf(w);
    if (clash) {
      return `<p class="btn blocked">Clashes with ${esc(clash.title)}</p>` +
        (w.free > 0 ? `<button class="linkbtn" type="button" data-swap="${w.id}" data-from="${clash.id}">${ui('swap')}Swap my seat to this one</button>` : '');
    }
    if (active().length >= MAX) return `<p class="btn blocked">All ${MAX} spots on your pass are used</p><p class="ws__hint">Cancel a workshop to book this one.</p>`;
    if (w.free > 0) return `<button class="btn btn--primary" type="button" data-reserve="${w.id}" aria-describedby="t-${w.id}">${ui('plus')}Reserve seat</button>`;
    return `<button class="btn" type="button" data-wait="${w.id}" aria-describedby="t-${w.id}">${ui('wait')}Join the waitlist</button>`;
  }

  function card(w) {
    const mineHere = held(w.id);
    return `
      <article class="ws${w.free ? '' : ' is-full'}${mineHere ? ' is-mine' : ''}" id="ws-${w.id}" data-id="${w.id}" data-track="${w.track}">
        <div class="ws__art">
          ${art(w.art)}
          <span class="ws__time">${IW.range(w)}</span>
          ${w.laptop ? `<span class="ws__badge" title="Bring a charged laptop">${ui('laptop')}Laptop</span>` : ''}
        </div>
        <div class="ws__body">
          <p class="ws__track">${esc(IW.track(w.track).name)}</p>
          <h3 class="ws__title" id="t-${w.id}">${esc(w.title)}</h3>
          <p class="ws__blurb">${esc(w.blurb)}</p>
          <p class="ws__meta"><span>${ui('pin')}${esc(w.venue)}</span><span>${esc(w.level)}</span></p>
          <div class="seats">
            ${IW.meter(w)}
            <p class="seats__txt"><span class="${w.free && IW.isLow(w) ? 'low' : ''}">${IW.seatText(w)}</span><span>${w.cap} seats</span></p>
          </div>
          <div class="ws__act">${actHtml(w)}</div>
        </div>
      </article>`;
  }

  function renderList() {
    let html = '', shown = 0;
    API.days.forEach(d => {
      const list = board.filter(w => w.day === d.id && matches(w)).sort(IW.sortWs);
      if (!list.length) return;
      shown += list.length;
      html += `
        <section class="day" aria-labelledby="d-${d.id}">
          <div class="day__head"><h2 id="d-${d.id}">${esc(d.long)}</h2><span class="chip">Day ${d.n}</span></div>
          <div class="grid">${list.map(card).join('')}</div>
        </section>`;
    });
    if (!shown) {
      html = `
        <div class="empty">
          ${art('cal')}
          <h2>${state.q ? `Nothing matches “${esc(state.q)}”` : 'No workshops match these filters'}</h2>
          <p>Try another day or track, or clear the filters to see the whole week.</p>
          <button class="btn" type="button" data-clear>Clear filters</button>
        </div>`;
    }
    listEl.innerHTML = html;
    const filtered = state.q || state.day !== 'all' || state.track !== 'all' || state.open;
    countEl.textContent = filtered ? `Showing ${plural(shown, 'workshop')}` : '';
  }

  /* ---------- My week ---------- */
  const DAY_START = 9 * 60, MIN_PER_PX = 3;
  function planner(list) {
    const cols = API.days.map(d => {
      const blocks = list.filter(x => x.w.day === d.id).map(x => {
        const s = Math.max(0, (IW.mins(x.w.start) - DAY_START) / MIN_PER_PX);
        const h = (IW.mins(x.w.end) - IW.mins(x.w.start)) / MIN_PER_PX;
        const cls = x.status === 'waitlist' ? ' is-wait' : x.status === 'in' ? ' is-in' : '';
        return `<button type="button" class="pblock${cls}" style="--s:${s};--h:${h}" data-jump="${x.w.id}"
          aria-label="${esc(x.w.title)}, ${esc(IW.when(x.w))}, ${esc(IW.status(x).label)}" title="${esc(x.w.title)}"></button>`;
      }).join('');
      return `<div class="planner__day"><p class="planner__h">${d.abbr}</p><div class="planner__col">${blocks}</div></div>`;
    }).join('');
    return `
      <div class="planner" role="group" aria-label="Your week at a glance">
        <div class="planner__hours" aria-hidden="true"><span style="--s:0">9</span><span style="--s:60">12</span><span style="--s:120">3</span></div>
        ${cols}
      </div>`;
  }

  function renderWeek() {
    const list = active().map(b => Object.assign({ w: IW.ws(b.ws) }, b)).sort((a, b) => IW.sortWs(a.w, b.w));
    const n = list.length;
    IW.setHeld(n);
    let html = `
      <div class="week__head">
        <h2 id="week-title" tabindex="-1">My week</h2>
        <span class="week__used">${n} of ${MAX} used</span>
      </div>
      ${planner(list)}`;
    if (!n) {
      html += `<div class="week__empty">${art('cal')}<p>Nothing reserved yet. Pick workshops from the schedule and they’ll land here.</p></div>`;
    } else {
      html += `<ul class="wlist">${list.map(x => `
        <li class="wrow" data-track="${x.w.track}">
          <span class="wrow__when">${IW.day(x.w.day).abbr}<b>${IW.t(x.w.start)}</b></span>
          <div>
            <a class="wrow__name" href="#ws-${x.w.id}" data-jump="${x.w.id}">${esc(x.w.title)}</a>
            <p class="wrow__sub">${esc(IW.status(x).label)}</p>
          </div>
          ${x.status === 'in' ? '' : `<button class="iconbtn" type="button" data-unbook="${x.w.id}" aria-label="${x.status === 'waitlist' ? 'Leave the waitlist for' : 'Cancel your seat in'} ${esc(x.w.title)}">${ui('x')}</button>`}
        </li>`).join('')}</ul>`;
    }
    html += `
      <a class="btn btn--primary btn--lg btn--block" href="pass.html">${ui('qr')}Show my pass</a>
      <p class="week__next">One QR gets you into every workshop you’ve reserved.</p>`;
    weekEl.innerHTML = html;

    barEl.hidden = !n;
    document.body.classList.toggle('has-weekbar', !!n);
    barEl.innerHTML = `
      <p>${n} of ${MAX} workshops<span>${plural(list.filter(x => x.status !== 'waitlist').length, 'seat')} reserved</span></p>
      <a class="btn btn--primary" href="pass.html">${ui('qr')}My pass</a>`;
  }

  function render() { renderList(); renderWeek(); }

  /* ---------- Focus helpers: re-rendering replaces the buttons ---------- */
  const focusIn = (id, sels) => {
    const root = $(`#ws-${id}`);
    for (const s of sels) { const el = root && root.querySelector(s); if (el) { el.focus(); return true; } }
    return false;
  };
  const resetFilters = () => {
    state.q = ''; state.day = 'all'; state.track = 'all'; state.open = false;
    $('#q').value = ''; $('#open').checked = false;
    $$('[data-day]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.day === 'all')));
    $$('[data-trk]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.trk === 'all')));
    renderList();
  };
  const jumpTo = id => {
    let el = $(`#ws-${id}`);
    if (!el) {
      // Filtered out: show the whole week so the card exists
      resetFilters();
      el = $(`#ws-${id}`);
    }
    if (!el) return null;
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    el.classList.remove('is-flash');
    void el.offsetWidth;
    el.classList.add('is-flash');
    return el;
  };

  /* ---------- Load and act ---------- */
  async function load() {
    const [b, m] = await Promise.all([API.listWorkshops(), API.myBookings()]);
    board = b;
    mine = m;
  }

  async function act(id, btn, pending, fn, after) {
    if (busy) return;
    busy = true;
    if (btn) { btn.disabled = true; btn.textContent = pending; }
    try {
      const res = await fn();
      await load();
      render();
      after(res);
    } catch (ex) {
      IW.toast(ex.message, 'err');
      await load().catch(() => {});
      render();
      focusIn(id, ['[data-reserve]', '[data-wait]', '[data-ask]', '[data-swap]']) || $('#week-title').focus();
    } finally {
      busy = false;
    }
  }

  listEl.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.reserve) {
      const id = t.dataset.reserve;
      act(id, t, 'Reserving…', () => API.reserve(id), () => {
        IW.toast(`Seat reserved: ${W(id).title}, ${IW.when(W(id))}`);
        focusIn(id, ['[data-ask]']);
      });
    } else if (t.dataset.wait) {
      const id = t.dataset.wait;
      act(id, t, 'Joining…', () => API.joinWaitlist(id), b => {
        IW.toast(`You’re #${b.pos} on the waitlist for ${W(id).title}. We’ll email you if a seat opens.`);
        focusIn(id, ['[data-ask]']);
      });
    } else if (t.dataset.swap) {
      const id = t.dataset.swap, from = t.dataset.from;
      const fromTitle = IW.ws(from).title;
      act(id, t, 'Swapping…', () => API.swap(from, id), () => {
        IW.toast(`Swapped: you’re in ${W(id).title} now, and gave up ${fromTitle}.`);
        focusIn(id, ['[data-ask]']);
      });
    } else if (t.dataset.ask) {
      asking = t.dataset.ask;
      renderList();
      focusIn(asking, ['[data-keep]']);
    } else if (t.dataset.keep) {
      const id = t.dataset.keep;
      asking = null;
      renderList();
      focusIn(id, ['[data-ask]']);
    } else if (t.dataset.cancel) {
      const id = t.dataset.cancel;
      asking = null;
      act(id, t, 'Cancelling…', () => API.cancel(id), r => {
        IW.toast(r.wasSeat ? `You gave up your seat in ${r.title}.` : `You left the waitlist for ${r.title}.`);
        focusIn(id, ['[data-reserve]', '[data-wait]', '[data-swap]']) || $('#week-title').focus();
      });
    } else if (t.hasAttribute('data-clear')) {
      resetFilters();
      $('#q').focus();
    }
  });

  weekEl.addEventListener('click', e => {
    const jump = e.target.closest('[data-jump]');
    const unbook = e.target.closest('[data-unbook]');
    if (jump) {
      e.preventDefault();
      const el = jumpTo(jump.dataset.jump);
      if (el) setTimeout(() => focusIn(jump.dataset.jump, ['[data-ask]', 'h3']), 50);
    } else if (unbook) {
      // Cancelling happens on the card, where the confirmation lives
      asking = unbook.dataset.unbook;
      renderList();
      jumpTo(asking);
      setTimeout(() => focusIn(asking, ['[data-keep]']), 50);
    }
  });

  // Another tab changed seats (a door scan, another booking): refresh quietly.
  API.subscribe(async () => {
    const before = active().map(b => b.ws + b.status).join();
    await load();
    const focusedCard = document.activeElement && document.activeElement.closest('.ws');
    render();
    if (focusedCard) focusIn(focusedCard.dataset.id, ['[data-ask]', '[data-keep]', '[data-reserve]', '[data-wait]']);
    const promoted = active().find(b => b.status === 'reserved' && !before.includes(b.ws + 'reserved') && before.includes(b.ws + 'waitlist'));
    if (promoted) IW.toast(`A seat opened up: you’re in ${IW.ws(promoted.ws).title}.`);
  });

  load().then(render).catch(() => {
    listEl.innerHTML = '<p class="error" role="alert">Couldn’t load the schedule. Reload the page to try again.</p>';
  });
})();
