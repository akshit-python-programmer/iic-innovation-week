/* Sign in: email, then a 6-digit code */
(() => {
  'use strict';
  const { $, ui, art, esc } = IW;

  // A tray of track illustrations under the title
  $('#tray').innerHTML = [['chat', 'ai'], ['uno', 'hw'], ['laptop', 'dev'], ['pen', 'design'], ['bulb', 'ipr'], ['cube', 'hw']]
    .map(([a, t]) => `<span class="tile" data-track="${t}">${art(a)}</span>`).join('');
  document.querySelectorAll('[data-max]').forEach(el => { el.textContent = API.MAX_PER_PASS; });

  const demo = $('#demo');
  if (API.mode === 'demo') {
    demo.innerHTML = ui('alert') + '<span>Prototype: no email is sent. Any address works, and any 6 digits sign you in. Try <b>aarav.mehta2024@vitstudent.ac.in</b> to see a pass that already has bookings.</span>';
  } else {
    demo.hidden = true;
  }

  const emailForm = $('#email-form'), codeForm = $('#code-form');
  const email = $('#email'), otp = $('#otp');
  const emailErr = $('#email-err'), codeErr = $('#code-err');
  const signedIn = $('#signedin');
  let sentTo = '';

  const session = API.session();
  if (session) {
    signedIn.hidden = false;
    signedIn.querySelector('[data-name]').textContent = session.name;
    emailForm.hidden = true;
  }
  $('#switch').addEventListener('click', async () => {
    await API.logout();
    signedIn.hidden = true;
    emailForm.hidden = false;
    email.focus();
  });

  /* ---------- VIT or another college: changes the label, hint and check ---------- */
  const COPY = {
    vit: { label: 'VIT email', hint: 'The one that ends in @vitstudent.ac.in.', ph: 'firstname.lastname2025@vitstudent.ac.in' },
    ext: { label: 'Email you bought the pass with', hint: 'Your college or personal email, whichever you registered with.', ph: 'name@college.edu' }
  };
  const kind = () => emailForm.querySelector('input[name="kind"]:checked').value;
  const applyKind = () => {
    const c = COPY[kind()];
    $('#email-label').textContent = c.label;
    $('#email-hint').textContent = c.hint;
    email.placeholder = c.ph;
  };
  emailForm.addEventListener('change', e => { if (e.target.name === 'kind') { applyKind(); emailErr.hidden = true; } });
  applyKind();

  const showError = (el, msg, field) => {
    el.innerHTML = ui('alert') + `<span>${esc(msg)}</span>`;
    el.hidden = false;
    if (field) { field.closest('.field').classList.add('is-invalid'); field.focus(); }
  };
  const clearError = (el, field) => { el.hidden = true; if (field) field.closest('.field').classList.remove('is-invalid'); };

  const busy = (btn, on, label) => { btn.disabled = on; btn.textContent = label; };

  /* ---------- Step 1: email a code ---------- */
  async function sendCode(btn) {
    const k = kind(), v = email.value.trim();
    clearError(emailErr, email);
    if (!v) return showError(emailErr, k === 'vit' ? 'Enter your VIT email.' : 'Enter the email you bought your pass with.', email);
    if (k === 'vit' && /@/.test(v) && !API.isVitEmail(v)) {
      return showError(emailErr, 'That isn’t a VIT address. Use the one that ends in @vitstudent.ac.in, or choose “Another college”.', email);
    }
    // Someone picked "Another college" but typed a VIT address: that's fine, the pass decides.
    busy(btn, true, 'Sending…');
    try {
      const r = await API.requestCode(v, k);
      sentTo = r.sentTo;
      codeForm.querySelector('[data-sent]').textContent = sentTo;
      emailForm.hidden = true;
      codeForm.hidden = false;
      clearError(codeErr, otp);
      otp.value = '';
      otp.focus();
    } catch (ex) {
      showError(emailErr, ex.message, email);
    } finally {
      busy(btn, false, 'Email me a code');
    }
  }
  emailForm.addEventListener('submit', e => { e.preventDefault(); sendCode(emailForm.querySelector('[type="submit"]')); });

  /* ---------- Step 2: check the code ---------- */
  otp.addEventListener('input', () => { otp.value = otp.value.replace(/\D/g, '').slice(0, 6); });

  // Only follow ?next= to one of our own pages
  const next = () => {
    const n = IW.qs('next') || '';
    return /^[a-z]+\.html(\?[\w=&%-]*)?$/.test(n) && n !== 'index.html' ? n : 'workshops.html';
  };

  codeForm.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = codeForm.querySelector('[type="submit"]');
    clearError(codeErr, otp);
    if (otp.value.length !== 6) return showError(codeErr, 'Enter all 6 digits of the code.', otp);
    busy(btn, true, 'Signing in…');
    try {
      await API.verifyCode(sentTo, otp.value);
      location.href = next();
    } catch (ex) {
      showError(codeErr, ex.message, otp);
      busy(btn, false, 'Sign in');
    }
  });

  $('#change').addEventListener('click', () => {
    codeForm.hidden = true;
    emailForm.hidden = false;
    email.focus();
    email.select();
  });
  $('#resend').addEventListener('click', async e => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await API.requestCode(sentTo, 'ext');
      IW.toast('Sent a new code to ' + sentTo);
      otp.focus();
    } catch (ex) {
      showError(codeErr, ex.message);
    } finally {
      // BACKEND: the server should also refuse resends more often than every 30 s.
      setTimeout(() => { btn.disabled = false; }, 3000);
    }
  });
})();
