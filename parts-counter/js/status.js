/* My orders: progress track, pickup ticket, parts and review notes */
(() => {
  'use strict';
  const { $, esc, ui, art, plural } = IH;
  if (!IH.appBar('status')) return;
  IH.footer();

  const body = $('#body');
  let selected = Number(IH.qs('id')) || null;
  const seen = {};      // request no → last status, to spot a fresh approval
  let firstLoad = true;

  /* ---------- Pieces ---------- */
  const listHtml = orders => `
    <nav class="olist" aria-label="Your requests">
      ${orders.map(o => `
        <a class="oitem" href="status.html?id=${o.no}" data-no="${o.no}"${o.no === selected ? ' aria-current="true"' : ''}>
          <span class="oitem__top"><span class="oitem__no">${IH.no(o.no)}</span><span class="oitem__when">${IH.ago(o.createdAt)}</span></span>
          <span class="oitem__proj">${esc(o.project)}</span>
          ${IH.chip(o)}
        </a>`).join('')}
    </nav>`;

  const trackHtml = o => {
    const steps = IH.steps(o);
    const sub = s => s.state === 'todo' ? '' : [s.note, s.at && s.state !== 'current' ? IH.clock(s.at) : ''].filter(Boolean).join(', ');
    return `
      <ol class="track" style="--n:${steps.length}" aria-label="Progress">
        ${steps.map((s, i) => `
          <li class="is-${s.state}"${s.state === 'current' ? ' aria-current="step"' : ''}>
            <span class="track__dot">${s.state === 'done' ? ui('check') : s.state === 'fail' ? ui('x') : i + 1}</span>
            <span class="track__label">${s.label}</span>
            <span class="track__at">${esc(sub(s))}</span>
          </li>`).join('')}
      </ol>`;
  };

  const stubHtml = o => {
    const loan = IH.returnables(o).reduce((n, l) => n + l.qty, 0);
    return `
      <div class="ticket__stub">
        <div><span class="k">Request</span><b>${IH.no(o.no)}</b></div>
        <div><span class="k">Parts</span><b>${IH.partCount(o)}</b></div>
        ${o.prints.length ? `<div><span class="k">Prints</span><b>${o.prints.length}</b></div>` : ''}
        <div><span class="k">Borrowed</span><b>${loan}</b></div>
      </div>`;
  };

  /* The receipt token. One ticket, four states: pending, issued, collected, closed. */
  function ticketHtml(o, fresh) {
    if (o.status === 'rejected') {
      return `
        <div class="notice tone-red" role="note">
          <h3>Not approved</h3>
          <p>The moderator left this note:</p>
          <blockquote class="quote">${esc(o.moderator && o.moderator.note)}</blockquote>
          <div class="btnrow"><button class="btn btn--primary" type="button" data-resubmit="${o.no}">${ui('edit')}Edit and resubmit</button></div>
        </div>`;
    }

    const brand = '<div class="ticket__top"><span class="ticket__brand">InnoHack ’27 Parts counter</span></div>';

    if (o.status === 'submitted' || o.status === 'review') {
      return `
        <div class="ticket is-pending">
          <div class="ticket__main">
            ${brand}
            <span class="ticket__stamp">Not issued yet</span>
            <div>
              <p class="ticket__label">Pickup code</p>
              <!-- BACKEND: filled with the server-issued code once a moderator approves -->
              <p class="ticket__code" data-token-code><span class="ph">[Unique Token Code]</span></p>
            </div>
            <p class="ticket__note">Your code is issued when a moderator approves this request. This page updates on its own, so you can leave it open.</p>
          </div>
          ${stubHtml(o)}
        </div>`;
    }

    const loan = IH.returnables(o).length > 0;
    const approvedAt = (o.history.find(h => h.s === 'approved') || {}).at;
    const stamp = o.status === 'collected' ? 'Collected' : o.status === 'returned' ? 'Returned' : '';
    const closed = o.status === 'returned' || (o.status === 'collected' && !loan);
    const note = {
      approved: `Show this code at <span class="ph">[counter location]</span>. Keep it: you’ll need the same code to return borrowed items.`,
      collected: loan
        ? `Bring back the items marked “Return after the event” by <span class="ph">[return deadline]</span>. The counter will ask for this same code.`
        : 'Everything has been collected and nothing needs to come back. Good luck with the build.',
      returned: 'Everything borrowed is back at the counter. This code is now closed.'
    }[o.status];

    return `
      <div class="ticket${fresh ? ' is-new' : ''}${closed ? ' is-closed' : ''}">
        <div class="ticket__main">
          ${brand}
          ${stamp ? `<span class="ticket__stamp">${stamp}</span>` : ''}
          <div>
            <p class="ticket__label">Pickup code</p>
            <!-- BACKEND: server-issued code. The counter person types this in to release parts and again for returns. -->
            <p class="ticket__code" data-token-code>${esc(o.code)}</p>
          </div>
          <div class="ticket__meta">
            <div><span class="k">Team</span><b>${esc(o.team)}</b></div>
            <div><span class="k">Approved</span><b>${approvedAt ? IH.time(approvedAt) : ''}</b></div>
            ${closed ? '' : `<button class="btn btn--sm" type="button" data-copy="${esc(o.code)}">${ui('copy')}Copy code</button>`}
          </div>
          <p class="ticket__note">${note}</p>
        </div>
        ${stubHtml(o)}
      </div>`;
  }

  function partsHtml(o) {
    return `
      <section class="panel" aria-labelledby="parts-title">
        <h3 id="parts-title">Parts</h3>
        <ul class="lines">
          ${o.items.map(l => IH.partLine(l)).join('')}
          ${o.prints.map(j => IH.printLine(j)).join('')}
        </ul>
        ${o.prints.length && o.status === 'approved' ? '<p class="hint">Prints run in the order requests are approved. They wait for you on the print shelf at the counter.</p>' : ''}
      </section>`;
  }

  function notesHtml(o) {
    const ai = o.ai;
    return `
      <section class="panel" aria-labelledby="notes-title">
        <h3 id="notes-title">Review notes</h3>
        <div class="stack-s">
          <p class="sub">AI check</p>
          ${!ai ? '<p><span class="chip tone-sky">Running</span></p>'
            : ai.verdict === 'pass'
              ? `<p><span class="chip tone-green">${ui('check')}Passed</span></p>`
              : `<p><span class="chip tone-amber">${ui('flag')}Flagged for a closer look</span></p>
                 <ul class="flags">${ai.flags.map(f => `<li>${ui('alert')}<span>${esc(f)}</span></li>`).join('')}</ul>`}
          <p class="hint">The AI check only sorts the queue. A moderator makes every decision.</p>
        </div>
        ${o.moderator && o.status !== 'rejected' && o.moderator.note ? `
          <div class="stack-s">
            <p class="sub">Moderator</p>
            <blockquote class="quote">${esc(o.moderator.note)}</blockquote>
          </div>` : ''}
        <div class="stack-s">
          <p class="sub">What you told us</p>
          <blockquote class="quote">${esc(o.reason)}</blockquote>
          <div class="attach">
            ${o.diagram ? (o.diagram.url
              ? `<a href="${esc(o.diagram.url)}" target="_blank" rel="noopener noreferrer">${ui('file')}${esc(o.diagram.name)}</a>`
              : `<span class="file">${ui('file')}${esc(o.diagram.name)}</span>`) : ''}
            ${o.tinkercad ? `<a href="${esc(o.tinkercad)}" target="_blank" rel="noopener noreferrer">${ui('link')}Tinkercad circuit</a>` : ''}
          </div>
        </div>
      </section>`;
  }

  function detailHtml(o, fresh) {
    return `
      <section class="od" aria-labelledby="od-title">
        <header class="od__head">
          <div>
            <h2 id="od-title" tabindex="-1">Request ${IH.no(o.no)}</h2>
            <p>${esc(o.project)}. Submitted ${IH.time(o.createdAt)}.</p>
          </div>
          ${IH.chip(o)}
        </header>
        ${trackHtml(o)}
        ${ticketHtml(o, fresh)}
        <div class="od__grid">${partsHtml(o)}${notesHtml(o)}</div>
      </section>`;
  }

  /* ---------- Load and render ---------- */
  async function load() {
    const orders = await API.myOrders();
    if (!orders.length) {
      body.innerHTML = `
        <div class="empty">
          ${art('cube')}
          <h2>No requests yet</h2>
          <p>Pick parts from Components or upload a model on 3D prints, then submit your request. It shows up here with its pickup code.</p>
          <div class="btnrow">
            <a class="btn btn--primary" href="catalog.html">Browse components</a>
            <a class="btn" href="print.html">Upload a 3D print</a>
          </div>
        </div>`;
      return;
    }
    if (!orders.some(o => o.no === selected)) selected = orders[0].no;
    const o = orders.find(x => x.no === selected);
    const fresh = !firstLoad && seen[o.no] === 'review' && o.status === 'approved';
    orders.forEach(x => { seen[x.no] = x.status; });
    firstLoad = false;

    body.innerHTML = `<div class="orders">${listHtml(orders)}${detailHtml(o, fresh)}</div>`;
    if (fresh) IH.toast(`Request ${IH.no(o.no)} is approved. Your pickup code is ready.`);
  }

  body.addEventListener('click', e => {
    const item = e.target.closest('.oitem');
    const copy = e.target.closest('[data-copy]');
    const resubmit = e.target.closest('[data-resubmit]');
    if (item) {
      e.preventDefault();
      selected = Number(item.dataset.no);
      history.replaceState(null, '', `status.html?id=${selected}`);
      load().then(() => $('#od-title').focus());
    } else if (copy) {
      IH.copy(copy.dataset.copy, copy);
    } else if (resubmit) {
      resubmit.disabled = true;
      Promise.resolve(API.restoreToCart(Number(resubmit.dataset.resubmit)))
        .then(() => { location.href = 'checkout.html'; })
        .catch(ex => { resubmit.disabled = false; IH.toast(ex.message, 'err'); });
    }
  });

  // Live updates when a moderator approves or rejects (Firestore listener, or another tab in demo mode)
  API.subscribe(load);
  load().catch(ex => {
    body.innerHTML = `<div class="empty"><h2>Can’t load your requests</h2><p>${esc(ex.message)}</p><button class="btn" type="button" onclick="location.reload()">Try again</button></div>`;
  });
})();
