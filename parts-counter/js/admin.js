/* Moderator panel: review the AI check, approve or reject, issue pickup codes */
(() => {
  'use strict';
  const { $, esc, ui, art, part, plural } = IH;
  if (!IH.staffBar('admin')) return;
  IH.footer();

  const FILTERS = [
    { id: 'review', label: 'Needs review', test: o => o.status === 'review' || o.status === 'submitted' },
    { id: 'approved', label: 'Approved', test: o => ['approved', 'collected', 'returned'].includes(o.status) },
    { id: 'rejected', label: 'Rejected', test: o => o.status === 'rejected' },
    { id: 'all', label: 'All', test: () => true }
  ];
  let filter = 'review', selected = null, orders = [], stock = {}, busy = false;

  const visible = () => {
    const list = orders.filter(FILTERS.find(f => f.id === filter).test);
    // The review queue is first come, first served; everything else is newest first.
    return filter === 'review' ? list.sort((a, b) => a.no - b.no) : list;
  };

  async function load() {
    [orders, stock] = await Promise.all([API.listOrders(), API.getStock()]);
    render();
  }

  /* ---------- Queue ---------- */
  function render() {
    $('#filters').innerHTML = FILTERS.map(f => `
      <button type="button" class="filter" data-filter="${f.id}" aria-pressed="${f.id === filter}">
        ${f.label}<span class="n">${orders.filter(f.test).length}</span>
      </button>`).join('');

    const list = visible();
    if (!list.some(o => o.no === selected)) selected = list.length ? list[0].no : null;

    $('#qlist').innerHTML = list.length ? list.map(o => {
      const flagged = o.ai && o.ai.verdict === 'flag' && o.status === 'review';
      return `
        <li>
          <button class="qitem" type="button" data-no="${o.no}" aria-current="${o.no === selected}">
            <span class="qitem__top"><span class="qitem__no">${IH.no(o.no)}</span><span class="qitem__meta">${IH.ago(o.createdAt)}</span></span>
            <span class="qitem__team">${esc(o.team)}</span>
            <span class="qitem__meta"><span>${esc(o.project)}</span><span>${plural(IH.partCount(o), 'part')}${o.prints.length ? `, ${plural(o.prints.length, 'print')}` : ''}</span></span>
            <span class="qitem__chips">
              ${flagged ? `<span class="chip tone-amber">${ui('flag')}AI flagged</span>` : ''}
              ${filter !== 'review' ? IH.chip(o) : ''}
            </span>
          </button>
        </li>`;
    }).join('') : '<li class="muted qempty">Nothing here.</li>';

    $('#detail').innerHTML = detailHtml(orders.find(o => o.no === selected));
  }

  /* ---------- Detail ---------- */
  function aiHtml(o) {
    const ai = o.ai;
    if (!ai) return `<div class="aibox"><span class="aibox__icon">${ui('spark')}</span><div class="aibox__body"><h3>AI check running</h3><p>The verdict appears here in a few seconds.</p></div></div>`;
    const pass = ai.verdict === 'pass';
    return `
      <div class="aibox${pass ? '' : ' is-flag'}">
        <span class="aibox__icon">${ui('spark')}</span>
        <div class="aibox__body">
          <h3 id="ai-title">${pass ? 'AI check: looks fine' : 'AI check: needs a closer look'}</h3>
          <p>${esc(ai.summary)}</p>
          ${ai.flags.length ? `<ul class="flags">${ai.flags.map(f => `<li>${ui('alert')}<span>${esc(f)}</span></li>`).join('')}</ul>` : ''}
          <!-- BACKEND: show the model name and a link to the raw LLM response for audit. -->
          <p class="aibox__fine">Checked by <span class="ph">[LLM model]</span>. The verdict only sorts the queue. You make the call.</p>
        </div>
      </div>`;
  }

  function partsTable(o) {
    const live = o.status === 'review' || o.status === 'submitted';
    const rows = o.items.map(l => {
      const p = part(l.id), left = stock[l.id] ?? 0;
      const over = l.qty > p.limit, short = live && l.qty > left;
      return `
        <tr class="${over || short ? 'is-over' : ''}">
          <td><div class="partcell"><span class="tile" data-cat="${p.cat}">${art(p.art)}</span>
            <span><b>${esc(p.name)}</b>${p.returnable ? `<br><span class="loan">${ui('ret')}Returnable</span>` : ''}</span></div></td>
          <td><span class="binchip">${p.bin}</span></td>
          <td class="num"><b>${l.qty}</b></td>
          <td class="num">${p.limit}${over ? ' <span class="chip tone-red">Over</span>' : ''}</td>
          <td class="num">${left}${short ? ' <span class="chip tone-red">Short</span>' : ''}</td>
        </tr>`;
    }).join('');
    return `
      <div class="tablewrap">
        <table class="tbl">
          <thead><tr><th scope="col">Part</th><th scope="col">Bin</th><th scope="col" class="num">Asked</th><th scope="col" class="num">Team limit</th><th scope="col" class="num">In stock</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }

  function printsTable(o) {
    if (!o.prints.length) return '';
    return `
      <section aria-labelledby="pr-title">
        <h3 id="pr-title">3D prints</h3>
        <div class="tablewrap">
          <table class="tbl">
            <thead><tr><th scope="col">File</th><th scope="col">Material</th><th scope="col" class="num">Infill</th><th scope="col" class="num">Copies</th></tr></thead>
            <tbody>${o.prints.map(j => `
              <tr>
                <td><div class="partcell"><span class="tile tile--print">${art('cube')}</span><span><b>${esc(j.file)}</b><br><span class="muted">${IH.size(j.size)}${j.notes ? `. ${esc(j.notes)}` : ''}</span></span></div></td>
                <td>${esc(j.material)}, ${esc(j.colour)}</td>
                <td class="num">${j.infill}%</td>
                <td class="num"><b>${j.copies}</b></td>
              </tr>`).join('')}</tbody>
          </table>
        </div>
      </section>`;
  }

  function decideHtml(o) {
    if (o.status === 'review' || o.status === 'submitted') {
      return `
        <section class="decide" aria-labelledby="decide-title">
          <h3 class="vh" id="decide-title">Decision</h3>
          <label class="field" id="f-note">
            <span class="field__label">Note to the team</span>
            <textarea id="note" rows="3" maxlength="400" aria-describedby="note-err" placeholder="Optional when approving. Needed when rejecting, so the team knows what to change."></textarea>
            <span class="error" id="note-err" hidden></span>
          </label>
          <div class="btnrow">
            <button class="btn btn--danger" type="button" data-reject>${ui('x')}Reject</button>
            <button class="btn btn--primary btn--lg" type="button" data-approve${o.status === 'submitted' ? ' disabled' : ''}>${ui('check')}Approve and issue code</button>
          </div>
        </section>`;
    }
    const m = o.moderator || {};
    if (o.status === 'rejected') {
      return `<section class="decide"><p><b>Rejected ${m.at ? IH.time(m.at) : ''}.</b></p><blockquote class="quote">${esc(m.note)}</blockquote></section>`;
    }
    return `
      <section class="decide">
        <div class="issued">
          <div><span class="k">Pickup code</span><span class="codechip">${esc(o.code)}</span></div>
          <div>
            <p><b>Approved ${m.at ? IH.time(m.at) : ''}.</b> ${o.status === 'approved' ? 'Waiting for the team at the counter.' : o.status === 'collected' ? 'Collected by the team.' : 'Returned and closed.'}</p>
            ${m.note ? `<p class="muted">Note: ${esc(m.note)}</p>` : ''}
          </div>
        </div>
      </section>`;
  }

  function detailHtml(o) {
    if (!o) {
      return `
        <div class="empty">
          ${art('breadboard')}
          <h2>${filter === 'review' ? 'The queue is clear' : 'Nothing to show'}</h2>
          <p>${filter === 'review' ? 'No requests are waiting. New ones appear here as soon as teams submit them.' : 'Pick another filter to see more requests.'}</p>
        </div>`;
    }
    return `
      <article class="panel review" aria-labelledby="rv-title">
        <header class="review__head">
          <div>
            <p>Request ${IH.no(o.no)}, submitted ${IH.ago(o.createdAt)}</p>
            <h2 id="rv-title" tabindex="-1">${esc(o.team)}</h2>
            <p>${esc(o.project)}</p>
          </div>
          ${IH.chip(o)}
        </header>
        <section aria-labelledby="ai-title">${aiHtml(o)}</section>
        <section aria-labelledby="why-title" class="stack-s">
          <h3 id="why-title">Why they need it</h3>
          <blockquote class="quote">${esc(o.reason)}</blockquote>
          <div class="attach">
            ${o.diagram ? (o.diagram.url
              ? `<a href="${esc(o.diagram.url)}" target="_blank" rel="noopener noreferrer">${ui('file')}${esc(o.diagram.name)} <span class="muted">${IH.size(o.diagram.size)}</span></a>`
              : `<span class="file" title="Only the file name is stored until uploads are switched on">${ui('file')}${esc(o.diagram.name)} <span class="muted">${IH.size(o.diagram.size)}</span></span>`) : ''}
            ${o.tinkercad ? `<a href="${esc(o.tinkercad)}" target="_blank" rel="noopener noreferrer">${ui('link')}Tinkercad circuit</a>` : ''}
            ${!o.diagram && !o.tinkercad ? '<span class="chip tone-red">No diagram attached</span>' : ''}
          </div>
        </section>
        <section aria-labelledby="pt-title">
          <h3 id="pt-title">Parts</h3>
          ${partsTable(o)}
        </section>
        ${printsTable(o)}
        ${decideHtml(o)}
      </article>`;
  }

  /* ---------- Actions ---------- */
  function noteError(msg) {
    const e = $('#note-err');
    e.innerHTML = ui('alert') + `<span>${esc(msg)}</span>`;
    e.hidden = false;
    $('#f-note').classList.add('is-invalid');
    $('#note').focus();
  }

  async function decide(kind) {
    if (busy) return;
    const o = orders.find(x => x.no === selected);
    const note = $('#note').value;
    if (kind === 'reject' && !note.trim()) return noteError('Add a note so the team knows what to change.');
    busy = true;
    document.querySelectorAll('[data-approve],[data-reject]').forEach(b => { b.disabled = true; });
    try {
      if (kind === 'approve') {
        const done = await API.approveOrder(o.no, note);
        IH.toast(`Approved ${IH.no(o.no)} for ${o.team}. Code ${done.code} issued.`);
      } else {
        await API.rejectOrder(o.no, note);
        IH.toast(`Rejected ${IH.no(o.no)}. ${o.team} can see your note.`);
      }
      selected = null; // move on to the next request in the queue
      await load();
      const next = $('.qitem[aria-current="true"]');
      if (next) next.focus();
    } catch (ex) {
      IH.toast(ex.message, 'err');
      await load();
    } finally {
      busy = false;
    }
  }

  $('#filters').addEventListener('click', e => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    filter = b.dataset.filter;
    selected = null;
    render();
    $(`[data-filter="${filter}"]`).focus();
  });
  $('#qlist').addEventListener('click', e => {
    const b = e.target.closest('.qitem');
    if (!b) return;
    selected = Number(b.dataset.no);
    render();
    $(`.qitem[data-no="${selected}"]`).focus();
    if (window.matchMedia('(max-width: 1023px)').matches) $('#rv-title').focus();
  });
  $('#detail').addEventListener('click', e => {
    if (e.target.closest('[data-approve]')) decide('approve');
    else if (e.target.closest('[data-reject]')) decide('reject');
  });
  $('#detail').addEventListener('input', e => {
    if (e.target.id === 'note' && e.target.value.trim()) { $('#note-err').hidden = true; $('#f-note').classList.remove('is-invalid'); }
  });

  // New requests arrive live. Keep a half-typed note.
  API.subscribe(async () => {
    if (busy) return;
    const typed = $('#note') ? $('#note').value : '';
    const was = selected;
    await load();
    if (typed && selected === was && $('#note')) $('#note').value = typed;
  });

  load().catch(ex => {
    $('#detail').innerHTML = `<div class="empty"><h2>Can’t load requests</h2><p>${esc(ex.message)}</p><button class="btn" type="button" onclick="location.reload()">Try again</button></div>`;
  });
})();
