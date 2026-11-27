/* ============================================================================
   InnoHack ’27 Bingo: organizer board (board.html)
   Live counts per square, the team list, open/close draws, reset a team,
   and a CSV export for the judging sheet.
   Demo mode opens straight away. Firebase mode needs a moderator or counter
   account; only moderators can open/close draws and reset teams.
   ============================================================================ */
(async () => {
  'use strict';
  const B = window.BINGO, S = window.Bingo, U = window.UI;
  const $ = s => document.querySelector(s);
  const fb = S.mode === 'firebase';
  const isStaff = s => !!s && (s.role === 'moderator' || s.role === 'counter');

  document.querySelectorAll('[data-icon]').forEach(el => { el.outerHTML = U.icon(el.dataset.icon); });
  U.footer({ staff: true });

  const live = msg => { $('#live').textContent = ''; setTimeout(() => { $('#live').textContent = msg; }, 60); };
  const showErr = (sel, msg) => { const el = $(sel); el.innerHTML = `${U.icon('alert')}<span>${U.esc(msg)}</span>`; el.hidden = false; };

  let me = null, draws = [], open = true, filter = null, query = '';
  const canModerate = () => !fb || (me && me.role === 'moderator');
  const squareOf = d => (d.drawnAt == null ? null : B.squareFor(d.drawnAt));

  const card = U.renderCard($('#card'), {
    counts: true,
    onPick: sq => { filter = filter === sq.index ? null : sq.index; render(); }
  });

  /* ---------- Render ---------- */
  function render() {
    const counts = B.SQUARES.map(() => 0);
    draws.forEach(d => { const sq = squareOf(d); if (sq) counts[sq.index]++; });
    card.cells.forEach((c, i) => {
      const sq = B.SQUARES[i], n = counts[i];
      c.querySelector('.sq__count').textContent = n;
      c.classList.toggle('sq--zero', !n);
      c.classList.toggle('is-filter', filter === i);
      c.setAttribute('aria-pressed', String(filter === i));
      c.setAttribute('aria-label', `${sq.code}, ${sq.title}: ${n} team${n === 1 ? '' : 's'}`);
    });
    $('#n-drawn').textContent = draws.length;

    $('#filterbar').hidden = filter == null;
    if (filter != null) {
      const sq = B.SQUARES[filter];
      $('#filter-txt').textContent = `Showing ${sq.code}, ${sq.title} (${counts[filter]})`;
    }

    const list = draws
      .filter(d => filter == null || (squareOf(d) && squareOf(d).index === filter))
      .filter(d => !query || d.team.toLowerCase().includes(query))
      .sort((a, b) => (b.drawnAt || 0) - (a.drawnAt || 0));

    $('#rows').innerHTML = list.map(d => {
      const sq = squareOf(d);
      return `<tr>
        <td class="team">${U.esc(d.team)}</td>
        <td>${sq ? `<span class="code-pill">${U.ball(sq)}<span>${U.esc(sq.title)}</span></span>` : '…'}</td>
        <td class="when">${U.when(d.drawnAt)}</td>
        <td>${canModerate() ? `<button class="btn btn--sm" type="button" data-reset="${U.esc(d.key)}" data-team="${U.esc(d.team)}">Reset</button>` : ''}</td>
      </tr>`;
    }).join('');

    const empty = $('#empty');
    empty.hidden = list.length > 0;
    empty.textContent = !draws.length ? 'No team has drawn yet.' : query ? `No team matches “${query}”.` : 'No team has this square yet.';
  }

  function renderOpen() {
    const chip = $('#open-chip');
    chip.classList.toggle('tone-green', open);
    chip.classList.toggle('tone-red', !open);
    $('#open-txt').textContent = open ? 'Draws open' : 'Draws closed';
    $('#toggle-open').textContent = open ? 'Close draws' : 'Open draws';
    $('#toggle-open').hidden = !canModerate();
  }

  /* ---------- CSV for the judging sheet ---------- */
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const stamp = ms => {
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
  };
  function exportCsv() {
    const max = Math.max(...B.RUBRIC.levels.map(l => l.marks));
    const head = ['team', 'square', 'constraint', 'rule', 'show_it', 'drawn_at', 'drawn_at_ms', `bingo_marks_out_of_${max}`];
    const body = draws
      .filter(d => d.drawnAt != null)
      .sort((a, b) => a.team.localeCompare(b.team))
      .map(d => { const sq = squareOf(d); return [d.team, sq.code, sq.title, sq.rule, sq.proof, stamp(d.drawnAt), d.drawnAt, '']; });
    const cell = v => `"${String(v).replace(/"/g, '""')}"`;
    const csv = '﻿' + [head, ...body].map(r => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const t = new Date();
    a.download = `innohack27-bingo-${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    live(`Exported ${body.length} teams.`);
  }

  /* ---------- Events ---------- */
  $('#q').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); render(); });
  $('#clear-filter').addEventListener('click', () => { filter = null; render(); });
  $('#export').addEventListener('click', exportCsv);

  $('#toggle-open').addEventListener('click', async () => {
    const next = !open;
    const yes = await U.confirmBox(next
      ? { title: 'Open draws?', body: 'Teams can draw their square as soon as you open the board.', ok: 'Open draws' }
      : { title: 'Close draws?', body: 'Teams that haven’t drawn yet won’t be able to until you open them again. Existing draws stay locked.', ok: 'Close draws', danger: true });
    if (!yes) return;
    try { await S.setOpen(next); live(next ? 'Draws are open.' : 'Draws are closed.'); }
    catch (e) { showErr('#board-err', e.message); }
  });

  $('#rows').addEventListener('click', async e => {
    const b = e.target.closest('[data-reset]');
    if (!b) return;
    const team = b.dataset.team;
    const yes = await U.confirmBox({
      title: `Reset ${team}?`,
      body: `This deletes <b>${U.esc(team)}</b>’s draw, so the team can draw again and may land on a different square. Only do this for a genuine mistake, such as a wrong team name.`,
      ok: 'Reset draw', danger: true
    });
    if (!yes) return;
    try { await S.reset(b.dataset.reset); live(`${team} was reset.`); }
    catch (err) { showErr('#board-err', err.message); }
  });

  /* ---------- Sign-in (Firebase mode) ---------- */
  function start(s) {
    me = s;
    $('#signin').hidden = true;
    $('#app').hidden = false;
    if (fb) {
      $('#who').hidden = false;
      $('[data-who]').textContent = `${s.team || s.username} · ${s.role}`;
      $('#signout').hidden = false;
    }
    S.watchAll(list => { draws = list; render(); }, err => showErr('#board-err', err.message));
    S.watchOpen(v => { open = v; renderOpen(); });
    renderOpen();
  }

  $('#signin-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.currentTarget;
    $('#signin-err').hidden = true;
    try {
      const s = await S.signIn({ username: f.username.value, password: f.password.value });
      if (!isStaff(s)) { await S.signOut(); throw new Error('That’s a team account. Sign in with a moderator or counter account.'); }
      start(s);
    } catch (err) {
      showErr('#signin-err', err.message);
    }
  });
  $('#signout').addEventListener('click', async () => { await S.signOut(); location.reload(); });

  if (!fb) return start({ role: 'moderator', team: 'Demo' });
  const s = await S.ready();
  if (isStaff(s)) start(s);
  else {
    $('#signin').hidden = false;
    if (s) showErr('#signin-err', `You’re signed in as the team ${s.team}. Sign in with an organizer account to see the board.`);
  }
})();
