/* 3D print upload: adds print jobs to the same cart as components */
(() => {
  'use strict';
  const { $, esc, ui, art, plural } = IH;
  if (!IH.appBar('print')) return;
  IH.footer();

  const form = $('#printform'), input = $('#model'), drop = $('#drop');
  const fileCard = $('#filecard'), err = $('#model-err'), fileSet = $('#f-file');
  const MAX_BYTES = 50 * 1048576, MODEL = /\.(stl|obj|3mf)$/i;
  let file = null, copies = 1;

  $('#drop-art').outerHTML = art('cube');
  $('#addprint').insertAdjacentHTML('afterbegin', ui('plus'));
  form.querySelector('[data-copies="-1"]').innerHTML = ui('minus');
  form.querySelector('[data-copies="1"]').innerHTML = ui('plus');

  /* ---------- File ---------- */
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, () => drop.classList.add('is-over')));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, () => drop.classList.remove('is-over')));
  input.addEventListener('change', () => pick(input.files[0]));

  function fail(msg) {
    input.value = '';
    file = null;
    err.innerHTML = ui('alert') + `<span>${esc(msg)}</span>`;
    err.hidden = false;
    fileSet.classList.add('is-invalid');
  }

  function pick(f) {
    err.hidden = true;
    fileSet.classList.remove('is-invalid');
    if (!f) return;
    if (!MODEL.test(f.name)) return fail(`${f.name} isn’t a model file. Upload an STL, OBJ or 3MF.`);
    if (f.size > MAX_BYTES) return fail(`${f.name} is ${IH.size(f.size)}. The limit is 50 MB, so export it with a lower mesh resolution.`);
    // Demo mode keeps only the name and size. Firebase mode with uploads on sends the file to Cloud Storage.
    file = { name: f.name, size: f.size, raw: f };
    drop.hidden = true;
    fileCard.hidden = false;
    fileCard.innerHTML = `
      <span class="tile">${art('cube')}</span>
      <div class="filecard__body">
        <p class="filecard__name">${esc(f.name)}</p>
        <p class="filecard__meta">${IH.size(f.size)}, ready to add</p>
      </div>
      <button class="iconbtn" type="button" data-clearfile aria-label="Remove ${esc(f.name)}">${ui('x')}</button>`;
  }

  function clearFile() {
    file = null;
    input.value = '';
    fileCard.hidden = true;
    drop.hidden = false;
  }
  fileCard.addEventListener('click', e => {
    if (e.target.closest('[data-clearfile]')) { clearFile(); input.focus(); }
  });

  /* ---------- Copies ---------- */
  function syncCopies() {
    $('#copies').textContent = copies;
    form.querySelector('[data-copies="-1"]').disabled = copies <= 1;
    form.querySelector('[data-copies="1"]').disabled = copies >= 3;
  }
  form.addEventListener('click', e => {
    const b = e.target.closest('[data-copies]');
    if (!b) return;
    copies = Math.max(1, Math.min(3, copies + Number(b.dataset.copies)));
    syncCopies();
  });
  syncCopies();

  /* ---------- Add to cart ---------- */
  const addBtn = $('#addprint');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (addBtn.disabled) return;
    if (!file) {
      fail('Choose a model file first.');
      input.focus();
      return;
    }
    const fd = new FormData(form);
    const name = file.name;
    const label = addBtn.innerHTML;
    addBtn.disabled = true;
    addBtn.textContent = 'Adding…';
    try {
      await API.addPrint({
        file: name, size: file.size,
        material: fd.get('material'), colour: fd.get('colour'),
        infill: Number(fd.get('infill')), copies,
        notes: String(fd.get('notes') || '').trim()
      }, file.raw);
    } catch (ex) {
      IH.toast(ex.message, 'err');
      return;
    } finally {
      addBtn.disabled = false;
      addBtn.innerHTML = label;
    }
    IH.toast(`Added ${name} to cart`);
    form.reset();
    copies = 1;
    syncCopies();
    clearFile();
    $('#incart-title').focus();
  });

  /* ---------- Print jobs already in the cart ---------- */
  function renderInCart() {
    const c = API.getCart(), n = API.cartCount();
    $('#inCart').innerHTML = `
      <h2 id="incart-title" tabindex="-1">In your cart</h2>
      ${c.prints.length
        ? `<ul class="lines">${c.prints.map(j => IH.printLine(j, `<button class="iconbtn" type="button" data-rm="${j.id}" aria-label="Remove ${esc(j.file)}">${ui('x')}</button>`)).join('')}</ul>`
        : '<p class="muted">No print jobs yet. Models you add wait here until you submit your request.</p>'}
      ${n.parts + n.prints
        ? `<p class="muted">${plural(n.parts, 'part')} and ${plural(n.prints, 'print job')} in total.</p>
           <a class="btn btn--block" href="checkout.html">Review and submit</a>`
        : ''}`;
  }
  $('#inCart').addEventListener('click', e => {
    const b = e.target.closest('[data-rm]');
    if (!b) return;
    API.removePrint(b.dataset.rm);
    $('#incart-title').focus();
  });
  window.addEventListener('ih:change', renderInCart);
  window.addEventListener('storage', e => { if (e.key === API.CART_KEY) renderInCart(); });
  renderInCart();
})();
