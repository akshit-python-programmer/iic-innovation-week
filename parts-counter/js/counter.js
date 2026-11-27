/* Counter: verify a pickup code, release parts, accept returns */
(() => {
  'use strict';
  const { $, esc, ui, art, part, plural } = IH;
  if (!IH.staffBar('counter')) return;
  IH.footer();

  const input = $('#code'), form = $('#lookup'), result = $('#result'), hint = $('#code-hint');
  const HINT = hint.textContent;
  const UNUSED = new RegExp(`[^${API.CODE_CHARS}]`, 'g');
  let mode = 'release', current = null, busy = false;

  $('#lookup-btn').insertAdjacentHTML('afterbegin', ui('search'));

  // Demo mode only: sample codes to try
  if (API.mode === 'demo') form.insertAdjacentHTML('beforeend', `
    <p class="demo">${ui('alert')}<span>Prototype: try <button type="button" class="linkbtn" data-try="M4TR-8KZ2">M4TR-8KZ2</button> to release parts,
    or <button type="button" class="linkbtn" data-try="Q7HD-3NPX" data-mode="return">Q7HD-3NPX</button> to accept a return. Codes you approve in the moderator panel work too.</span></p>`);

  /* ---------- Code field: format as XXXX-XXXX, drop characters codes never use ---------- */
  input.addEventListener('input', () => {
    const clean = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const allowed = clean.replace(UNUSED, ''), kept = allowed.slice(0, 8);
    hint.textContent = allowed.length < clean.length ? 'Removed a character codes never use (O, 0, I or 1).' : HINT;
    input.value = kept.length > 4 ? kept.slice(0, 4) + '-' + kept.slice(4) : kept;
  });

  const setMode = m => {
    mode = m;
    form.closest('.lookup').querySelector(`input[name="mode"][value="${m}"]`).checked = true;
  };
  $('#mode').addEventListener('change', e => {
    mode = e.target.value;
    if (current) render(current);
  });

  /* ---------- Look up ---------- */
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const code = API.normCode(input.value);
    if (!code) return problem('Check the code', 'Enter all 8 characters of the pickup code.');
    busy = true;
    $('#lookup-btn').disabled = true;
    try {
      current = await API.lookupCode(code);
      render(current);
    } catch (ex) {
      current = null;
      problem('Code not found', ex.message);
    } finally {
      busy = false;
      $('#lookup-btn').disabled = false;
    }
  });

  form.addEventListener('click', e => {
    const t = e.target.closest('[data-try]');
    if (!t) return;
    setMode(t.dataset.mode || 'release');
    input.value = t.dataset.try;
    form.requestSubmit();
  });

  function problem(title, msg, action) {
    result.innerHTML = `
      <div class="result is-error" role="alert">
        <div class="result__head"><h2>${esc(title)}</h2></div>
        <p>${msg}</p>
        ${action || ''}
      </div>`;
    if (!action) { input.focus(); input.select(); }
  }

  /* ---------- Render the looked-up request ---------- */
  const lineData = o => [
    ...o.items.map(l => {
      const p = part(l.id);
      return { bin: p.bin, name: p.name, qty: l.qty, loan: !!p.returnable, sub: p.returnable ? 'Lent: comes back after the event' : p.spec };
    }),
    ...o.prints.map(j => ({ bin: 'Print', name: j.file, qty: j.copies, loan: false, sub: `${j.material}, ${j.colour}. On the print shelf.` }))
  ].sort((a, b) => (a.bin === 'Print') - (b.bin === 'Print') || a.bin.localeCompare(b.bin));

  const pickList = lines => `
    <ul class="picklist">
      ${lines.map(l => `
        <li><label>
          <input type="checkbox" data-pick>
          <span class="binchip">${esc(l.bin)}</span>
          <span class="picklist__name">${esc(l.name)}<small>${esc(l.sub)}</small></span>
          <span class="picklist__qty">× ${l.qty}</span>
        </label></li>`).join('')}
    </ul>`;

  const head = (o, chip) => `
    <div class="result__head">
      <div><h2 tabindex="-1" id="res-title">${esc(o.team)}</h2><p>Request ${IH.no(o.no)}. ${esc(o.project)}.</p></div>
      ${chip}
    </div>`;

  const when = (o, s) => { const h = o.history.find(x => x.s === s); return h ? IH.clock(h.at) : ''; };
  const switchBtn = to => `<button class="btn" type="button" data-switch="${to}">${to === 'return' ? 'Switch to Accept a return' : 'Switch to Release parts'}</button>`;

  function render(o) {
    const loans = lineData(o).filter(l => l.loan);

    if (mode === 'release') {
      if (o.status === 'collected') return problem('Already collected', `${esc(o.team)} collected request ${IH.no(o.no)} at ${when(o, 'collected')}. If they’re bringing items back, switch to returns.`, switchBtn('return'));
      if (o.status === 'returned') return problem('This code is closed', `Everything on request ${IH.no(o.no)} was returned at ${when(o, 'returned')}.`);
      const lines = lineData(o);
      result.innerHTML = `
        <div class="result" data-kind="release">
          ${head(o, '<span class="chip tone-green">Ready to collect</span>')}
          <p><b>Tick each line as you hand it over.</b> Lines are sorted by bin; printed parts are on the print shelf.</p>
          ${pickList(lines)}
          ${loans.length ? `<p class="hint iconline">${ui('ret')}Tell the team: ${loans.map(l => esc(l.name)).join(', ')} come back after the event with this same code.</p>` : ''}
          <div class="result__foot">
            <p class="muted" id="pick-count">0 of ${lines.length} ticked</p>
            <button class="btn btn--primary btn--lg" type="button" data-commit disabled>${ui('check')}Mark as collected</button>
          </div>
        </div>`;
    } else {
      if (o.status === 'approved') return problem('Not collected yet', `Request ${IH.no(o.no)} is approved but hasn’t been handed over, so there’s nothing to return.`, switchBtn('release'));
      if (o.status === 'returned') return problem('Already returned', `Everything on request ${IH.no(o.no)} came back at ${when(o, 'returned')}. This code is closed.`);
      if (!loans.length) return problem('Nothing to return', `Request ${IH.no(o.no)} only had consumables. They stay with ${esc(o.team)}.`);
      result.innerHTML = `
        <div class="result" data-kind="return">
          ${head(o, '<span class="chip tone-indigo">Return due</span>')}
          <p><b>Tick each item as it comes back</b> and check it works. Consumables like LEDs, wires and ICs stay with the team.</p>
          ${pickList(loans)}
          <p class="hint">Can’t tick everything? Don’t close the code. Send the team to the help desk, <span class="ph">[help desk location]</span>.</p>
          <div class="result__foot">
            <p class="muted" id="pick-count">0 of ${loans.length} ticked</p>
            <button class="btn btn--primary btn--lg" type="button" data-commit disabled>${ui('check')}Mark as returned</button>
          </div>
        </div>`;
    }
    $('#res-title').focus();
  }

  /* ---------- Tick, commit, next ---------- */
  result.addEventListener('change', e => {
    if (!e.target.matches('[data-pick]')) return;
    const boxes = result.querySelectorAll('[data-pick]'), ticked = result.querySelectorAll('[data-pick]:checked').length;
    $('#pick-count').textContent = `${ticked} of ${boxes.length} ticked`;
    result.querySelector('[data-commit]').disabled = ticked < boxes.length;
  });

  result.addEventListener('click', async e => {
    const commit = e.target.closest('[data-commit]'), sw = e.target.closest('[data-switch]'), next = e.target.closest('[data-next]');
    if (sw) { setMode(sw.dataset.switch); render(current); return; }
    if (next) { current = null; result.innerHTML = ''; input.value = ''; input.focus(); return; }
    if (!commit || busy) return;

    const releasing = result.querySelector('[data-kind]').dataset.kind === 'release';
    busy = true;
    commit.disabled = true;
    try {
      const o = releasing ? await API.markCollected(current.code) : await API.markReturned(current.code);
      const loans = lineData(o).filter(l => l.loan);
      current = null;
      result.innerHTML = `
        <div class="result is-done" role="status">
          <div class="result__head">
            <div><h2 tabindex="-1" id="res-title">${releasing ? 'Released to' : 'Returned by'} ${esc(o.team)}</h2><p>Request ${IH.no(o.no)}, ${IH.clock(new Date().toISOString())}.</p></div>
            <span class="chip ${releasing ? 'tone-indigo' : 'tone-grey'}">${releasing ? 'Collected' : 'Returned and closed'}</span>
          </div>
          <p>${releasing
            ? (loans.length ? `The team keeps this code for returning ${loans.map(l => esc(l.name)).join(', ')}.` : 'Nothing on this request needs to come back.')
            : 'The borrowed items are back in stock, and the code is closed.'}</p>
          <div><button class="btn btn--primary" type="button" data-next>Next code</button></div>
        </div>`;
      $('#res-title').focus();
      renderLog();
    } catch (ex) {
      IH.toast(ex.message, 'err');
      commit.disabled = false;
    } finally {
      busy = false;
    }
  });

  /* ---------- Activity log ---------- */
  async function renderLog() {
    const log = await API.counterLog();
    $('#log').innerHTML = log.length ? log.map(l => `
      <li>
        <time datetime="${l.at}">${IH.clock(l.at)}</time>
        <div><b>${l.kind === 'release' ? 'Released' : 'Returned'}: ${esc(l.team)}</b><span class="muted">${IH.no(l.no)}</span> <code>${esc(l.code)}</code></div>
      </li>`).join('') : '<li class="muted">Nothing yet today.</li>';
  }
  API.subscribe(renderLog);
  renderLog().catch(() => { $('#log').innerHTML = '<li class="muted">Can’t load today’s activity.</li>'; });
})();
