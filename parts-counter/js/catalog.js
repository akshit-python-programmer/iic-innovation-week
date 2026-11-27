/* Component catalog with a sticky cart */
(() => {
  'use strict';
  const { $, $$, esc, ui, art, part, plural } = IH;
  if (!IH.appBar('catalog')) return;
  IH.footer();

  const drawersEl = $('#drawers'), filtersEl = $('#filters'), countEl = $('#count');
  const cartEl = $('#cart'), barEl = $('#cartbar');
  const state = { q: '', cat: 'all' };
  let stock = Object.fromEntries(API.catalog.map(p => [p.id, p.stock]));

  const leftOf = p => stock[p.id] ?? p.stock;
  const maxOf = p => Math.min(p.limit, leftOf(p));
  const qtyOf = id => API.getCart().items[id] || 0;
  const focusFirst = (root, sels) => {
    for (const s of sels) { const el = root && root.querySelector(s); if (el && !el.disabled) { el.focus(); return true; } }
    return false;
  };

  /* ---------- Filters and search ---------- */
  const perCat = {};
  API.catalog.forEach(p => { perCat[p.cat] = (perCat[p.cat] || 0) + 1; });
  filtersEl.innerHTML = [{ id: 'all', name: 'All drawers' }, ...API.categories].map(c => `
    <button type="button" class="filter" data-filter="${c.id}"${c.id !== 'all' ? ` data-cat="${c.id}"` : ''} aria-pressed="${c.id === state.cat}">
      ${esc(c.name)}<span class="n">${c.id === 'all' ? API.catalog.length : perCat[c.id]}</span>
    </button>`).join('');

  filtersEl.addEventListener('click', e => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    state.cat = b.dataset.filter;
    $$('[data-filter]', filtersEl).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderGrid();
  });

  let typing;
  $('#q').addEventListener('input', e => {
    clearTimeout(typing);
    typing = setTimeout(() => { state.q = e.target.value.trim(); renderGrid(); }, 120);
  });

  const matches = p =>
    (state.cat === 'all' || p.cat === state.cat) &&
    (!state.q || `${p.name} ${p.spec} ${p.bin}`.toLowerCase().includes(state.q.toLowerCase()));

  /* ---------- Cards ---------- */
  function actHtml(p, inCart) {
    const left = leftOf(p);
    if (!left) return '<button class="btn" type="button" disabled>Out of stock</button>';
    if (!inCart) return `<button class="btn btn--primary" type="button" data-add="${p.id}" aria-describedby="n-${p.id}">${ui('plus')}Add to cart</button>`;
    const max = maxOf(p), atMax = inCart >= max;
    return `
      <div class="incart">
        <div class="qty" role="group" aria-label="${esc(p.name)} in cart">
          <button type="button" data-step="-1" data-id="${p.id}" aria-label="Remove one">${ui('minus')}</button>
          <output aria-live="polite">${inCart}</output>
          <button type="button" data-step="1" data-id="${p.id}" aria-label="Add one more"${atMax ? ' disabled' : ''}>${ui('plus')}</button>
        </div>
        <p class="incart__note">In cart<span>${atMax ? (max === p.limit ? 'Team limit reached' : 'That’s all the stock') : `Up to ${max}`}</span></p>
      </div>`;
  }

  function card(p, inCart) {
    const left = leftOf(p);
    return `
      <article class="part${left ? '' : ' is-out'}" data-id="${p.id}" data-cat="${p.cat}">
        <div class="part__art">
          ${art(p.art)}
          <span class="bin">Bin ${p.bin}</span>
          ${p.returnable ? `<span class="part__loan" title="Lent to your team. Return it after the event.">${ui('ret')}<span>Return</span></span>` : ''}
        </div>
        <div class="part__body">
          <h3 class="part__name" id="n-${p.id}">${esc(p.name)}</h3>
          <p class="part__spec">${esc(p.spec)}</p>
          <p class="part__meta">
            <span class="${left && left < 10 ? 'low' : ''}">${left ? `${left} in stock` : 'None left today'}</span>
            <span>Limit ${p.limit} per team</span>
          </p>
          <div class="part__act">${actHtml(p, inCart)}</div>
        </div>
      </article>`;
  }

  function renderGrid() {
    const items = API.getCart().items;
    let html = '', shown = 0;
    API.categories.forEach(c => {
      const list = API.catalog.filter(p => p.cat === c.id && matches(p));
      if (!list.length) return;
      shown += list.length;
      html += `
        <section class="drawer" data-cat="${c.id}" aria-labelledby="d-${c.id}">
          <div class="drawer__head"><h2 id="d-${c.id}">${esc(c.name)}</h2><span class="chip">Drawer ${c.drawer}</span></div>
          <div class="grid">${list.map(p => card(p, items[p.id] || 0)).join('')}</div>
        </section>`;
    });
    if (!shown) {
      html = `
        <div class="empty">
          <h2>Nothing matches “${esc(state.q)}”</h2>
          <p>Try a part number such as LM358, or clear the search to see every drawer.</p>
          <button class="btn" type="button" data-clear>Clear search</button>
        </div>`;
    }
    drawersEl.innerHTML = html;
    countEl.textContent = state.q || state.cat !== 'all' ? `Showing ${plural(shown, 'part')}` : '';
  }

  function updateCard(id, focusPrefs) {
    const act = drawersEl.querySelector(`.part[data-id="${id}"] .part__act`);
    if (!act) return;
    act.innerHTML = actHtml(part(id), qtyOf(id));
    if (focusPrefs) focusFirst(act, focusPrefs);
  }

  drawersEl.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    const step = e.target.closest('[data-step]');
    if (add) {
      const id = add.dataset.add;
      API.setQty(id, 1);
      updateCard(id, ['[data-step="1"]', '[data-step="-1"]']);
      IH.toast(`Added ${part(id).name} to cart`);
    } else if (step) {
      const id = step.dataset.id, d = Number(step.dataset.step);
      API.setQty(id, qtyOf(id) + d);
      updateCard(id, d > 0 ? ['[data-step="1"]', '[data-step="-1"]'] : ['[data-step="-1"]', '[data-add]']);
    } else if (e.target.closest('[data-clear]')) {
      const q = $('#q');
      q.value = '';
      state.q = '';
      renderGrid();
      q.focus();
    }
  });

  /* ---------- Cart panel (and the bottom bar on narrow screens) ---------- */
  const cartQty = (id, q) => {
    const p = part(id);
    return `
      <div class="qty qty--sm" role="group" aria-label="${esc(p.name)} in cart">
        <button type="button" data-cstep="-1" data-id="${id}" aria-label="Remove one ${esc(p.name)}">${ui('minus')}</button>
        <output>${q}</output>
        <button type="button" data-cstep="1" data-id="${id}" aria-label="Add one more ${esc(p.name)}"${q >= maxOf(p) ? ' disabled' : ''}>${ui('plus')}</button>
      </div>`;
  };

  function renderCart() {
    const c = API.getCart(), ids = Object.keys(c.items), n = API.cartCount();
    const empty = !ids.length && !c.prints.length;
    let html = `
      <div class="cart__head">
        <h2 id="cart-title" tabindex="-1">Cart</h2>
        <span class="muted">${empty ? '' : plural(n.parts, 'part') + (n.prints ? `, ${plural(n.prints, 'print')}` : '')}</span>
      </div>`;
    if (empty) {
      html += `<div class="cart__empty">${art('breadboard')}<p>Your cart is empty. Add parts from the drawers, or upload a model on <a href="print.html">3D prints</a>.</p></div>`;
    } else {
      if (ids.length) html += `<ul class="lines">${ids.map(id => IH.partLine({ id, qty: c.items[id] }, cartQty(id, c.items[id]))).join('')}</ul>`;
      if (c.prints.length) {
        html += `<div class="cart__group"><h3>3D prints</h3><ul class="lines">${c.prints.map(j =>
          IH.printLine(j, `<button class="iconbtn" type="button" data-rmprint="${j.id}" aria-label="Remove ${esc(j.file)}">${ui('x')}</button>`)).join('')}</ul></div>`;
      }
      html += `
        <a class="btn btn--primary btn--lg btn--block" href="checkout.html">Review and submit</a>
        <p class="cart__next">Next, add your circuit diagram and say what the parts are for.</p>`;
    }
    cartEl.innerHTML = html;

    barEl.hidden = empty;
    document.body.classList.toggle('has-cartbar', !empty);
    barEl.innerHTML = `
      <p>${plural(n.parts, 'part')}${n.prints ? `, ${plural(n.prints, 'print')}` : ''}<span>in your cart</span></p>
      <a class="btn btn--primary" href="checkout.html">Review and submit</a>`;
  }

  cartEl.addEventListener('click', e => {
    const step = e.target.closest('[data-cstep]');
    const rm = e.target.closest('[data-rmprint]');
    if (step) {
      const id = step.dataset.id, d = Number(step.dataset.cstep);
      API.setQty(id, qtyOf(id) + d); // re-renders the cart through ih:change
      updateCard(id);
      focusFirst(cartEl, [`[data-cstep="${d}"][data-id="${id}"]`, `[data-cstep="${-d}"][data-id="${id}"]`]) || $('#cart-title').focus();
    } else if (rm) {
      API.removePrint(rm.dataset.rmprint);
      $('#cart-title').focus();
    }
  });

  window.addEventListener('ih:change', renderCart);
  // Another tab changed the cart or stock
  window.addEventListener('storage', e => { if (e.key === API.CART_KEY) { renderGrid(); renderCart(); } });

  renderGrid();
  renderCart();
  API.getStock().then(s => { stock = s; renderGrid(); renderCart(); }).catch(() => { /* keep catalog stock */ });
})();
