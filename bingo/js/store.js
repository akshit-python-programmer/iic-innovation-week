/* ============================================================================
   InnoHack ’27 Bingo: data layer
   ----------------------------------------------------------------------------
   window.Bingo has the same methods in both modes:

     mode                 'demo' | 'firebase'
     ready()              → session or null, once sign-in state is known
     session()            → { key, team, role } or null
     signIn(fields)       demo: { team }   firebase: { username, password }
     signOut()
     myDraw()             → draw or null      draw = { key, team, drawnAt (ms) }
     draw()               → draw; if the team already has one, that one comes back with existed: true
     watchOpen(cb)        cb(isOpen) now and on every change → unsubscribe()
     watchAll(cb, onErr)  cb([draw]) now and on every change → unsubscribe()   (staff)
     setOpen(bool)        open or close draws (moderator)
     reset(key)           delete a team's draw so it can draw again (moderator)

   DEMO: localStorage, shared between tabs of this browser. No passwords.
   FIREBASE: Authentication + Firestore (see firestore.rules)
     users/{uid}   { username, team, role }  ← organizers create these (same as the Parts Counter)
     bingo/{uid}   { team, drawnAt }         ← create-only; drawnAt must be the server's clock
     meta/bingo    { open }                  ← moderators open and close draws
   ============================================================================ */
