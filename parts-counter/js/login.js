/* Login page */
(() => {
  'use strict';
  const { $, ui, art, esc } = IH;

  // A tray of parts under the title
  $('#tray').innerHTML = [['led', 'leds'], ['ic8', 'ics'], ['esp32', 'boards'], ['servo', 'power'], ['resistor', 'passives'], ['cube', 'print']]
    .map(([a, c]) => `<span class="tile${c === 'print' ? ' tile--print' : ''}" data-cat="${c}">${art(a)}</span>`).join('');

  if (API.mode === 'demo') {
    $('#demo').innerHTML = ui('alert') + '<span>Prototype: any username and password signs you in. The team name comes from the username.</span>';
  } else {
    $('#demo').hidden = true;
  }

  const form = $('#login'), err = $('#login-err'), submit = form.querySelector('[type="submit"]');
  const signedIn = $('#signedin');

  const session = API.session();
  if (session) {
    signedIn.hidden = false;
    signedIn.querySelector('[data-team]').textContent = session.team;
    const go = signedIn.querySelector('a');
    go.href = IH.home(session);
    go.textContent = session.role === 'moderator' ? 'Continue to the moderator panel' : session.role === 'counter' ? 'Continue to the counter' : 'Continue to components';
    form.hidden = true;
  }
  $('#switch').addEventListener('click', async () => {
    await API.logout();
    signedIn.hidden = true;
    form.hidden = false;
    $('#username').focus();
  });

  // Show or hide the password
  const pwBtn = $('#pwtoggle'), pw = $('#password');
  pwBtn.innerHTML = ui('eye');
  pwBtn.addEventListener('click', () => {
    const show = pw.type === 'password';
    pw.type = show ? 'text' : 'password';
    pwBtn.setAttribute('aria-pressed', String(show));
    pwBtn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });

  // Only follow ?next= to one of our own pages; otherwise each role goes to its home page
  const next = s => {
    const n = IH.qs('next') || '';
    return /^[a-z]+\.html(\?[\w=&%-]*)?$/.test(n) ? n : IH.home(s);
  };

  const showError = (msg, field) => {
    err.innerHTML = ui('alert') + `<span>${esc(msg)}</span>`;
    err.hidden = false;
    if (field) field.focus();
  };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    err.hidden = true;
    const u = form.username, p = form.password;
    if (!u.value.trim()) return showError('Enter your team username.', u);
    if (!p.value) return showError('Enter your password.', p);

    submit.disabled = true;
    submit.textContent = 'Signing in…';
    try {
      const s = await API.login(u.value, p.value);
      location.href = next(s);
    } catch (ex) {
      showError(ex.message, p);
      submit.disabled = false;
      submit.textContent = 'Sign in';
    }
  });
})();
