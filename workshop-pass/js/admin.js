/* Organiser panel: seats across the week, one workshop in detail */
(() => {
  'use strict';
  const { $, esc, ui, plural } = IW;
  if (!IW.staffBar('admin')) return;
  IW.footer();

  const statsEl = $('#stats'), listEl = $('#sessions'), detailEl = $('#detail');
  let board = [], current = IW.qs('ws') && IW.ws(IW.qs('ws')) ? IW.qs('ws') : 'w01', people = null, busy = false;

  const fmt = n => n.toLocaleString('en-IN');

  /* ---------- Week totals ---------- */
  function renderStats() {
    const sum = k => board.reduce((n, w) => n + w[k], 0);
    const full = board.filter(w => !w.free).length;
    statsEl.innerHTML = `
      <div class="stat stat--amber"><b>${fmt(sum('booked'))}</b><span>seats reserved of ${fmt(sum('cap'))}</span></div>
      <div class="stat"><b>${full}</b><span>of ${board.length} workshops full</span></div>
      <div class="stat"><b>${fmt(sum('wait'))}</b><span>people on waitlists</span></div>
      <div class="stat"><b>${fmt(sum('checked'))}</b><span>checked in so far</span></div>`;
  }

  /* ---------- Workshop list ---------- */
  function renderList() {
    listEl.innerHTML = API.days.map(d => `
      <h3 class="qday">${esc(d.long)}</h3>
      <div class="qlist">
        ${board.filter(w => w.day === d.id).sort(IW.sortWs).map(w => `
          <button type="button" class="qitem" data-pick="${w.id}" data-track="${w.track}"${w.id === current ? ' aria-current="true"' : ''}>
            <span class="qitem__top"><span class="qitem__time">${d.abbr} ${IW.t(w.start)}</span>${w.free ? '' : '<span class="chip tone-red">Full</span>'}</span>
            <span class="qitem__title">${esc(w.title)}</span>
            ${IW.meter(w)}
            <span class="qitem__meta"><span>${w.booked} / ${w.cap}</span><span>${w.wait ? `${w.wait} waiting` : `${w.free} free`}</span></span>
          </button>`).join('')}
      </div>`).join('');
  }

  listEl.addEventListener('click', async e => {
    const b = e.target.closest('[data-pick]');
    if (!b || b.dataset.pick === current) return;
    current = b.dataset.pick;
    history.replaceState(null, '', '?ws=' + current);
    renderList();
    await loadDetail();
    $('#detail-title').focus();
  });

  /* ---------- One workshop ---------- */
  async function loadDetail() {
    people = await API.attendees(current);
    renderDetail();
  }

  function renderDetail() {
    const w = Object.assign({}, IW.ws(current), people.stats);
    const named = people.list, un = people.unnamed;
    detailEl.dataset.track = w.track;
    const rows = named.map(b => `
      <tr>
        <td><b>${esc(b.person.name)}</b><small>${esc(b.person.email)}</small></td>
        <td>${esc(b.person.college)}<small>${IW.kind(b.person)}</small></td>
        <td class="mono">${esc(b.pass)}</td>
        <td>${IW.chip(b)}</td>
        <td class="num">${IW.stamp(b.at)}</td>
      </tr>`).join('');
    detailEl.innerHTML = `
      <div class="review__head">
        <p class="chip">${esc(IW.track(w.track).name)}</p>
        <h2 id="detail-title" tabindex="-1">${esc(w.title)}</h2>
        <p><span>${ui('clock')}${esc(IW.when(w))}</span><span>${ui('pin')}${esc(w.venue)}</span><span>${esc(w.level)}</span>${w.laptop ? `<span>${ui('laptop')}Laptop</span>` : ''}</p>
      </div>
      <div>
        ${IW.meter(w, 'meter--lg')}
        <dl class="nums">
          <div><dt>Seats taken</dt><dd>${w.booked}<small class="muted"> / ${w.cap}</small></dd></div>
          <div><dt>Free</dt><dd>${w.free}</dd></div>
          <div><dt>Waitlist</dt><dd>${w.wait}</dd></div>
          <div><dt>Checked in</dt><dd>${w.checked}</dd></div>
        </dl>
      </div>
      <form class="capedit" id="capform" novalidate>
        <div class="field">
          <label class="field__label" for="cap">Capacity</label>
          <div class="qty">
            <button type="button" data-cstep="-5" aria-label="Five fewer seats">${ui('minus')}</button>
            <input id="cap" type="number" inputmode="numeric" min="${Math.max(1, w.booked)}" step="1" value="${w.cap}" aria-describedby="cap-hint">
            <button type="button" data-cstep="5" aria-label="Five more seats">${ui('plus')}</button>
          </div>
        </div>
        <button class="btn" type="submit">Save capacity</button>
        <p class="fine" id="cap-hint">Can’t go below the ${w.booked} seats already taken. New seats go to the waitlist first, and those people are emailed.</p>
      </form>
      <div>
        <h3>Who’s coming</h3>
        ${named.length ? `
          <div class="tablewrap">
            <table class="tbl">
              <thead><tr><th scope="col">Name</th><th scope="col">College</th><th scope="col">Pass</th><th scope="col">Status</th><th scope="col" class="num">Booked</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>` : '<p class="fine">Nobody named has booked this one yet.</p>'}
        ${API.mode === 'demo' && (un.booked || un.wait) ? `<p class="fine" style="margin-top:12px">Prototype: plus ${plural(un.booked, 'sample seat')} and ${un.wait} sample waitlist places that have no names.</p>` : ''}
      </div>
      <div class="btnrow">
        <button class="btn btn--primary" type="button" id="csv">${ui('download')}Download attendee list (CSV)</button>
        <a class="btn" href="door.html?ws=${w.id}">${ui('door')}Open door check-in</a>
      </div>`;
  }

  detailEl.addEventListener('click', e => {
    const step = e.target.closest('[data-cstep]');
    if (step) {
      const input = $('#cap');
      input.value = Math.max(Number(input.min) || 1, (Number(input.value) || 0) + Number(step.dataset.cstep));
    }
    if (e.target.closest('#csv')) downloadCsv();
  });

  detailEl.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const btn = e.target.querySelector('[type="submit"]');
    busy = true;
    btn.disabled = true;
    try {
      const r = await API.setCapacity(current, $('#cap').value);
      IW.toast(r.promoted ? `Capacity saved. ${plural(r.promoted, 'person', 'people')} moved up from the waitlist.` : 'Capacity saved.');
      await loadAll();
      $('#cap').focus();
    } catch (ex) {
      IW.toast(ex.message, 'err');
      btn.disabled = false;
    } finally {
      busy = false;
    }
  });

  /* ---------- CSV for the speaker and the attendance record ---------- */
  function downloadCsv() {
    const w = IW.ws(current);
    // Quote every cell, and stop spreadsheet apps treating a name like "=SUM(…)" as a formula
    const cell = v => {
      let s = String(v == null ? '' : v);
      if (/^[=+\-@]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const head = ['Name', 'Email', 'College', 'Pass type', 'Pass code', 'Status', 'Waitlist position', 'Booked at', 'Checked in at'];
    const rows = people.list.map(b => [
      b.person.name, b.person.email, b.person.college, IW.kind(b.person), b.pass, IW.status(b).label,
      b.pos || '', new Date(b.at).toISOString(), b.inAt ? new Date(b.inAt).toISOString() : ''
    ]);
    const csv = [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n');
    const slug = w.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    IW.download(`${w.id}-${slug}-attendees.csv`, 'text/csv;charset=utf-8', '﻿' + csv);
    IW.toast(`Downloaded ${plural(rows.length, 'row')} for ${w.title}.`);
  }

  async function loadAll() {
    board = await API.listWorkshops();
    renderStats();
    renderList();
    await loadDetail();
  }

  // Bookings and check-ins from other tabs or devices
  API.subscribe(async () => {
    const keepFocus = document.activeElement && document.activeElement.id;
    await loadAll();
    if (keepFocus && $('#' + keepFocus)) $('#' + keepFocus).focus();
  });

  loadAll().then(() => {
    // Opened with ?ws=: bring that workshop into view in the list
    const el = listEl.querySelector('[aria-current="true"]'), box = listEl.closest('.queuebox');
    if (el && box.scrollHeight > box.clientHeight) box.scrollTop = el.offsetTop - 70;
    else if (el && box.scrollWidth > box.clientWidth) el.parentElement.scrollLeft = el.offsetLeft - 8;
  }).catch(() => { detailEl.innerHTML = '<p class="error" role="alert">Couldn’t load the workshops. Reload to try again.</p>'; });
})();
