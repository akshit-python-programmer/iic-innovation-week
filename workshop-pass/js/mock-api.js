/* ============================================================================
   Innovation Week ’27 Workshop pass: mock API
   ----------------------------------------------------------------------------
   Front-end only. Every method below fakes a server call and returns the data
   shape a real backend would, so the pages already await Promises.

   To integrate the backend, replace each method body with a fetch() to the
   endpoint named in its "BACKEND:" comment. Search the project for "BACKEND:"
   to find every integration point, including the ones in the page scripts.

   State lives in localStorage (KEY below) so the whole flow can be clicked
   through in one browser: sign in → reserve seats → scan in at the door.
   Open the door check-in page in a second tab and your pass updates live.
   ============================================================================ */
(() => {
  'use strict';

  const KEY = 'iw27-workshops-v1';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no O, 0, I or 1: easy to read aloud
  const QR_PREFIX = 'IW27-';                              // the QR holds "IW27-K7Q2-M9TX"

  // POLICY (organisers decide): how many workshops one pass can hold at once,
  // seats and waitlist spots together, so nobody hoards seats they won't use.
  const MAX_PER_PASS = 6;
  // POLICY: reserved seats nobody has scanned into this many minutes after the
  // start can be released at the door to waitlisted people and walk-ins.
  const RELEASE_AFTER_MIN = 10;

  const DAYS = [
    { id: 'mon', n: 1, date: '2027-03-15', abbr: 'Mon', short: 'Mon 15 Mar', long: 'Monday 15 March' },
    { id: 'tue', n: 2, date: '2027-03-16', abbr: 'Tue', short: 'Tue 16 Mar', long: 'Tuesday 16 March' },
    { id: 'wed', n: 3, date: '2027-03-17', abbr: 'Wed', short: 'Wed 17 Mar', long: 'Wednesday 17 March' },
    { id: 'thu', n: 4, date: '2027-03-18', abbr: 'Thu', short: 'Thu 18 Mar', long: 'Thursday 18 March' },
    { id: 'fri', n: 5, date: '2027-03-19', abbr: 'Fri', short: 'Fri 19 Mar', long: 'Friday 19 March' }
  ];

  const TRACKS = [
    { id: 'ai', name: 'AI and data' },
    { id: 'hw', name: 'Hardware and IoT' },
    { id: 'dev', name: 'Software and cloud' },
    { id: 'design', name: 'Design and product' },
    { id: 'ipr', name: 'IPR and startups' }
  ];

  // BACKEND: GET /api/workshops → the same fields plus live seat counts.
  // SAMPLE SCHEDULE: only the Google workshop is confirmed (see the minutes of
  // 29 Oct 2026). Titles, times, venues and capacities are placeholders until
  // the organisers publish the real programme.
  const W = (id, day, start, end, track, art, title, blurb, level, laptop, venue, cap) =>
    ({ id, day, start, end, track, art, title, blurb, level, laptop, venue, cap });
  const WORKSHOPS = [
    W('w01', 'mon', '10:00', '13:00', 'hw', 'uno', 'Arduino from zero', 'Blink an LED, read a sensor and drive a servo. Kits are handed out in the room.', 'Beginner', true, 'MGB Lab 2', 60),
    W('w02', 'mon', '10:00', '12:30', 'ai', 'chat', 'Building with LLM APIs', 'Prompts, tool calls and structured output, then a small app that uses all three.', 'Intermediate', true, 'SJT 404', 80),
    W('w03', 'mon', '14:00', '16:30', 'design', 'pen', 'Figma for hackers', 'Wireframe, prototype and hand off a hackathon UI in one afternoon.', 'Beginner', true, 'TT 301', 50),
    W('w04', 'mon', '15:00', '17:00', 'ipr', 'bulb', 'Patents 101', 'What makes an idea patentable, and how to check prior art before you build.', 'All levels', false, 'Anna Auditorium', 120),

    W('w05', 'tue', '10:00', '13:00', 'dev', 'sparkles', 'Google workshop', 'Confirmed for Innovation Week. The topic and speakers will be announced here.', 'All levels', true, 'Channa Reddy Auditorium', 150),
    W('w06', 'tue', '10:00', '13:00', 'hw', 'pcb', 'PCB design in KiCad', 'Turn a breadboard circuit into a two-layer board that’s ready for a fab.', 'Intermediate', true, 'MGB Lab 1', 40),
    W('w07', 'tue', '14:00', '17:00', 'ai', 'eye', 'Computer vision on the edge', 'Train a small object detector and run it on a microcontroller-class board.', 'Advanced', true, 'SJT 502', 40),
    W('w08', 'tue', '14:30', '16:30', 'ipr', 'megaphone', 'Pitch like a founder', 'Build a three-minute pitch, then give it to a panel for live feedback.', 'All levels', false, 'Anna Auditorium', 100),

    W('w09', 'wed', '09:30', '12:30', 'hw', 'cube', '3D printing: design to print', 'Model a part, slice it and watch it print. Small room, three printers.', 'Beginner', true, 'Maker Space', 30),
    W('w10', 'wed', '10:00', '13:00', 'dev', 'laptop', 'Ship a web app in a morning', 'From an empty folder to a deployed app with a database and sign-in.', 'Intermediate', true, 'SJT 404', 80),
    W('w11', 'wed', '14:00', '16:30', 'ai', 'chart', 'Data storytelling with Python', 'Clean a messy dataset and turn it into three charts that make a point.', 'Beginner', true, 'TT 301', 70),
    W('w12', 'wed', '14:00', '17:30', 'design', 'sticky', 'Design thinking sprint', 'Interview, define, sketch and test an idea with a team in one afternoon.', 'All levels', false, 'GDN Seminar Hall', 60),

    W('w13', 'thu', '10:00', '13:00', 'hw', 'esp32', 'IoT with ESP32 and MQTT', 'Send sensor readings over Wi-Fi to a live dashboard you build in the session.', 'Intermediate', true, 'MGB Lab 2', 50),
    W('w14', 'thu', '10:00', '13:00', 'ai', 'net', 'Fine-tuning small language models', 'Fine-tune an open model on your own data and measure whether it helped.', 'Advanced', true, 'SJT 502', 40),
    W('w15', 'thu', '14:00', '16:00', 'dev', 'git', 'Git and GitHub for teams', 'Branches, pull requests and merge conflicts, practised in pairs.', 'Beginner', true, 'SJT 404', 100),
    W('w16', 'thu', '15:00', '17:00', 'ipr', 'coins', 'Funding your startup', 'Grants, incubators and angel money: what each expects and when to ask.', 'All levels', false, 'Anna Auditorium', 120),

    W('w17', 'fri', '09:30', '12:30', 'hw', 'drone', 'Drones: build and fly', 'Assemble a small quadcopter, tune it and fly it in the indoor arena.', 'Intermediate', false, 'Maker Space', 30),
    W('w18', 'fri', '10:00', '12:00', 'dev', 'cloud', 'Cloud deploys without the bill shock', 'Deploy, scale and set budget alerts so a demo never costs you money.', 'Intermediate', true, 'TT 301', 80),
    W('w19', 'fri', '14:00', '16:00', 'design', 'persona', 'UX research in two hours', 'Plan a user interview, run one, and turn the notes into decisions.', 'Beginner', false, 'GDN Seminar Hall', 50),
    W('w20', 'fri', '14:00', '16:30', 'ipr', 'patent', 'Filing your first patent', 'Draft claims and fill in the forms for an Indian patent application.', 'Intermediate', true, 'TT 302', 60)
  ];
  const byId = Object.fromEntries(WORKSHOPS.map(w => [w.id, w]));

  // Seats held by passes the demo doesn't list by name: [reserved, checked in, waitlist].
  const SAMPLE_COUNTS = {
    w01: [47, 22, 0], w02: [79, 0, 14], w03: [30, 0, 0], w04: [63, 0, 0],
    w05: [150, 0, 37], w06: [33, 0, 0], w07: [37, 0, 0], w08: [52, 0, 0],
    w09: [26, 0, 0], w10: [61, 0, 0], w11: [40, 0, 0], w12: [22, 0, 0],
    w13: [46, 0, 0], w14: [40, 0, 6], w15: [47, 0, 0], w16: [35, 0, 0],
    w17: [30, 0, 11], w18: [29, 0, 0], w19: [18, 0, 0], w20: [24, 0, 0]
  };

  const ACTIVE = ['reserved', 'waitlist', 'in'];
  const VIT_RE = /@(vitstudent\.ac\.in|vit\.ac\.in)$/i;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const now = () => new Date().toISOString();
  const ago = min => new Date(Date.now() - min * 60000).toISOString();
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
  const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const overlaps = (a, b) => a.day === b.day && mins(a.start) < mins(b.end) && mins(b.start) < mins(a.end);
  const byTime = (a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0);

  /* ---------- Storage ---------- */
  // Fallback when localStorage is blocked (private windows, previews): keep the
  // state in memory and in window.name, which survives moving between pages in one tab.
  let mem = null;
  function read() {
    try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) { /* fall through */ }
    if (!mem) {
      try { const n = JSON.parse(window.name || 'null'); if (n && n.v === 1 && Array.isArray(n.bookings)) mem = n; } catch (e) { /* not ours */ }
    }
    if (!mem) write(seed(null));
    return mem;
  }
  function write(db) {
    mem = db;
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {
      try { window.name = JSON.stringify(db); } catch (_) { /* memory only */ }
    }
  }
  const emit = () => window.dispatchEvent(new CustomEvent('iw:change'));

  /* ---------- Pass codes ----------
     BACKEND: the pass code is issued when the pass is bought, never in the
     browser. It must be unique and unguessable: 8 characters from a
     32-character alphabet gives about 10^12 codes. */
  function randomCode() {
    const a = new Uint32Array(8);
    crypto.getRandomValues(a);
    const s = Array.from(a, n => CODE_CHARS[n % CODE_CHARS.length]).join('');
    return s.slice(0, 4) + '-' + s.slice(4);
  }
  function makeCode(db) {
    let code;
    do { code = randomCode(); } while (db.passes[code]);
    return code;
  }
  // Accepts "K7Q2-M9TX", "k7q2m9tx" or the scanned QR text "IW27-K7Q2-M9TX"
  function normCode(raw) {
    let s = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (s.length === 12 && s.startsWith('IW27')) s = s.slice(4);
    return s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4) : null;
  }

  // Demo only: a name from the email, "aarav.mehta2024@…" → "Aarav Mehta"
  const nameFrom = email => {
    const words = email.split('@')[0].replace(/\d+/g, ' ').split(/[._\-+\s]+/).filter(Boolean);
    return words.length ? words.map(w => w[0].toUpperCase() + w.slice(1)).join(' ') : 'Guest';
  };
  const collegeFrom = email => {
    const d = email.split('@')[1] || '';
    return /^(gmail|yahoo|outlook|hotmail|icloud|proton)/i.test(d) ? 'Other college' : d;
  };

  /* ---------- Sample data so the door and organiser views aren't empty ---------- */
  function seed(session) {
    const P = (code, name, email, kind, college) => ({ code, name, email, kind, college });
    const passes = [
      P('K7Q2-M9TX', 'Aarav Mehta', 'aarav.mehta2024@vitstudent.ac.in', 'vit', 'VIT Vellore'),
      P('R4FZ-8HWC', 'Diya Raman', 'diya.raman@example.edu', 'ext', 'PSG College of Technology'),
      P('T9JD-2LQV', 'Kabir Shah', 'kabir.shah@example.edu', 'ext', 'NIT Tiruchirappalli'),
      P('W3NB-6YPK', 'Meera Iyer', 'meera.iyer2023@vitstudent.ac.in', 'vit', 'VIT Vellore')
    ];
    let n = 0;
    const B = (ws, pass, status, at, inAt) => ({ id: 'b' + (++n), ws, pass, status, at, inAt: inAt || null, walkin: false });
    const bookings = [
      B('w01', 'K7Q2-M9TX', 'reserved', ago(6100)),
      B('w07', 'K7Q2-M9TX', 'reserved', ago(6000)),
      B('w05', 'K7Q2-M9TX', 'waitlist', ago(5000)),
      B('w01', 'R4FZ-8HWC', 'in', ago(7000), ago(6)),
      B('w09', 'R4FZ-8HWC', 'reserved', ago(6900)),
      B('w03', 'T9JD-2LQV', 'reserved', ago(3000)),
      B('w02', 'T9JD-2LQV', 'waitlist', ago(2900)),
      B('w02', 'W3NB-6YPK', 'reserved', ago(1600)),
      B('w04', 'W3NB-6YPK', 'reserved', ago(1500))
    ];
    const extra = Object.fromEntries(WORKSHOPS.map(w => {
      const c = SAMPLE_COUNTS[w.id] || [0, 0, 0];
      return [w.id, { booked: c[0], checked: c[1], wait: c[2] }];
    }));
    return {
      v: 1,
      session,
      passes: Object.fromEntries(passes.map(p => [p.code, p])),
      bookings,
      nextId: n + 1,
      extra,
      cap: {},
      log: [{ at: ago(6), ws: 'w01', code: 'R4FZ-8HWC', name: 'Diya Raman', kind: 'in' }]
    };
  }

  /* ---------- Rules (the server must apply the same ones) ---------- */
  function stats(db, w) {
    const ex = db.extra[w.id] || { booked: 0, checked: 0, wait: 0 };
    const mine = db.bookings.filter(b => b.ws === w.id);
    const booked = ex.booked + mine.filter(b => b.status === 'reserved' || b.status === 'in').length;
    const checked = ex.checked + mine.filter(b => b.status === 'in').length;
    const waiting = ex.wait + mine.filter(b => b.status === 'waitlist').length;
    const cap = db.cap[w.id] || w.cap;
    return { cap, booked, checked, wait: waiting, free: Math.max(0, cap - booked) };
  }
  // Waitlist position: people the demo doesn't name joined first.
  function waitPos(db, b) {
    const queue = db.bookings.filter(x => x.ws === b.ws && x.status === 'waitlist').sort(byTime);
    return (db.extra[b.ws] ? db.extra[b.ws].wait : 0) + queue.indexOf(b) + 1;
  }
  const withPos = (db, b) => Object.assign(clone(b), { pos: b.status === 'waitlist' ? waitPos(db, b) : null });
  const activeFor = (db, pass, ws) => db.bookings.find(b => b.pass === pass && b.ws === ws && ACTIVE.includes(b.status));
  const latestFor = (db, pass, ws) => db.bookings.filter(b => b.pass === pass && b.ws === ws).sort(byTime).pop();
  const me = db => (db.session ? db.passes[db.session.pass] : null);

  function check(db, p, w, ignoreWs) {
    if (!p) throw new Error('Your session ended. Sign in again.');
    if (!w) throw new Error('That workshop isn’t on the schedule any more. Reload the page.');
    if (activeFor(db, p.code, w.id)) throw new Error(`You already have ${w.title}.`);
    const held = db.bookings.filter(b => b.pass === p.code && ACTIVE.includes(b.status) && b.ws !== ignoreWs);
    if (held.length >= MAX_PER_PASS) throw new Error(`One pass holds up to ${MAX_PER_PASS} workshops. Cancel one to book ${w.title}.`);
    const clash = held.map(b => byId[b.ws]).find(o => overlaps(o, w));
    if (clash) throw new Error(`${w.title} clashes with ${clash.title}, which you already have.`);
  }
  function addBooking(db, ws, pass, status) {
    const b = { id: 'b' + db.nextId++, ws, pass, status, at: now(), inAt: null, walkin: false };
    db.bookings.push(b);
    return b;
  }
  // Moves people up from the waitlist into free seats, first come first served.
  // BACKEND: notify each promoted person (email or push) that they now have a seat.
  function promote(db, ws, n) {
    let moved = 0;
    const ex = db.extra[ws];
    while (moved < n) {
      if (ex.wait > 0) { ex.wait--; ex.booked++; moved++; continue; }
      const next = db.bookings.filter(b => b.ws === ws && b.status === 'waitlist').sort(byTime)[0];
      if (!next) break;
      next.status = 'reserved';
      next.promotedAt = now();
      moved++;
    }
    return moved;
  }
  function logDoor(db, w, p, kind) {
    db.log.push({ at: now(), ws: w.id, code: p ? p.code : null, name: p ? p.name : null, kind });
  }

  window.API = {
    mode: 'demo',
    KEY, CODE_CHARS, QR_PREFIX, MAX_PER_PASS, RELEASE_AFTER_MIN, ACTIVE,
    days: DAYS,
    tracks: TRACKS,
    workshops: WORKSHOPS,
    normCode, overlaps, isVitEmail: e => VIT_RE.test(String(e || '').trim()),
    guard() { /* demo mode: nothing to watch */ },
    // Calls fn when bookings change in another tab
    subscribe(fn) {
      const h = e => { if (e.key === KEY) fn(); };
      window.addEventListener('storage', h);
      return () => window.removeEventListener('storage', h);
    },

    /* ---------- Sign in with an emailed code ---------- */
    async requestCode(email, kind) {
      // BACKEND: POST /api/auth/code { email }
      //   Find the pass bought with this email (VIT students: their college
      //   address). If there is one, email a 6-digit code that expires in 10
      //   minutes. Answer the same way whether or not a pass exists, so the form
      //   can't be used to find out who has one. Rate-limit per email and per IP.
      await wait(600);
      const e = String(email || '').trim().toLowerCase();
      if (!EMAIL_RE.test(e)) throw new Error('Enter your full email address, like name@college.edu.');
      if (kind === 'vit' && !VIT_RE.test(e)) throw new Error('Use your VIT email, the one that ends in @vitstudent.ac.in.');
      return { sentTo: e };
    },
    async verifyCode(email, code) {
      // BACKEND: POST /api/auth/verify { email, code }
      //   Check the code, set an httpOnly session cookie and return the pass:
      //   { code, name, email, kind: "vit" | "ext", college }. Name and college
      //   come from the pass purchase. This mock accepts any 6 digits and makes a
      //   pass for any email it hasn't seen.
      await wait(550);
      if (!/^\d{6}$/.test(String(code || '').trim())) throw new Error('The code is 6 digits. Check the email we sent you.');
      const e = String(email || '').trim().toLowerCase();
      const db = read();
      let p = Object.values(db.passes).find(x => x.email === e);
      if (!p) {
        const vit = VIT_RE.test(e);
        p = { code: makeCode(db), name: nameFrom(e), email: e, kind: vit ? 'vit' : 'ext', college: vit ? 'VIT Vellore' : collegeFrom(e) };
        db.passes[p.code] = p;
      }
      db.session = { pass: p.code, since: now() };
      write(db);
      return clone(p);
    },
    session() {
      // BACKEND: GET /api/auth/me, or read the session the server rendered into the page.
      const db = read(), p = me(db);
      return p ? Object.assign(clone(p), { since: db.session.since }) : null;
    },
    logout() {
      // BACKEND: POST /api/auth/logout
      const db = read();
      db.session = null;
      write(db);
    },

    /* ---------- Schedule ---------- */
    async listWorkshops() {
      // BACKEND: GET /api/workshops (seat counts included). Cache for a few
      //   seconds; the reserve call re-checks seats anyway.
      await wait(90);
      const db = read();
      return WORKSHOPS.map(w => Object.assign({}, w, stats(db, w)));
    },
    async myBookings() {
      // BACKEND: GET /api/bookings/mine → every booking on this pass except cancelled ones,
      //   with the waitlist position worked out on the server.
      await wait(90);
      const db = read(), p = me(db);
      if (!p) return [];
      return db.bookings.filter(b => b.pass === p.code && b.status !== 'cancelled').map(b => withPos(db, b));
    },

    /* ---------- Reserve, waitlist, cancel ----------
       BACKEND: run each of these in one database transaction (a Firestore
       transaction or a row lock) that re-checks seats left, the pass limit and
       clashes. Two people racing for the last seat must never both get it. */
    async reserve(wsId) {
      // BACKEND: POST /api/bookings { workshop }
      await wait(380);
      const db = read(), p = me(db), w = byId[wsId];
      check(db, p, w);
      if (stats(db, w).free <= 0) throw new Error(`${w.title} just filled up. You can join the waitlist instead.`);
      const b = addBooking(db, w.id, p.code, 'reserved');
      write(db); emit();
      return withPos(db, b);
    },
    async joinWaitlist(wsId) {
      // BACKEND: POST /api/bookings { workshop, waitlist: true }
      await wait(380);
      const db = read(), p = me(db), w = byId[wsId];
      check(db, p, w);
      if (stats(db, w).free > 0) throw new Error(`A seat just opened in ${w.title}. Reserve it instead.`);
      const b = addBooking(db, w.id, p.code, 'waitlist');
      write(db); emit();
      return withPos(db, b);
    },
    async cancel(wsId) {
      // BACKEND: DELETE /api/bookings/:workshop. A freed seat goes to the first person on the waitlist.
      await wait(380);
      const db = read(), p = me(db), w = byId[wsId];
      if (!p) throw new Error('Your session ended. Sign in again.');
      const b = activeFor(db, p.code, wsId);
      if (!b) throw new Error('You don’t hold this workshop any more. Reload to see your week.');
      if (b.status === 'in') throw new Error('You’ve already checked in to this one.');
      const wasSeat = b.status === 'reserved';
      b.status = 'cancelled';
      b.cancelledAt = now();
      const promoted = wasSeat ? promote(db, wsId, 1) : 0;
      write(db); emit();
      return { title: w.title, wasSeat, promoted };
    },
    async swap(fromWs, toWs) {
      // BACKEND: POST /api/bookings/swap { from, to }, as one transaction, so the
      //   old seat is only given up if the new one is really free.
      await wait(450);
      const db = read(), p = me(db), to = byId[toWs], from = activeFor(db, p && p.code, fromWs);
      if (!from || from.status === 'in') throw new Error('That seat can’t be swapped. Reload to see your week.');
      check(db, p, to, fromWs);
      if (stats(db, to).free <= 0) throw new Error(`${to.title} just filled up, so your seat in ${byId[fromWs].title} is unchanged.`);
      const wasSeat = from.status === 'reserved';
      from.status = 'cancelled';
      from.cancelledAt = now();
      if (wasSeat) promote(db, fromWs, 1);
      const b = addBooking(db, to.id, p.code, 'reserved');
      write(db); emit();
      return withPos(db, b);
    },

    /* ---------- Door check-in ----------
       BACKEND: every /api/door/* route needs a staff account with the "door"
       role. Rate-limit scans so pass codes can't be brute-forced. */
    async scan(raw, wsId) {
      // BACKEND: POST /api/door/scan { code, workshop }
      //   A reserved seat checks in straight away. Anything else comes back with
      //   an outcome the volunteer acts on: already, waitlist, released or none.
      await wait(320);
      const code = normCode(raw);
      if (!code) throw new Error('A pass code has 8 characters, like K7Q2-M9TX.');
      const db = read(), p = db.passes[code], w = byId[wsId];
      if (!p) throw new Error(`No pass uses ${code}. Ask them to open My pass on the workshop site and scan that.`);
      const b = latestFor(db, code, wsId);
      let outcome = 'none';
      if (b && b.status === 'reserved') {
        b.status = 'in';
        b.inAt = now();
        logDoor(db, w, p, 'in');
        outcome = 'in';
        write(db); emit();
      } else if (b && b.status === 'in') outcome = 'already';
      else if (b && b.status === 'waitlist') outcome = 'waitlist';
      else if (b && b.status === 'released') outcome = 'released';
      // Helpful when someone is at the wrong door: their seat at this time elsewhere
      const elsewhere = db.bookings
        .filter(x => x.pass === code && x.ws !== wsId && (x.status === 'reserved' || x.status === 'in') && overlaps(byId[x.ws], w))
        .map(x => byId[x.ws])[0] || null;
      return { outcome, pass: clone(p), booking: b ? withPos(db, b) : null, stats: stats(db, w), elsewhere: clone(elsewhere) };
    },
    async admit(code, wsId) {
      // BACKEND: POST /api/door/admit { code, workshop }
      //   Gives a free seat to someone at the door: waitlisted people first, then walk-ins.
      await wait(350);
      const db = read(), p = db.passes[code], w = byId[wsId];
      if (!p) throw new Error('That pass no longer exists.');
      if (stats(db, w).free <= 0) throw new Error(`No seats are free. Release the no-shows ${RELEASE_AFTER_MIN} minutes after the start, then admit.`);
      let b = latestFor(db, code, wsId);
      if (b && (b.status === 'in' || b.status === 'reserved')) throw new Error('They already have a seat. Scan the pass again.');
      if (!b || b.status === 'cancelled') b = addBooking(db, wsId, code, 'in');
      b.status = 'in';
      b.inAt = now();
      b.walkin = true;
      logDoor(db, w, p, 'walkin');
      write(db); emit();
      return { pass: clone(p), booking: withPos(db, b), stats: stats(db, w) };
    },
    async undoCheckIn(code, wsId) {
      // BACKEND: POST /api/door/undo { code, workshop } (for a scan at the wrong door)
      await wait(250);
      const db = read(), p = db.passes[code], w = byId[wsId], b = latestFor(db, code, wsId);
      if (!b || b.status !== 'in') throw new Error('There’s no check-in to undo.');
      if (b.walkin) b.status = 'cancelled'; else { b.status = 'reserved'; b.inAt = null; }
      logDoor(db, w, p, 'undo');
      write(db); emit();
      return { stats: stats(db, w) };
    },
    async releaseNoShows(wsId) {
      // BACKEND: POST /api/door/release { workshop }
      //   Only allowed RELEASE_AFTER_MIN minutes after the start. Seats reserved
      //   but not scanned in become free for the waitlist and walk-ins at the door.
      await wait(400);
      const db = read(), w = byId[wsId], ex = db.extra[wsId];
      let released = ex.booked - ex.checked;
      ex.booked = ex.checked;
      db.bookings.filter(b => b.ws === wsId && b.status === 'reserved').forEach(b => { b.status = 'released'; b.releasedAt = now(); released++; });
      db.log.push({ at: now(), ws: wsId, code: null, name: null, kind: 'release', n: released });
      write(db); emit();
      return { released, stats: stats(db, w) };
    },
    async doorLog(wsId) {
      // BACKEND: GET /api/door/log?workshop=
      await wait(60);
      return clone(read().log.filter(l => l.ws === wsId).reverse());
    },

    /* ---------- Organiser panel ----------
       BACKEND: every /api/admin/* route needs a staff account with the
       "organiser" role. */
    async attendees(wsId) {
      // BACKEND: GET /api/admin/workshops/:id/attendees
      await wait(120);
      const db = read(), w = byId[wsId];
      const list = db.bookings.filter(b => b.ws === wsId && b.status !== 'cancelled').sort(byTime)
        .map(b => Object.assign(withPos(db, b), { person: clone(db.passes[b.pass]) }));
      const ex = db.extra[wsId];
      return { list, unnamed: { booked: ex.booked, checked: ex.checked, wait: ex.wait }, stats: stats(db, w) };
    },
    async setCapacity(wsId, cap) {
      // BACKEND: PATCH /api/admin/workshops/:id { capacity }. Extra seats go to the waitlist first.
      await wait(350);
      const db = read(), w = byId[wsId], n = Math.round(Number(cap));
      const s = stats(db, w);
      if (!Number.isFinite(n) || n < 1) throw new Error('Capacity has to be at least 1.');
      if (n < s.booked) throw new Error(`${s.booked} people already hold seats, so capacity can’t go below ${s.booked}.`);
      db.cap[wsId] = n;
      const promoted = promote(db, wsId, stats(db, w).free);
      write(db); emit();
      return { promoted, stats: stats(db, w) };
    },

    /* Prototype only: restore the sample data but keep the signed-in pass. */
    resetDemo() {
      const db = read(), p = me(db);
      const fresh = seed(db.session);
      if (p && !fresh.passes[p.code]) fresh.passes[p.code] = p;
      write(fresh);
      emit();
    }
  };
})();
