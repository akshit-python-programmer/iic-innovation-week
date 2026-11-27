/* Door check-in: scan passes into one workshop */
(() => {
  'use strict';
  const { $, esc, ui, plural } = IW;
  if (!IW.staffBar('door')) return;
  IW.footer();

  const sel = $('#ws'), input = $('#code'), form = $('#scan'), result = $('#result');
  const scanBtn = $('#scan-btn'), roomEl = $('#room'), logEl = $('#log'), barEl = $('#sessionbar');
  const STORE = 'iw27-door-ws';
  let wsId = null, stats = null, busy = false, last = null, releaseAsk = false;

  scanBtn.insertAdjacentHTML('afterbegin', ui('check'));

  /* ---------- Which workshop this door is for ---------- */
  sel.innerHTML = API.days.map(d => `
    <optgroup label="${esc(d.long)}">
      ${API.workshops.filter(w => w.day === d.id).slice().sort(IW.sortWs).map(w =>
        `<option value="${w.id}">${esc(d.abbr)} ${esc(IW.range(w))} · ${esc(w.title)} · ${esc(w.venue)}</option>`).join('')}
    </optgroup>`).join('');
  let saved = null;
  try { saved = localStorage.getItem(STORE); } catch (e) { /* storage blocked */ }
  const pick = [IW.qs('ws'), saved, 'w01'].find(id => id && IW.ws(id));
  sel.value = pick;
  wsId = pick;
  sel.addEventListener('change', () => {
    wsId = sel.value;
    try { localStorage.setItem(STORE, wsId); } catch (e) { /* fine */ }
    result.innerHTML = '';
    last = null;
    releaseAsk = false;
    refresh();
    input.focus();
  });

  // Demo mode only: passes to try
  if (API.mode === 'demo') form.insertAdjacentHTML('beforeend', `
    <p class="demo">${ui('alert')}<span>Prototype, for “Arduino from zero” (Mon 10 am): try
    <button type="button" class="linkbtn" data-try="K7Q2-M9TX">K7Q2-M9TX</button> (has a seat),
    <button type="button" class="linkbtn" data-try="R4FZ-8HWC">R4FZ-8HWC</button> (already in) or
    <button type="button" class="linkbtn" data-try="W3NB-6YPK">W3NB-6YPK</button> (no seat here, booked into another room).
    Your own pass works too.</span></p>`);

  /* ---------- Room summary ---------- */
  async function refresh() {
    const all = await API.listWorkshops();
    stats = all.find(w => w.id === wsId);
    renderBar();
    renderRoom();
    renderLog();
  }

  function renderBar() {
    const w = stats;
    barEl.dataset.track = w.track;
    barEl.innerHTML = `
      <div class="sessionbar__top">
        <h2>${esc(w.title)}</h2>
        <p>${esc(IW.when(w))} · ${esc(w.venue)}</p>
      </div>
      ${IW.meter(w, 'meter--lg')}
      <p class="sessionbar__nums">
        <span><b>${w.checked}</b> checked in</span>
        <span><b>${w.booked}</b> of ${w.cap} seats taken</span>
        <span><b>${w.free}</b> free</span>
        <span><b>${w.wait}</b> on the waitlist</span>
      </p>`;
  }

  function renderRoom() {
    const w = stats, noShows = w.booked - w.checked;
    roomEl.innerHTML = `
      <h2 id="room-title">No-shows</h2>
      <dl class="tally">
        <div><dt>Not scanned in yet</dt><dd>${noShows}</dd></div>
        <div><dt>Free seats</dt><dd>${w.free}</dd></div>
      </dl>
      <p class="fine">${API.RELEASE_AFTER_MIN} minutes after the start, release seats nobody has scanned into. Then admit people waiting at the door: waitlisted passes first, then walk-ins.</p>
      ${releaseAsk ? `
        <div class="ask" role="group" aria-labelledby="rel-q">
          <p id="rel-q">Release ${plural(noShows, 'seat')}? Anyone who reserved but hasn’t scanned in loses their seat.</p>
          <div class="btnrow">
            <button class="btn btn--sm btn--danger" type="button" data-release-yes>Release ${noShows}</button>
            <button class="btn btn--sm" type="button" data-release-no>Not yet</button>
          </div>
        </div>` : `<button class="btn btn--block" type="button" data-release${noShows ? '' : ' disabled'}>${ui('door')}Release no-shows</button>`}`;
  }

  async function renderLog() {
    const log = await API.doorLog(wsId);
    if (!log.length) { logEl.innerHTML = '<p class="fine">Nobody scanned in at this door yet.</p>'; return; }
    const what = { in: 'Checked in', walkin: 'Admitted at the door', undo: 'Check-in undone', release: 'Released no-shows' };
    logEl.innerHTML = `<ol>${log.slice(0, 12).map(l => `
      <li><time datetime="${l.at}">${IW.clock(l.at)}</time>
        <div><b>${what[l.kind] || l.kind}</b>${l.kind === 'release' ? `${plural(l.n || 0, 'seat')} freed` : `${esc(l.name)} <code>${esc(l.code)}</code>`}</div></li>`).join('')}</ol>`;
  }

  roomEl.addEventListener('click', async e => {
    if (e.target.closest('[data-release]')) {
      releaseAsk = true;
      renderRoom();
      roomEl.querySelector('[data-release-no]').focus();
    } else if (e.target.closest('[data-release-no]')) {
      releaseAsk = false;
      renderRoom();
      roomEl.querySelector('[data-release]').focus();
    } else if (e.target.closest('[data-release-yes]')) {
      const b = e.target.closest('[data-release-yes]');
      b.disabled = true;
      try {
        const r = await API.releaseNoShows(wsId);
        IW.toast(`Released ${plural(r.released, 'seat')}. Admit people at the door now.`);
      } catch (ex) { IW.toast(ex.message, 'err'); }
      releaseAsk = false;
      await refresh();
      if (last) render(last); // the admit button may be available now
      input.focus();
    }
  });

  /* ---------- Code field ---------- */
  input.addEventListener('input', () => { input.value = IW.formatCode(input.value); });

  form.addEventListener('submit', e => { e.preventDefault(); scan(input.value); });
  form.addEventListener('click', e => {
    const t = e.target.closest('[data-try]');
    if (!t) return;
    input.value = t.dataset.try;
    scan(t.dataset.try);
  });

  async function scan(raw) {
    if (busy) return;
    const code = API.normCode(raw);
    if (!code) return problem('Check the code', 'A pass code has 8 characters, like K7Q2-M9TX. Scan the QR again or type the code under it.');
    busy = true;
    scanBtn.disabled = true;
    try {
      last = await API.scan(code, wsId);
      render(last);
      await refresh();
    } catch (ex) {
      last = null;
      problem('Pass not found', esc(ex.message));
    } finally {
      busy = false;
      scanBtn.disabled = false;
    }
  }

  function problem(title, msg) {
    result.innerHTML = `
      <div class="result is-error" role="alert">
        <p class="result__big"><span class="mark">${ui('x')}</span>${esc(title)}</p>
        <p class="result__msg">${msg}</p>
      </div>`;
    input.focus();
    input.select();
  }

  /* ---------- What the volunteer sees after a scan ---------- */
  function render(r) {
    const p = r.pass, s = r.stats, b = r.booking;
    const who = `
      <div class="who">
        <p class="who__name">${esc(p.name)}</p>
        <p class="who__sub">${IW.kindChip(p)}<span>${esc(p.college)}</span><code class="mono">${esc(p.code)}</code></p>
      </div>`;
    const admit = label => s.free > 0
      ? `<button class="btn btn--primary" type="button" data-admit="${p.code}">${ui('check')}${label}</button>`
      : `<p class="fine">No seats are free right now. ${s.booked > s.checked ? 'Release the no-shows after ' + API.RELEASE_AFTER_MIN + ' minutes, then admit.' : 'The room is full.'}</p>`;
    const elsewhere = r.elsewhere && r.outcome !== 'in' && r.outcome !== 'already'
      ? `<p class="result__msg"><b>Wrong door?</b> They have a seat in ${esc(r.elsewhere.title)} at ${esc(r.elsewhere.venue)}, ${esc(IW.range(r.elsewhere))}.</p>` : '';

    let cls, mark, big, msg, foot = '';
    switch (r.outcome) {
      case 'in':
        cls = 'is-ok'; mark = 'check'; big = 'Checked in';
        msg = 'They had a reserved seat. Wave them in.';
        foot = `<button class="btn btn--sm" type="button" data-undo="${p.code}">${ui('undo')}Undo</button>`;
        break;
      case 'already':
        cls = 'is-warn'; mark = 'alert'; big = 'Already checked in';
        msg = `This pass was scanned in at ${IW.clock(b.inAt)}. If it’s a different person, ask for their college ID.`;
        break;
      case 'waitlist':
        cls = 'is-warn'; mark = 'wait'; big = `Waitlist, #${b.pos}`;
        msg = 'They’re on the waitlist, not booked. Let them in only if seats are free.';
        foot = admit('Admit from the waitlist');
        break;
      case 'released':
        cls = 'is-error'; mark = 'x'; big = 'Seat was released';
        msg = 'They reserved, but didn’t scan in within the first ' + API.RELEASE_AFTER_MIN + ' minutes, so the seat was freed.';
        foot = admit('Admit into a free seat');
        break;
      default:
        cls = 'is-error'; mark = 'x'; big = 'No seat in this workshop';
        msg = 'This pass is valid, but it didn’t reserve this workshop.';
        foot = admit('Admit as a walk-in');
    }
    result.innerHTML = `
      <div class="result ${cls}" role="${cls === 'is-ok' ? 'status' : 'alert'}">
        <p class="result__big"><span class="mark">${ui(mark)}</span>${big}</p>
        ${who}
        <p class="result__msg">${msg}</p>
        ${elsewhere}
        ${foot ? `<div class="result__foot">${foot}</div>` : ''}
      </div>`;

    // A good scan clears the field for the next person; anything else waits for the volunteer
    input.value = '';
    const action = result.querySelector('[data-admit]');
    if (r.outcome !== 'in' && action) action.focus(); else input.focus();
  }

  result.addEventListener('click', async e => {
    const admit = e.target.closest('[data-admit]'), undo = e.target.closest('[data-undo]');
    if (!admit && !undo) return;
    const btn = admit || undo;
    btn.disabled = true;
    try {
      if (admit) {
        const r = await API.admit(admit.dataset.admit, wsId);
        last = { outcome: 'in', pass: r.pass, booking: r.booking, stats: r.stats, elsewhere: null };
        render(last);
        result.querySelector('.result__msg').textContent = 'Admitted into a free seat.';
      } else {
        await API.undoCheckIn(undo.dataset.undo, wsId);
        IW.toast('Check-in undone.');
        result.innerHTML = '';
        last = null;
        input.focus();
      }
      await refresh();
    } catch (ex) {
      IW.toast(ex.message, 'err');
      btn.disabled = false;
    }
  });

  /* ---------- Camera scanning ----------
     BarcodeDetector where the browser has it (Chrome on Android), otherwise
     jsQR, loaded only when the camera starts (iPhone Safari, desktop). */
  const camBtn = $('#cam'), scanner = $('#scanner'), video = $('#video');
  const JSQR = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
  let stream = null, timer = null, detector = null, canvas = null, lastSeen = { text: '', at: 0 };

  camBtn.innerHTML = ui('camera') + 'Scan with this device’s camera';
  camBtn.hidden = !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const loadScript = src => new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => fail(new Error('load'));
    document.head.appendChild(s);
  });

  camBtn.addEventListener('click', async () => {
    try {
      if (!detector && 'BarcodeDetector' in window) {
        const formats = await window.BarcodeDetector.getSupportedFormats();
        if (formats.includes('qr_code')) detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      }
      if (!detector && !window.jsQR) await loadScript(JSQR);
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      video.srcObject = stream;
      scanner.hidden = false;
      camBtn.hidden = true;
      await video.play();
      tick();
    } catch (ex) {
      stopCam();
      problem('Camera didn’t start', 'Allow camera access for this page, or type the code under the QR instead.');
    }
  });
  $('#cam-stop').addEventListener('click', () => { stopCam(); input.focus(); });

  function stopCam() {
    clearTimeout(timer);
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null;
    scanner.hidden = true;
    camBtn.hidden = false;
  }

  async function tick() {
    if (!stream) return;
    let text = null;
    try {
      if (detector) {
        const found = await detector.detect(video);
        if (found.length) text = found[0].rawValue;
      } else if (window.jsQR && video.videoWidth) {
        canvas = canvas || document.createElement('canvas');
        const w = (canvas.width = video.videoWidth), h = (canvas.height = video.videoHeight);
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(video, 0, 0, w, h);
        const hit = window.jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
        if (hit) text = hit.data;
      }
    } catch (e) { /* keep trying */ }
    // The same QR stays in view for a while: ignore repeats for 4 seconds
    if (text && API.normCode(text) && !(text === lastSeen.text && Date.now() - lastSeen.at < 4000)) {
      lastSeen = { text, at: Date.now() };
      input.value = IW.formatCode(text);
      if (navigator.vibrate) navigator.vibrate(60);
      scan(text);
    }
    timer = setTimeout(tick, 220);
  }
  window.addEventListener('pagehide', stopCam);

  // Another device or tab checked someone in or changed seats
  API.subscribe(refresh);

  refresh().then(() => input.focus());
})();