(() => {
  'use strict';

  const cfg = window.FIREBASE_CONFIG || {};
  const settings = Object.assign({ usernameDomain: 'innohack.team' }, window.IH_SETTINGS || {});
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* storage blocked */ } }
  };
  const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim();
  const keyOf = s => cleanName(s).toLowerCase();

  /* ------------------------------------------------------------------ DEMO */
  function demoBackend() {
    const DATA = 'ih27-bingo-demo-v1', SESSION = 'ih27-bingo-session';
    const subs = new Set();
    const notify = () => subs.forEach(fn => fn());
    window.addEventListener('storage', e => { if (e.key === DATA || e.key === null) notify(); });

    // Sample teams so the organizer board isn't empty. Times are picked so each lands on a known square.
    const sample = () => {
      const base = Date.now() - 3 * 3600e3;
      const at = (minsAgo, index) => { const t = base - minsAgo * 60e3; return t - (t % 24) + index; };
      const teams = [['Ohm Sweet Ohm', 22, 0], ['Byte Me', 71, 13], ['Pull-Up Resistance', 45, 16], ['Voltage Vultures', 9, 19], ['Null & Void', 33, 16]];
      const draws = {};
      teams.forEach(([team, m, i]) => { draws[keyOf(team)] = { key: keyOf(team), team, drawnAt: at(m, i) }; });
      return { open: true, draws };
    };
    const load = () => { let d = ls.get(DATA); if (!d || !d.draws) { d = sample(); ls.set(DATA, d); } return d; };
    const save = d => { ls.set(DATA, d); notify(); };
    const watch = fn => { subs.add(fn); fn(); return () => subs.delete(fn); };

    return {
      mode: 'demo',
      async ready() { return ls.get(SESSION); },
      session: () => ls.get(SESSION),
      async signIn({ team }) {
        const name = cleanName(team);
        if (name.length < 2) throw new Error('Type your team name as it appears on your registration.');
        if (name.length > 48) throw new Error('That team name is too long. Use 48 characters or fewer.');
        const existing = load().draws[keyOf(name)];
        const s = { key: keyOf(name), team: existing ? existing.team : name, role: 'team' };
        ls.set(SESSION, s);
        return s;
      },
      async signOut() { ls.del(SESSION); },
      async myDraw() {
        const s = ls.get(SESSION);
        return s ? load().draws[s.key] || null : null;
      },
      async draw() {
        const s = ls.get(SESSION);
        if (!s) throw new Error('Enter your team name first.');
        const d = load();
        if (d.draws[s.key]) return Object.assign({}, d.draws[s.key], { existed: true });
        if (!d.open) throw new Error('Draws are closed right now. Wait for the organizers to open them.');
        await wait(500 + Math.random() * 700); // a server round trip
        const fresh = load();
        if (fresh.draws[s.key]) return Object.assign({}, fresh.draws[s.key], { existed: true }); // another tab won
        const draw = { key: s.key, team: s.team, drawnAt: Date.now() };
        fresh.draws[s.key] = draw;
        save(fresh);
        return draw;
      },
      watchOpen(cb) { return watch(() => cb(!!load().open)); },
      watchAll(cb) { return watch(() => cb(Object.values(load().draws))); },
      async setOpen(v) { const d = load(); d.open = !!v; save(d); },
      async reset(key) { const d = load(); delete d.draws[key]; save(d); },
      resetDemo() { ls.del(DATA); ls.del(SESSION); notify(); }
    };
  }

  /* -------------------------------------------------------------- FIREBASE */
  function firebaseBackend() {
    firebase.initializeApp(cfg);
    const auth = firebase.auth();
    const db = firebase.firestore();
    let profile = null;

    function friendly(e) {
      const c = (e && e.code) || '';
      if (/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(c)) return 'Wrong username or password. Check your registration email.';
      if (/too-many-requests/.test(c)) return 'Too many attempts. Wait a minute and try again.';
      if (/network|unavailable|deadline/.test(c)) return 'Can’t reach the server. Check your connection and try again.';
      if (/permission-denied|unauthorized/.test(c)) return 'Your account isn’t allowed to do that. Ask an organizer.';
      return (e && e.message) || 'Something went wrong. Try again.';
    }
    const run = async fn => { try { return await fn(); } catch (e) { throw new Error(friendly(e)); } };

    async function loadProfile(user) {
      const snap = await db.doc(`users/${user.uid}`).get();
      if (!snap.exists) {
        await auth.signOut();
        throw new Error('This account has no team profile yet. Ask an organizer to add it.');
      }
      const p = snap.data();
      profile = { key: user.uid, team: p.team || p.username || 'Team', username: p.username || '', role: p.role || 'team' };
      return profile;
    }
    const ready = new Promise(res => {
      const off = auth.onAuthStateChanged(async u => {
        off();
        if (!u) return res(null);
        try { res(await loadProfile(u)); } catch (e) { res(null); }
      });
    });
    const toDraw = snap => {
      const d = snap.data({ serverTimestamps: 'estimate' }) || {};
      return { key: snap.id, team: d.team || '', drawnAt: d.drawnAt && d.drawnAt.toMillis ? d.drawnAt.toMillis() : null };
    };

    return {
      mode: 'firebase',
      ready: () => ready,
      session: () => profile,
      signIn({ username, password }) {
        const u = String(username || '').trim();
        if (!u || !password) return Promise.reject(new Error('Enter your team username and password.'));
        return run(async () => {
          const email = u.includes('@') ? u : `${u.toLowerCase()}@${settings.usernameDomain}`;
          const cred = await auth.signInWithEmailAndPassword(email, password);
          return loadProfile(cred.user);
        });
      },
      async signOut() { profile = null; await auth.signOut(); },
      myDraw() {
        return run(async () => {
          const snap = await db.doc(`bingo/${profile.key}`).get();
          return snap.exists ? toDraw(snap) : null;
        });
      },
      async draw() {
        if (!profile) throw new Error('Sign in first.');
        const ref = db.doc(`bingo/${profile.key}`);
        try {
          // The rules only accept this if no draw exists yet, draws are open, and
          // drawnAt is the server's own clock, so the square can't be chosen.
          await ref.set({ team: profile.team, drawnAt: firebase.firestore.FieldValue.serverTimestamp() });
        } catch (e) {
          const snap = await ref.get({ source: 'server' }).catch(() => null);
          if (snap && snap.exists) return Object.assign(toDraw(snap), { existed: true });
          if (/permission-denied/.test(e.code || '')) throw new Error('Draws are closed right now, or this account can’t draw. Ask an organizer.');
          throw new Error(friendly(e));
        }
        return run(async () => toDraw(await ref.get({ source: 'server' })));
      },
      watchOpen(cb) {
        return db.doc('meta/bingo').onSnapshot(s => cb(!!(s.exists && s.data().open)), () => cb(false));
      },
      watchAll(cb, onErr) {
        return db.collection('bingo').onSnapshot(q => cb(q.docs.map(toDraw)), e => onErr && onErr(new Error(friendly(e))));
      },
      setOpen: v => run(() => db.doc('meta/bingo').set({ open: !!v })),
      reset: key => run(() => db.doc(`bingo/${key}`).delete())
    };
  }

  const live = !!cfg.apiKey && typeof firebase !== 'undefined';
  window.Bingo = live ? firebaseBackend() : demoBackend();
})();
