/* ============================================================================
   InnoHack ’27 Parts counter: Firebase backend
   ----------------------------------------------------------------------------
   Replaces window.API from mock-api.js with Firebase Authentication +
   Cloud Firestore (+ Cloud Storage when IH_SETTINGS.uploads is true).
   It only switches on when js/firebase-config.js has an apiKey; otherwise the
   demo backend stays in place. The pages call the same methods either way.

   Firestore layout (rules: firestore.rules)
     users/{uid}       { username, team, role: "team" | "moderator" | "counter" }  ← organizers create these
     orders/{no}       one request; doc id = its number
     meta/counter      { next }  next request number
     meta/stock        { [partId]: count }  live stock (starts from the catalog values)
     codes/{code}      { no }  keeps every pickup code unique
     log/{id}          counter activity: releases and returns

   Still to move server-side (Cloud Functions, Blaze plan):
     - LLM check: today the browser runs the same rule-based check as the demo
       and stores it as order.ai. A Firestore onCreate function should call the
       LLM and overwrite order.ai; the pages already show whatever is stored.
   ============================================================================ */
(() => {
  'use strict';

  const cfg = window.FIREBASE_CONFIG || {};
  const settings = Object.assign({ usernameDomain: 'innohack.team', uploads: false }, window.IH_SETTINGS || {});
  if (!cfg.apiKey || typeof firebase === 'undefined' || !window.IH_RULES) return; // demo mode

  const R = window.IH_RULES;
  firebase.initializeApp(cfg);
  const auth = firebase.auth();
  const db = firebase.firestore();
  const storage = settings.uploads && firebase.storage ? firebase.storage() : null;

  const SESSION_KEY = 'ih27-fb-session', STOCK_KEY = 'ih27-stock-cache';
  const byId = Object.fromEntries(R.CATALOG.map(p => [p.id, p]));
  const now = () => new Date().toISOString();
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
  const emit = () => window.dispatchEvent(new CustomEvent('ih:change'));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* storage blocked */ } }
  };

  /* ---------- Session ----------
     Firebase restores sign-in asynchronously, but the pages decide what to show
     straight away. So the signed-in profile is mirrored in localStorage, and the
     page is sent back to sign-in if Firebase later reports no user. */
  const session = () => store.get(SESSION_KEY);
  const isStaff = s => !!s && (s.role === 'moderator' || s.role === 'counter');
  let guarded = false;
  const authReady = new Promise(res => { const off = auth.onAuthStateChanged(u => { off(); res(u); }); });
  auth.onAuthStateChanged(u => {
    const s = session();
    if (!u && s) {
      store.del(SESSION_KEY);
      if (guarded) location.replace('index.html');
    }
  });

  /* ---------- Cart and stock stay in the browser until the request is sent ---------- */
  const cartKey = () => 'ih27-cart:' + ((session() || {}).uid || 'signed-out');
  const getCart = () => store.get(cartKey()) || { items: {}, prints: [] };
  const putCart = c => { store.set(cartKey(), c); emit(); };
  const stockCache = () => Object.assign(Object.fromEntries(R.CATALOG.map(p => [p.id, p.stock])), store.get(STOCK_KEY) || {});

  /* ---------- Errors people can act on ---------- */
  function friendly(e) {
    const c = (e && e.code) || '';
    if (/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(c)) return 'Wrong username or password. Check your registration email.';
    if (/too-many-requests/.test(c)) return 'Too many attempts. Wait a minute and try again.';
    if (/network|unavailable|deadline/.test(c)) return 'Can’t reach the server. Check your connection and try again.';
    if (/permission-denied|unauthorized/.test(c)) return 'Your account isn’t allowed to do that. Ask an organizer.';
    return (e && e.message) || 'Something went wrong. Try again.';
  }
  const run = async fn => { try { return await fn(); } catch (e) { throw new Error(friendly(e)); } };

  async function uploadFile(file, folder) {
    const s = session();
    const path = `uploads/${s.uid}/${folder}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
    const ref = storage.ref(path);
    await ref.put(file, { contentType: file.type || 'application/octet-stream' });
    return { name: file.name, size: file.size, path, url: await ref.getDownloadURL() };
  }

  async function orderByCode(raw) {
    const code = R.normCode(raw);
    if (!code) throw new Error('A pickup code has 8 characters, like M4TR-8KZ2.');
    const q = await db.collection('orders').where('code', '==', code).limit(1).get();
    if (q.empty) throw new Error(`No approved request uses ${code}. Check the code with the team.`);
    return q.docs[0];
  }

  window.API = {
    mode: 'firebase',
    CODE_CHARS: R.CODE_CHARS, normCode: R.normCode,
    categories: R.CATEGORIES,
    catalog: R.CATALOG,
    get KEY() { return cartKey(); },
    get CART_KEY() { return cartKey(); },
    guard() { guarded = true; },

    /* ---------- Auth ---------- */
    async login(username, password) {
      const u = String(username || '').trim();
      if (!u || !password) throw new Error('Enter your team username and password.');
      return run(async () => {
        const email = u.includes('@') ? u : `${u.toLowerCase()}@${settings.usernameDomain}`;
        const cred = await auth.signInWithEmailAndPassword(email, password);
        const snap = await db.doc(`users/${cred.user.uid}`).get();
        if (!snap.exists) {
          await auth.signOut();
          throw new Error('This account has no team profile yet. Ask an organizer to add it.');
        }
        const p = snap.data();
        const s = { uid: cred.user.uid, username: p.username || u.toLowerCase(), team: p.team || p.username || u, role: p.role || 'team', since: now() };
        store.set(SESSION_KEY, s);
        return clone(s);
      });
    },
    session() { return session(); },
    async logout() {
      store.del(cartKey());
      store.del(SESSION_KEY);
      try { await auth.signOut(); } catch (e) { /* already signed out */ }
    },

    /* ---------- Catalog ---------- */
    async getStock() {
      return run(async () => {
        await authReady;
        const snap = await db.doc('meta/stock').get();
        const s = Object.assign(stockCache(), snap.exists ? snap.data() : {});
        store.set(STOCK_KEY, s);
        return s;
      });
    },

    /* ---------- Cart ---------- */
    getCart() { return clone(getCart()); },
    cartCount() {
      const c = getCart();
      return { parts: Object.values(c.items).reduce((a, b) => a + b, 0), lines: Object.keys(c.items).length, prints: c.prints.length };
    },
    setQty(id, qty) {
      const p = byId[id];
      if (!p) return 0;
      const c = getCart(), q = Math.max(0, Math.min(p.limit, stockCache()[id], qty | 0));
      if (q) c.items[id] = q; else delete c.items[id];
      putCart(c);
      return q;
    },
    async addPrint(job, file) {
      const extra = file && storage ? await run(() => uploadFile(file, 'models')) : {};
      const c = getCart();
      const j = Object.assign({ id: 'pj-' + Date.now().toString(36) }, job, extra.url ? { url: extra.url, path: extra.path } : {});
      c.prints.push(j);
      putCart(c);
      return clone(j);
    },
    removePrint(id) {
      const c = getCart();
      c.prints = c.prints.filter(j => j.id !== id);
      putCart(c);
    },
    async restoreToCart(no) {
      const snap = await db.doc(`orders/${Number(no)}`).get();
      if (!snap.exists) return;
      const o = snap.data(), stock = stockCache(), c = { items: {}, prints: clone(o.prints || []) };
      o.items.forEach(l => {
        const q = Math.min(l.qty, byId[l.id].limit, stock[l.id]);
        if (q > 0) c.items[l.id] = q;
      });
      putCart(c);
    },

    /* ---------- Requests ---------- */
    async submitOrder(p, onStep = () => {}) {
      return run(async () => {
        const u = await authReady, s = session();
        if (!u || !s) throw new Error('Your session ended. Sign in again.');
        const cart = getCart();
        if (!Object.keys(cart.items).length && !cart.prints.length) throw new Error('Your cart is empty.');

        onStep('upload');
        const diagram = p.diagramFile && storage ? await uploadFile(p.diagramFile, 'diagrams') : (p.diagram || null);

        onStep('create');
        const counterRef = db.doc('meta/counter');
        const order = await db.runTransaction(async tx => {
          const c = await tx.get(counterRef);
          const no = c.exists ? c.data().next : 1;
          const at = now();
          const o = {
            no, uid: u.uid, username: s.username, team: s.team,
            project: p.project, reason: p.reason,
            diagram, tinkercad: p.tinkercad || '',
            items: Object.keys(cart.items).map(id => ({ id, qty: cart.items[id] })),
            prints: cart.prints,
            status: 'review', code: null, moderator: null,
            createdAt: at,
            history: [{ s: 'submitted', at }, { s: 'ai', at }]
          };
          // The rule-based check runs here until the LLM Cloud Function replaces it.
          o.ai = Object.assign(R.llmCheck(o), { source: 'rules' });
          tx.set(counterRef, { next: no + 1 });
          tx.set(db.doc(`orders/${no}`), o);
          return o;
        });
        store.del(cartKey());
        emit();

        onStep('ai');
        await wait(700);
        onStep('queue');
        await wait(300);
        return clone(order);
      });
    },
    async myOrders() {
      return run(async () => {
        const u = await authReady;
        if (!u) return [];
        const q = await db.collection('orders').where('uid', '==', u.uid).get();
        return q.docs.map(d => d.data()).sort((a, b) => b.no - a.no);
      });
    },
    // Live updates: calls fn whenever the requests this person can see change.
    subscribe(fn) {
      let stop = () => {}, first = true, ended = false;
      authReady.then(u => {
        if (!u || ended) return;
        const base = db.collection('orders');
        const q = isStaff(session()) ? base : base.where('uid', '==', u.uid);
        stop = q.onSnapshot(() => { if (first) { first = false; return; } fn(); }, () => {});
      });
      return () => { ended = true; stop(); };
    },

    /* ---------- Moderator panel (role "moderator") ---------- */
    async listOrders() {
      return run(async () => {
        await authReady;
        const q = await db.collection('orders').orderBy('no', 'desc').get();
        return q.docs.map(d => d.data());
      });
    },
    async approveOrder(no, note) {
      return run(async () => {
        const ref = db.doc(`orders/${Number(no)}`), stockRef = db.doc('meta/stock');
        return db.runTransaction(async tx => {
          const snap = await tx.get(ref);
          const o = snap.data();
          if (!o || o.status !== 'review') throw new Error('This request was already decided. Reload to see its status.');
          const st = await tx.get(stockRef);
          let code, codeRef;
          for (let i = 0; i < 6; i++) {
            code = R.randomCode();
            codeRef = db.doc(`codes/${code}`);
            if (!(await tx.get(codeRef)).exists) break;
          }
          const stock = Object.assign(Object.fromEntries(R.CATALOG.map(p => [p.id, p.stock])), st.exists ? st.data() : {});
          o.items.forEach(l => { stock[l.id] = Math.max(0, stock[l.id] - l.qty); });
          const at = now();
          const patch = { status: 'approved', code, moderator: { note: (note || '').trim(), at }, history: o.history.concat({ s: 'approved', at }) };
          tx.set(stockRef, stock);
          tx.set(codeRef, { no: o.no, at });
          tx.update(ref, patch);
          return clone(Object.assign(o, patch));
        });
      });
    },
    async rejectOrder(no, note) {
      if (!(note || '').trim()) throw new Error('Add a note so the team knows what to change.');
      return run(async () => {
        const ref = db.doc(`orders/${Number(no)}`);
        return db.runTransaction(async tx => {
          const o = (await tx.get(ref)).data();
          if (!o || o.status !== 'review') throw new Error('This request was already decided. Reload to see its status.');
          const at = now();
          const patch = { status: 'rejected', moderator: { note: note.trim(), at }, history: o.history.concat({ s: 'rejected', at }) };
          tx.update(ref, patch);
          return clone(Object.assign(o, patch));
        });
      });
    },

    /* ---------- Counter (role "counter" or "moderator") ---------- */
    async lookupCode(raw) {
      return run(async () => {
        await authReady;
        return clone((await orderByCode(raw)).data());
      });
    },
    async markCollected(code) {
      return run(async () => {
        const doc = await orderByCode(code);
        return db.runTransaction(async tx => {
          const o = (await tx.get(doc.ref)).data();
          if (o.status !== 'approved') throw new Error('This code can’t be released. Look it up again.');
          const at = now();
          const patch = { status: 'collected', history: o.history.concat({ s: 'collected', at }) };
          tx.update(doc.ref, patch);
          tx.set(db.collection('log').doc(), { at, kind: 'release', code: o.code, no: o.no, team: o.team });
          return clone(Object.assign(o, patch));
        });
      });
    },
    async markReturned(code) {
      return run(async () => {
        const doc = await orderByCode(code), stockRef = db.doc('meta/stock');
        return db.runTransaction(async tx => {
          const o = (await tx.get(doc.ref)).data();
          if (o.status !== 'collected') throw new Error('This code has nothing out on loan.');
          const st = await tx.get(stockRef);
          const stock = Object.assign(Object.fromEntries(R.CATALOG.map(p => [p.id, p.stock])), st.exists ? st.data() : {});
          o.items.filter(l => byId[l.id] && byId[l.id].returnable).forEach(l => { stock[l.id] += l.qty; });
          const at = now();
          const patch = { status: 'returned', history: o.history.concat({ s: 'returned', at }) };
          tx.set(stockRef, stock);
          tx.update(doc.ref, patch);
          tx.set(db.collection('log').doc(), { at, kind: 'return', code: o.code, no: o.no, team: o.team });
          return clone(Object.assign(o, patch));
        });
      });
    },
    async counterLog() {
      return run(async () => {
        await authReady;
        const q = await db.collection('log').orderBy('at', 'desc').limit(40).get();
        return q.docs.map(d => d.data());
      });
    }
  };
})();
