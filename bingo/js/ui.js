/* ============================================================================
   InnoHack ’27 Bingo: shared UI
   The bingo card, the square details dialog, balls, icons, time formatting
   and the footer. Used by index.html (teams) and board.html (organizers).
   ============================================================================ */
window.UI = (() => {
  'use strict';
  const B = window.BINGO;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ICONS = {
    lock: '<path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="4.5" y="11" width="15" height="10" rx="2"/>',
    team: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><path d="M16 4.6a3.2 3.2 0 0 1 0 6.3M18 14.3c1.9.8 3 2.9 3 5.7"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'
  };
  const icon = name => `<svg class="ui" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

  const ball = (sq, extra = '') => `<span class="ball ${extra}" data-col="${sq.letter}" aria-hidden="true"><span>${sq.code}</span></span>`;
  const column = sq => B.COLUMNS[sq.col];

  // "4 Nov, 14:32:05.217": the milliseconds are shown because they pick the square.
  const when = ms => {
    if (ms == null) return 'Recording…';
    const d = new Date(ms);
    const day = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    return `${day}, ${time}.${String(d.getMilliseconds()).padStart(3, '0')}`;
  };

  /* ---------- The bingo card ----------
     Squares are buttons that open their details (or call onPick). Returns
     cells indexed by square index (SQUARES order), not by position. */
  function renderCard(el, { onPick, counts = false } = {}) {
    const head = B.COLUMNS.map(c => `<div class="bingo__letter" data-col="${c.letter}"><b>${c.letter}</b><span>${esc(c.name)}</span></div>`).join('');
    const body = B.layout().map(row => row.map(sq => sq
      ? `<button type="button" class="sq" data-i="${sq.index}" data-col="${sq.letter}" aria-label="${sq.code}, ${esc(sq.title)}">
           <span class="sq__code">${sq.code}</span><span class="sq__title">${esc(sq.card || sq.title)}</span>${counts ? '<span class="sq__count">0</span>' : ''}
         </button>`
      : `<div class="sq sq--free"><span class="sq__mark">IH’27</span><span class="sq__free">Free space</span></div>`
    ).join('')).join('');
    el.classList.add('bingo');
    el.innerHTML = `<div class="bingo__head" aria-hidden="true">${head}</div><div class="bingo__grid">${body}</div>`;

    const cells = [];
    el.querySelectorAll('.sq[data-i]').forEach(c => { cells[+c.dataset.i] = c; });
    el.addEventListener('click', e => {
      const c = e.target.closest('.sq[data-i]');
      if (!c || el.classList.contains('is-spinning')) return;
      const sq = B.SQUARES[+c.dataset.i];
      (onPick || openSquare)(sq, c);
    });
    return { el, cells };
  }

  /* ---------- Square details ---------- */
  let dlg;
  function openSquare(sq, opener) {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'dlg';
      dlg.setAttribute('aria-labelledby', 'sq-dlg-title');
      document.body.appendChild(dlg);
      dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
    }
    const col = column(sq);
    dlg.innerHTML = `
      <div class="dlg__head" data-col="${sq.letter}">
        ${ball(sq)}
        <div><p class="eyebrow">${esc(col.letter)} · ${esc(col.name)} · ${esc(col.tag)}</p><h2 id="sq-dlg-title">${esc(sq.title)}</h2></div>
        <button class="iconbtn" type="button" data-close aria-label="Close">${icon('close')}</button>
      </div>
      <div class="dlg__body">
        <p class="rule">${esc(sq.rule)}</p>
        <p class="proof"><b>Show it</b>${esc(sq.proof)}</p>
        <p class="muted">If this square is yours, meeting it in full earns the whole Bingo score: ${B.RUBRIC.weight}% of your final marks.</p>
      </div>`;
    dlg.addEventListener('close', () => opener && opener.focus && opener.focus(), { once: true });
    dlg.showModal();
  }

  /* ---------- Confirm dialog (organizer actions) ---------- */
  function confirmBox({ title, body, ok = 'Confirm', danger = false }) {
    return new Promise(resolve => {
      const d = document.createElement('dialog');
      d.className = 'dlg';
      d.setAttribute('aria-labelledby', 'cf-title');
      d.innerHTML = `
        <div class="dlg__head"><h2 id="cf-title">${esc(title)}</h2></div>
        <div class="dlg__body"><p>${body}</p></div>
        <div class="dlg__foot">
          <button class="btn" type="button" value="no">Cancel</button>
          <button class="btn ${danger ? 'btn--danger' : 'btn--primary'}" type="button" value="yes">${esc(ok)}</button>
        </div>`;
      document.body.appendChild(d);
      let done = false;
      // Settle straight from the click; the dialog's close event can lag in background tabs.
      const finish = answer => {
        if (done) return;
        done = true;
        if (d.open) d.close();
        d.remove();
        resolve(answer);
      };
      d.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (b) finish(b.value === 'yes'); else if (e.target === d) finish(false);
      });
      d.addEventListener('close', () => finish(false)); // Esc
      d.showModal();
      d.querySelector('[value="no"]').focus();
    });
  }

  /* ---------- Footer ---------- */
  function footer({ staff = false } = {}) {
    const demo = window.Bingo.mode === 'demo';
    const f = document.createElement('footer');
    f.className = 'foot';
    f.innerHTML = `
      <div class="foot__balls" aria-hidden="true"></div>
      <div class="wrap foot__in">
        <p><b>InnoHack ’27</b> · IIC VIT Vellore</p>
        <p class="foot__links">
          ${staff ? '<a href="index.html">Team page</a>' : '<span>Organizers:</span><a href="board.html">Bingo board</a>'}
          ${demo ? '<span>Demo mode: saved in this browser only.</span><button class="linkbtn" type="button" data-reset-demo>Reset demo data</button>' : ''}
        </p>
      </div>`;
    const r = f.querySelector('[data-reset-demo]');
    if (r) r.addEventListener('click', async () => {
      const yes = await confirmBox({ title: 'Reset demo data?', body: 'This clears every demo draw in this browser and puts the sample teams back.', ok: 'Reset demo data', danger: true });
      if (yes) { window.Bingo.resetDemo(); location.reload(); }
    });
    document.body.appendChild(f);
  }

  return { esc, icon, ball, column, when, renderCard, openSquare, confirmBox, footer };
})();
