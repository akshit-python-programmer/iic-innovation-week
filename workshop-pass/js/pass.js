/* My pass: the QR ticket and every workshop on it */
(() => {
  'use strict';
  const { $, esc, ui, art, plural } = IW;
  const me = IW.appBar('pass');
  if (!me) return;
  IW.footer();

  const MAX = API.MAX_PER_PASS;
  const listEl = $('#list'), icsBtn = $('#ics');
  let mine = [], asking = null, busy = false;

  /* ---------- The pass ---------- */
  const qrText = API.QR_PREFIX + me.code;
  const qr = IW.qr(qrText);
  $('#pass').innerHTML = `
    <article class="ticket" aria-label="Your Innovation Week pass">
      <div class="ticket__main">
        <div class="ticket__top"><span class="ticket__brand">Innovation Week ’27</span><span>15–19 March 2027 · IIC VIT Vellore</span></div>
        <div>
          <p class="ticket__label">Universal workshop pass</p>
          <p class="ticket__name">${esc(me.name)}</p>
        </div>
        <div class="ticket__meta">
          <div><span class="k">College</span><b>${esc(me.college)}</b></div>
          <div><span class="k">Pass type</span><b>${IW.kind(me)}</b></div>
          <div><span class="k">Pass code</span><b class="mono">${esc(me.code)}</b></div>
          <button class="btn btn--sm" type="button" data-copy>${ui('copy')}Copy code</button>
        </div>
        <p class="ticket__note">
          Valid for every workshop you reserve. Seats nobody scans into within ${API.RELEASE_AFTER_MIN} minutes of the start go to the waitlist, so come on time.
          ${me.kind === 'ext' ? `<br>Your stay: on campus at <span class="ph">[hostel block]</span>. Bring your college ID to check in.` : ''}
        </p>
      </div>
      <div class="ticket__stub">
        ${qr ? `<div class="qr">${qr}</div>` : `<div class="qr qr--text">The QR didn’t load. Show this code at the door:<span class="mono">${esc(me.code)}</span></div>`}
        <p class="ticket__scan">Scan at the door</p>
      </div>
    </article>`;
  $('#pass').addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) IW.copy(me.code, b); });

  /* ---------- Workshops on the pass ---------- */
  const gone = b => !API.ACTIVE.includes(b.status);
  function rowHtml(b) {
    const w = IW.ws(b.ws);
    let end = IW.chip(b);
    if (asking === b.ws && !gone(b)) {
      const seat = b.status === 'reserved';
      end = `
        <div class="ask" role="group" aria-labelledby="ask-${w.id}">
          <p id="ask-${w.id}">${seat ? 'Give up your seat? Someone on the waitlist gets it straight away.' : 'Leave the waitlist? You’d lose your place.'}</p>
          <div class="btnrow">
            <button class="btn btn--sm btn--danger" type="button" data-cancel="${w.id}">${seat ? 'Give it up' : 'Leave'}</button>
            <button class="btn btn--sm" type="button" data-keep="${w.id}">Keep it</button>
          </div>
        </div>`;
    } else if (b.status === 'reserved' || b.status === 'waitlist') {
      end += `<button class="btn btn--sm" type="button" data-ask="${w.id}" aria-label="${b.status === 'waitlist' ? 'Leave the waitlist for' : 'Cancel your seat in'} ${esc(w.title)}">${b.status === 'waitlist' ? 'Leave' : 'Cancel'}</button>`;
    }
    let note = '';
    if (b.status === 'waitlist') note = `<span>${ui('wait')}We’ll email you if a seat opens.</span>`;
    if (b.status === 'in') note = `<span>${ui('check')}Scanned in at ${IW.clock(b.inAt)}</span>`;
    if (b.status === 'released') note = `<span>${ui('alert')}Not scanned in within ${API.RELEASE_AFTER_MIN} minutes, so the seat went to someone at the door.</span>`;
    return `
      <li class="brow${gone(b) ? ' is-gone' : ''}" data-track="${w.track}" id="b-${w.id}">
        <div class="brow__time">${IW.t(w.start)}<small>to ${IW.t(w.end)}</small></div>
        <div class="brow__main">
          <p class="brow__title">${esc(w.title)}</p>
          <p class="brow__sub"><span>${ui('pin')}${esc(w.venue)}</span>${w.laptop ? `<span>${ui('laptop')}Bring a laptop</span>` : ''}${note}</p>
        </div>
        <div class="brow__end">${end}</div>
      </li>`;
  }

  function render() {
    const act = mine.filter(b => !gone(b));
    const seats = act.filter(b => b.status !== 'waitlist').length;
    IW.setHeld(act.length);
    $('#bk-sub').textContent = act.length
      ? `${plural(seats, 'seat')} reserved${act.length > seats ? `, ${act.length - seats} on a waitlist` : ''}. ${act.length} of ${MAX} spots on your pass used.`
      : `Your pass holds up to ${MAX} workshops.`;
    icsBtn.hidden = !seats;

    if (!mine.length) {
      listEl.innerHTML = `
        <div class="empty">
          ${art('cal')}
          <h3>No workshops yet</h3>
          <p>Your pass gets you into any workshop of the week. Reserve seats and they’ll show up here, by day.</p>
          <a class="btn btn--primary" href="workshops.html">Browse workshops</a>
        </div>`;
      return;
    }
    const sorted = mine.slice().sort((a, b) => IW.sortWs(IW.ws(a.ws), IW.ws(b.ws)));
    listEl.innerHTML = API.days.map(d => {
      const rows = sorted.filter(b => IW.ws(b.ws).day === d.id);
      if (!rows.length) return '';
      return `
        <section class="bday" aria-labelledby="bd-${d.id}">
          <h3 id="bd-${d.id}">${esc(d.long)}<span class="chip">Day ${d.n}</span></h3>
          <ul class="blist">${rows.map(rowHtml).join('')}</ul>
        </section>`;
    }).join('');
  }

  const focusRow = (id, sels) => {
    const root = $(`#b-${id}`);
    for (const s of sels) { const el = root && root.querySelector(s); if (el) { el.focus(); return true; } }
    return false;
  };

  async function load() { mine = await API.myBookings(); }

  listEl.addEventListener('click', async e => {
    const t = e.target.closest('button');
    if (!t || busy) return;
    if (t.dataset.ask) {
      asking = t.dataset.ask;
      render();
      focusRow(asking, ['[data-keep]']);
    } else if (t.dataset.keep) {
      const id = t.dataset.keep;
      asking = null;
      render();
      focusRow(id, ['[data-ask]']);
    } else if (t.dataset.cancel) {
      const id = t.dataset.cancel;
      busy = true;
      t.disabled = true;
      t.textContent = 'Cancelling…';
      try {
        const r = await API.cancel(id);
        IW.toast(r.wasSeat ? `You gave up your seat in ${r.title}.` : `You left the waitlist for ${r.title}.`);
      } catch (ex) {
        IW.toast(ex.message, 'err');
      }
      asking = null;
      await load();
      render();
      $('#bk-title').focus();
      busy = false;
    }
  });

  /* ---------- Add to calendar: an .ics file of reserved seats ---------- */
  icsBtn.insertAdjacentHTML('afterbegin', ui('cal'));
  icsBtn.addEventListener('click', () => {
    const pad = n => String(n).padStart(2, '0');
    // Times on the schedule are IST (UTC+5:30)
    const utc = (date, hhmm) => {
      const [y, m, d] = date.split('-').map(Number), [h, mi] = hhmm.split(':').map(Number);
      const x = new Date(Date.UTC(y, m - 1, d, h, mi) - 330 * 60000);
      return `${x.getUTCFullYear()}${pad(x.getUTCMonth() + 1)}${pad(x.getUTCDate())}T${pad(x.getUTCHours())}${pad(x.getUTCMinutes())}00Z`;
    };
    const txt = s => String(s).replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, '\\n');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//IIC VIT Vellore//Innovation Week 27 Workshops//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    mine.filter(b => b.status === 'reserved' || b.status === 'in').forEach(b => {
      const w = IW.ws(b.ws), d = IW.day(w.day);
      lines.push(
        'BEGIN:VEVENT',
        `UID:${b.id}-${me.code}@innovation-week-27`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${utc(d.date, w.start)}`,
        `DTEND:${utc(d.date, w.end)}`,
        `SUMMARY:${txt(w.title + ' (Innovation Week ’27)')}`,
        `LOCATION:${txt(w.venue + ', VIT Vellore')}`,
        `DESCRIPTION:${txt(w.blurb + (w.laptop ? ' Bring a charged laptop.' : '') + ' Show your pass QR (' + me.code + ') at the door.')}`,
        'END:VEVENT'
      );
    });
    lines.push('END:VCALENDAR');
    IW.download('innovation-week-27-workshops.ics', 'text/calendar', lines.join('\r\n'));
    IW.toast('Downloaded your workshops as a calendar file.');
  });

  // A door scan or a waitlist promotion in another tab: update the list and say so
  API.subscribe(async () => {
    const before = Object.fromEntries(mine.map(b => [b.ws, b.status]));
    await load();
    render();
    mine.forEach(b => {
      const was = before[b.ws], w = IW.ws(b.ws);
      if (was === 'reserved' && b.status === 'in') IW.toast(`Checked in to ${w.title}. Enjoy the workshop.`);
      if (was === 'waitlist' && b.status === 'reserved') IW.toast(`A seat opened up: you’re in ${w.title}.`);
    });
  });

  load().then(render).catch(() => {
    listEl.innerHTML = '<p class="error" role="alert">Couldn’t load your workshops. Reload the page to try again.</p>';
  });
})();
