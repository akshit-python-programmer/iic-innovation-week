/* ============================================================================
   InnoHack ’27 Bingo: team page (index.html)
   1 Team: type the team name (demo) or sign in with the team account (Firebase)
   2 Draw: one press; a light chases across the card while the draw is
     recorded, then slows down and lands on the square the clock picked
   3 Locked: the ticket. Coming back later shows the same ticket.
   ============================================================================ */
(async () => {
  'use strict';
  const B = window.BINGO, S = window.Bingo, U = window.UI;
  const $ = s => document.querySelector(s);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = () => matchMedia('(max-width: 900px)').matches;
  const fb = S.mode === 'firebase';

  document.querySelectorAll('[data-icon]').forEach(el => { el.outerHTML = U.icon(el.dataset.icon); });

  /* ---------- Static bits: rubric, mode ---------- */
  const max = Math.max(...B.RUBRIC.levels.map(l => l.marks)) || 1;
  $('#weight').textContent = `${B.RUBRIC.weight}%`;
  $('#levels').innerHTML = B.RUBRIC.levels.map(l => {
    const pct = Math.round((l.marks / max) * B.RUBRIC.weight * 10) / 10;
    return `<li><span>${U.esc(l.label)}</span><b>${pct}%<small> of final</small></b></li>`;
  }).join('');

  document.querySelectorAll('[data-mode]').forEach(el => { el.hidden = el.dataset.mode !== S.mode; });
  document.querySelectorAll('[data-mode] input').forEach(i => { i.required = !i.closest('[data-mode]').hidden; });
  $('#demo-note').hidden = fb;
  $('#team-go').textContent = fb ? 'Sign in' : 'Continue';

  const card = U.renderCard($('#card'));
  U.footer();

  /* ---------- Helpers ---------- */
  const live = msg => { $('#live').textContent = ''; setTimeout(() => { $('#live').textContent = msg; }, 60); };
  const showErr = (sel, msg) => { const el = $(sel); el.innerHTML = `${U.icon('alert')}<span>${U.esc(msg)}</span>`; el.hidden = false; };
  const hideErr = sel => { $(sel).hidden = true; };
  const show = step => ['team', 'draw', 'result'].forEach(n => { $(`#step-${n}`).hidden = n !== step; });

  let session = null, open = true, busy = false;

  function renderDrawButton() {
    const staff = session && session.role && session.role !== 'team';
    $('#draw-btn').disabled = !open || busy || !!staff;
    $('#closed').hidden = open || busy;
  }
  // Listen only once signed in: in Firebase mode, meta/bingo can't be read before that.
  let stopOpen = null;
  const listenOpen = () => {
    if (stopOpen) stopOpen();
    stopOpen = S.watchOpen(v => { open = v; renderDrawButton(); });
  };

  function setTeam(s) {
    session = s;
    document.querySelectorAll('[data-team]').forEach(el => { el.textContent = s ? s.team : ''; });
    $('#teamtag').hidden = !s;
    $('#signout').hidden = !s;
    $('#signout').textContent = fb ? 'Sign out' : 'Switch team';
  }

  function clearMine() {
    card.el.classList.remove('has-mine');
    card.cells.forEach(c => c.classList.remove('is-mine', 'is-hot'));
  }
  function markMine(sq) {
    clearMine();
    card.el.classList.add('has-mine');
    card.cells[sq.index].classList.add('is-mine');
    card.cells[sq.index].setAttribute('aria-label', `${sq.code}, ${sq.title}. Your team’s square.`);
  }

  function renderTicket(draw, fresh) {
    const sq = B.squareFor(draw.drawnAt);
    const col = U.column(sq);
    $('#ticket').innerHTML = `
      <article class="ticket${fresh ? ' is-new' : ''}" data-col="${sq.letter}" aria-labelledby="tk-title">
        <div class="ticket__main">
          <div class="ticket__top">
            ${U.ball(sq, fresh ? 'is-dropping' : '')}
            <div><p class="eyebrow">${col.letter} · ${U.esc(col.name)}</p><h3 class="ticket__title" id="tk-title">${U.esc(sq.title)}</h3></div>
          </div>
          <p class="ticket__rule">${U.esc(sq.rule)}</p>
          <p class="ticket__proof"><b>Show it</b>${U.esc(sq.proof)}</p>
        </div>
        <div class="ticket__stub">
          <span class="lock">${U.icon('lock')}Locked</span>
          <dl>
            <dt>Team</dt><dd>${U.esc(draw.team)}</dd>
            <dt>Square</dt><dd>${sq.code}</dd>
            <dt>Drawn</dt><dd>${U.when(draw.drawnAt)}</dd>
            <dt>Worth</dt><dd>Up to ${B.RUBRIC.weight}% of your final marks</dd>
          </dl>
        </div>
      </article>`;
  }

  function showLocked(draw, { fresh = false, existed = false } = {}) {
    const sq = B.squareFor(draw.drawnAt);
    markMine(sq);
    renderTicket(draw, fresh);
    show('result');
    $('#result-title').textContent = existed ? 'Already drawn' : 'Your constraint';
    $('#result-hint').textContent = existed
      ? 'Your team drew this earlier, so it stays. Only an organizer can reset a draw.'
      : 'Locked to your team. Only an organizer can reset it. Tap any square on the card to compare.';
    live(`${existed ? 'Your team already drew' : 'Your square is'} ${sq.code}, ${sq.title}. Locked to ${draw.team}.`);
  }

  async function enter(s) {
    setTeam(s);
    listenOpen();
    hideErr('#draw-err');
    try {
      const d = await S.myDraw();
      if (d) return showLocked(d);
    } catch (e) {
      showErr('#draw-err', e.message);
    }
    clearMine();
    show('draw');
    renderDrawButton();
    if (s.role && s.role !== 'team') showErr('#draw-err', 'This is an organizer account, so it can’t draw. Use the Bingo board link at the bottom of the page.');
  }

  /* ---------- The spin ----------
     Runs until the draw is recorded (and at least 1.8 s), then slows down
     over seven steps and lands on the square the clock picked. */
  async function spin(resultPromise) {
    let result, error, settled = false;
    resultPromise.then(r => { result = r; settled = true; }, e => { error = e; settled = true; });

    clearMine();
    card.el.classList.add('is-spinning');
    let cur = -1, delay = 70;
    const light = i => {
      if (cur >= 0) card.cells[cur].classList.remove('is-hot');
      cur = i;
      if (i >= 0) card.cells[i].classList.add('is-hot');
    };
    const pick = avoid => { let i; do { i = Math.floor(Math.random() * B.SQUARES.length); } while (i === cur || i === avoid); return i; };

    try {
      const t0 = performance.now();
      if (reduce) { await resultPromise.catch(() => {}); }
      else { while (!settled || performance.now() - t0 < 1800) { light(pick()); await sleep(delay); } }
      if (error) throw error;

      const target = B.squareFor(result.drawnAt).index;
      if (!reduce && !result.existed) {
        for (let k = 0; k < 7; k++) { delay *= 1.32; light(pick(target)); await sleep(delay); }
        light(target);
        await sleep(450);
      }
      return result;
    } finally {
      light(-1);
      card.el.classList.remove('is-spinning');
    }
  }

  /* ---------- Events ---------- */
  $('#team-form').addEventListener('submit', async e => {
    e.preventDefault();
    hideErr('#team-err');
    const f = e.currentTarget, go = $('#team-go');
    f.classList.remove('is-invalid');
    go.disabled = true;
    try {
      const s = await S.signIn(fb ? { username: f.username.value, password: f.password.value } : { team: f.team.value });
      await enter(s);
      if (!$('#step-draw').hidden && !$('#draw-btn').disabled) $('#draw-btn').focus();
      else if (!$('#step-result').hidden) $('#result-title').focus();
    } catch (err) {
      f.classList.add('is-invalid');
      showErr('#team-err', err.message);
      f.querySelector(fb ? '#username' : '#team').focus();
    } finally {
      go.disabled = false;
    }
  });

  $('#draw-btn').addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    hideErr('#draw-err');
    const btn = $('#draw-btn');
    btn.textContent = 'Drawing…';
    renderDrawButton();
    live('Drawing your square…');
    if (narrow()) $('#card').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    try {
      const d = await spin(S.draw());
      showLocked(d, { fresh: !d.existed, existed: !!d.existed });
      $('#result-title').focus({ preventScroll: true });
      if (narrow()) { await sleep(250); $('#draw').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }
    } catch (err) {
      showErr('#draw-err', err.message);
      if (narrow()) $('#draw').scrollIntoView({ behavior: 'auto', block: 'start' });
    } finally {
      busy = false;
      btn.textContent = 'Draw our square';
      renderDrawButton();
    }
  });

  $('#signout').addEventListener('click', async () => {
    if (stopOpen) { stopOpen(); stopOpen = null; }
    await S.signOut();
    setTeam(null);
    clearMine();
    $('#ticket').innerHTML = '';
    $('#team-form').reset();
    hideErr('#team-err');
    show('team');
    $(fb ? '#username' : '#team').focus();
  });

  /* ---------- Start ---------- */
  const s = await S.ready();
  if (s) await enter(s); else show('team');
})();
