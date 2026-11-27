/* Review and submit: parts, circuit diagram or Tinkercad link, and the reason */
(() => {
  'use strict';
  const { $, esc, ui, art, part, plural } = IH;
  if (!IH.appBar('checkout')) return;
  IH.footer();

  const body = $('#body');
  const DIAGRAM = /\.(png|jpe?g|pdf|svg|fzz)$/i, MAX_BYTES = 10 * 1048576, MIN_REASON = 40;
  let stock = Object.fromEntries(API.catalog.map(p => [p.id, p.stock]));
  let diagram = null;   // { name, size } kept with the request
  let diagramFile = null; // the File, uploaded only in Firebase mode with uploads on
  let mounted = false, sending = false;

  const cartEmpty = () => { const c = API.getCart(); return !Object.keys(c.items).length && !c.prints.length; };

  /* ---------- Page states ---------- */
  function renderEmpty() {
    body.innerHTML = `
      <div class="empty">
        ${art('breadboard')}
        <h2>Your cart is empty</h2>
        <p>Add components or a 3D print first. Everything you add waits in your cart until you submit it here.</p>
        <div class="btnrow">
          <a class="btn btn--primary" href="catalog.html">Browse components</a>
          <a class="btn" href="print.html">Upload a 3D print</a>
        </div>
      </div>`;
  }

  function render() {
    if (sending) return; // the dialog owns the screen until it closes
    if (cartEmpty()) { mounted = false; renderEmpty(); return; }
    if (!mounted) {
      body.innerHTML = '';
      body.appendChild($('#tpl-form').content.cloneNode(true));
      mounted = true;
      wire();
    }
    renderLines();
    renderTally();
  }

  /* ---------- Step 1: lines ---------- */
  function renderLines() {
    const c = API.getCart();
    const partCtl = id => {
      const p = part(id), q = c.items[id], max = Math.min(p.limit, stock[id] ?? p.stock);
      return `
        <div class="line__ctl">
          <div class="qty qty--sm" role="group" aria-label="${esc(p.name)} quantity">
            <button type="button" data-cstep="-1" data-id="${id}" aria-label="Remove one ${esc(p.name)}"${q <= 1 ? ' disabled' : ''}>${ui('minus')}</button>
            <output>${q}</output>
            <button type="button" data-cstep="1" data-id="${id}" aria-label="Add one more ${esc(p.name)}"${q >= max ? ' disabled' : ''}>${ui('plus')}</button>
          </div>
          <button class="iconbtn" type="button" data-rmpart="${id}" aria-label="Remove ${esc(p.name)} from the request">${ui('x')}</button>
        </div>`;
    };
    const printCtl = j => `
      <div class="line__ctl">
        <span class="line__qty">× ${j.copies}</span>
        <button class="iconbtn" type="button" data-rmprint="${j.id}" aria-label="Remove ${esc(j.file)} from the request">${ui('x')}</button>
      </div>`;
    $('#lines').innerHTML = `
      <ul class="lines">
        ${Object.keys(c.items).map(id => IH.partLine({ id, qty: c.items[id] }, partCtl(id))).join('')}
        ${c.prints.map(j => IH.printLine(j, printCtl(j))).join('')}
      </ul>`;
  }

  function renderTally() {
    const c = API.getCart(), n = API.cartCount();
    const onLoan = Object.keys(c.items).filter(id => part(id).returnable).reduce((s, id) => s + c.items[id], 0);
    $('#tally').innerHTML = `
      <div><dt>Parts</dt><dd>${n.parts}</dd></div>
      <div><dt>3D print jobs</dt><dd>${n.prints}</dd></div>
      <div><dt>To return after the event</dt><dd>${onLoan}</dd></div>`;
    $('#loan').hidden = !onLoan;
  }

  /* ---------- Errors ---------- */
  function setErr(errId, wrap, msg) {
    const e = $('#' + errId);
    if (msg) {
      e.innerHTML = ui('alert') + `<span>${esc(msg)}</span>`;
      e.hidden = false;
      if (wrap) wrap.classList.add('is-invalid');
    } else {
      e.hidden = true;
      if (wrap) wrap.classList.remove('is-invalid');
    }
  }

  function validate() {
    const bad = [];
    const tk = $('#tinkercad').value.trim();
    if (tk && !/^https:\/\/(www\.)?tinkercad\.com\//i.test(tk)) {
      setErr('diagram-err', $('#f-diagram'), 'That isn’t a Tinkercad link. Copy the share link from your design; it starts with https://www.tinkercad.com/.');
      bad.push($('#tinkercad'));
    } else if (!diagram && !tk) {
      setErr('diagram-err', $('#f-diagram'), 'Attach a circuit diagram or paste a Tinkercad link.');
      bad.push($('#diagram'));
    } else setErr('diagram-err', $('#f-diagram'));

    if (!$('#project').value.trim()) {
      setErr('project-err', $('#f-project'), 'Give your project a name.');
      bad.push($('#project'));
    } else setErr('project-err', $('#f-project'));

    const len = $('#reason').value.trim().length;
    if (len < MIN_REASON) {
      setErr('reason-err', $('#f-reason'), len ? `Add a little more detail. ${MIN_REASON - len} more characters needed.` : 'Say what the parts are for.');
      bad.push($('#reason'));
    } else setErr('reason-err', $('#f-reason'));

    if (!$('#loan').hidden && !$('#loan-ok').checked) {
      setErr('loan-err', null, 'Tick this to confirm you’ll bring the borrowed items back.');
      bad.push($('#loan-ok'));
    } else setErr('loan-err', null);

    return bad;
  }

  /* ---------- Wire the form once ---------- */
  function wire() {
    $('#s1').tabIndex = -1;
    $('#drop-art').outerHTML = art('sheet');
    $('#submit').insertAdjacentHTML('afterbegin', ui('check'));

    // Line controls
    $('#lines').addEventListener('click', e => {
      const step = e.target.closest('[data-cstep]'), rmPart = e.target.closest('[data-rmpart]'), rmPrint = e.target.closest('[data-rmprint]');
      if (step) {
        const id = step.dataset.id, d = Number(step.dataset.cstep);
        API.setQty(id, (API.getCart().items[id] || 0) + d);
        const again = $(`#lines [data-cstep="${d}"][data-id="${id}"]`);
        (again && !again.disabled ? again : $(`#lines [data-cstep="${-d}"][data-id="${id}"]`) || $('#s1')).focus();
      } else if (rmPart) {
        const name = part(rmPart.dataset.rmpart).name;
        API.setQty(rmPart.dataset.rmpart, 0);
        IH.toast(`Removed ${name}`);
        if (mounted) $('#s1').focus();
      } else if (rmPrint) {
        API.removePrint(rmPrint.dataset.rmprint);
        IH.toast('Removed the print job');
        if (mounted) $('#s1').focus();
      }
    });

    // Diagram file
    // BACKEND: send the file with POST /api/orders (or upload it first to
    //   POST /api/uploads). The LLM check reads text extracted from it.
    const drop = $('#drop'), input = $('#diagram'), card = $('#filecard');
    ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, () => drop.classList.add('is-over')));
    ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, () => drop.classList.remove('is-over')));
    input.addEventListener('change', () => {
      const f = input.files[0];
      if (!f) return;
      if (!DIAGRAM.test(f.name) || f.size > MAX_BYTES) {
        input.value = '';
        setErr('diagram-err', $('#f-diagram'), !DIAGRAM.test(f.name)
          ? `${f.name} can’t be attached. Use PNG, JPG, PDF, SVG or a Fritzing .fzz file.`
          : `${f.name} is ${IH.size(f.size)}. The limit is 10 MB.`);
        return;
      }
      diagram = { name: f.name, size: f.size };
      diagramFile = f;
      setErr('diagram-err', $('#f-diagram'));
      drop.hidden = true;
      card.hidden = false;
      card.innerHTML = `
        <span class="tile">${art('sheet')}</span>
        <div class="filecard__body"><p class="filecard__name">${esc(f.name)}</p><p class="filecard__meta">${IH.size(f.size)}, attached</p></div>
        <button class="iconbtn" type="button" data-clearfile aria-label="Remove ${esc(f.name)}">${ui('x')}</button>`;
    });
    card.addEventListener('click', e => {
      if (!e.target.closest('[data-clearfile]')) return;
      diagram = null;
      diagramFile = null;
      input.value = '';
      card.hidden = true;
      drop.hidden = false;
      input.focus();
    });
    $('#tinkercad').addEventListener('input', () => { if (!$('#diagram-err').hidden) validateQuietly('diagram'); });

    // Reason counter
    const reason = $('#reason'), count = $('#reason-count');
    reason.addEventListener('input', () => {
      const len = reason.value.trim().length;
      count.textContent = `${reason.value.length} / 600`;
      count.style.color = len && len < MIN_REASON ? 'var(--red-ink)' : '';
      if (!$('#reason-err').hidden && len >= MIN_REASON) setErr('reason-err', $('#f-reason'));
    });
    $('#project').addEventListener('input', e => { if (e.target.value.trim()) setErr('project-err', $('#f-project')); });
    $('#loan-ok').addEventListener('change', e => { if (e.target.checked) setErr('loan-err', null); });

    $('#orderform').addEventListener('submit', submit);
  }

  // Re-check only the diagram block while the person fixes it
  function validateQuietly() {
    const tk = $('#tinkercad').value.trim();
    if (diagram || (tk && /^https:\/\/(www\.)?tinkercad\.com\//i.test(tk))) setErr('diagram-err', $('#f-diagram'));
  }

  /* ---------- Submit ---------- */
  const STEPS = ['upload', 'create', 'ai', 'queue'];
  function markStep(name) {
    const at = name === 'done' ? STEPS.length : STEPS.indexOf(name);
    STEPS.forEach((s, i) => {
      const li = $(`#prog [data-step="${s}"]`), dot = li.querySelector('.dot');
      li.classList.toggle('is-done', i < at);
      li.classList.toggle('is-active', i === at);
      dot.innerHTML = i < at ? ui('check') : '';
    });
  }

  async function submit(e) {
    e.preventDefault();
    if (sending) return;
    const bad = validate();
    if (bad.length) { bad[0].focus(); return; }

    const dlg = $('#sending'), sent = $('#sent');
    const payload = {
      project: $('#project').value.trim(),
      reason: $('#reason').value.trim(),
      tinkercad: $('#tinkercad').value.trim(),
      diagram,
      diagramFile // the File itself; only uploaded in Firebase mode with uploads on
    };
    sending = true;
    sent.hidden = true;
    markStep('upload');
    const blockEsc = ev => ev.preventDefault();
    dlg.addEventListener('cancel', blockEsc);
    dlg.showModal();

    try {
      // BACKEND: see API.submitOrder. The LLM check and the move into the
      //   moderator queue happen on the server; the dialog only reports them.
      const order = await API.submitOrder(payload, markStep);
      markStep('done');
      const ai = order.ai;
      sent.innerHTML = `
        <p class="big">Request ${IH.no(order.no)} is with the moderators</p>
        ${ai.verdict === 'pass'
          ? `<p><span class="chip tone-green">${ui('check')}AI check passed</span></p><p>Nothing looked out of place. A moderator reviews it next.</p>`
          : `<p><span class="chip tone-amber">${ui('flag')}AI check flagged it</span></p>
             <p>A moderator will look closely at:</p>
             <ul class="flags">${ai.flags.map(f => `<li>${ui('alert')}<span>${esc(f)}</span></li>`).join('')}</ul>`}
        <a class="btn btn--primary btn--lg" href="status.html?id=${order.no}" id="go-status">View order status</a>`;
      sent.hidden = false;
      dlg.removeEventListener('cancel', blockEsc);
      dlg.addEventListener('close', () => { location.href = `status.html?id=${order.no}`; });
      $('#go-status').focus();
    } catch (ex) {
      dlg.removeEventListener('cancel', blockEsc);
      dlg.close();
      sending = false;
      IH.toast(ex.message, 'err');
      render();
    }
  }

  window.addEventListener('ih:change', render);
  window.addEventListener('storage', ev => { if (ev.key === API.CART_KEY) render(); });
  render();
  API.getStock().then(s => { stock = s; if (mounted) renderLines(); }).catch(() => { /* keep catalog stock */ });
})();
