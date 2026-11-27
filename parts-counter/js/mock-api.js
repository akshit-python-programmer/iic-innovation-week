/* ============================================================================
   InnoHack ’27 Parts counter: mock API
   ----------------------------------------------------------------------------
   Front-end only. Every method below fakes a server call and returns the data
   shape a real backend would, so the pages already await Promises.

   To integrate the backend, replace each method body with a fetch() to the
   endpoint named in its "BACKEND:" comment. Search the project for "BACKEND:"
   to find every integration point, including the ones in the page scripts.

   State lives in localStorage (KEY below) so the whole flow can be clicked
   through in one browser: request → AI check → moderator → counter → return.
   Open the moderator panel in a second tab and new requests appear live.
   ============================================================================ */
(() => {
  'use strict';

  const KEY = 'ih27-parts-v1';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no O, 0, I or 1: easy to read aloud

  const CATEGORIES = [
    { id: 'leds', name: 'LEDs and wiring', drawer: 'A' },
    { id: 'ics', name: 'ICs', drawer: 'B' },
    { id: 'boards', name: 'Boards and sensors', drawer: 'C' },
    { id: 'power', name: 'Motors and power', drawer: 'D' },
    { id: 'passives', name: 'Passives and inputs', drawer: 'E' }
  ];

  // BACKEND: GET /api/components → the same fields, with live stock counts.
  // "returnable" items are lent out and must come back with the same pickup code.
  const CATALOG = [
    { id: 'led5', cat: 'leds', bin: 'A1', art: 'led', name: '5 mm LEDs', spec: 'Red, green and yellow. Pack of 10.', limit: 3, stock: 120 },
    { id: 'rgbled', cat: 'leds', bin: 'A2', art: 'rgb', name: 'RGB LED', spec: 'Common cathode, 5 mm diffused.', limit: 4, stock: 60 },
    { id: 'jmm', cat: 'leds', bin: 'A3', art: 'wire', name: 'Jumper wires, male to male', spec: '40 wires, 20 cm long.', limit: 2, stock: 80 },
    { id: 'jmf', cat: 'leds', bin: 'A4', art: 'wire2', name: 'Jumper wires, male to female', spec: '40 wires, 20 cm long.', limit: 2, stock: 74 },
    { id: 'bb', cat: 'leds', bin: 'A5', art: 'breadboard', name: 'Breadboard', spec: '830 tie points with power rails.', limit: 2, stock: 66 },

    { id: 'ne555', cat: 'ics', bin: 'B1', art: 'ic8', name: 'NE555 timer', spec: 'Astable and monostable timing. DIP-8.', limit: 4, stock: 90 },
    { id: 'lm358', cat: 'ics', bin: 'B2', art: 'ic8', name: 'LM358 op-amp', spec: 'Dual op-amp for sensors and comparators. DIP-8.', limit: 4, stock: 58 },
    { id: 'l293d', cat: 'ics', bin: 'B3', art: 'ic16', name: 'L293D motor driver', spec: 'Dual H-bridge, 600 mA per channel. DIP-16.', limit: 2, stock: 40 },
    { id: 'hc595', cat: 'ics', bin: 'B4', art: 'ic16', name: '74HC595 shift register', spec: '8-bit serial in, parallel out. DIP-16.', limit: 3, stock: 50 },
    { id: 'uln2003', cat: 'ics', bin: 'B5', art: 'ic16', name: 'ULN2003 driver', spec: 'Seven Darlington pairs for steppers and relays.', limit: 2, stock: 35 },
    { id: 'lm7805', cat: 'ics', bin: 'B6', art: 'to220', name: 'LM7805 regulator', spec: '5 V at up to 1.5 A. TO-220.', limit: 2, stock: 45 },

    { id: 'uno', cat: 'boards', bin: 'C1', art: 'uno', name: 'Arduino Uno R3', spec: 'ATmega328P, with USB cable.', limit: 1, stock: 24, returnable: true },
    { id: 'esp32', cat: 'boards', bin: 'C2', art: 'esp32', name: 'ESP32 DevKit V1', spec: 'Wi-Fi and Bluetooth, 30 pins, with USB cable.', limit: 1, stock: 8, returnable: true },
    { id: 'hcsr04', cat: 'boards', bin: 'C3', art: 'ultrasonic', name: 'HC-SR04 ultrasonic sensor', spec: 'Measures 2 cm to 4 m.', limit: 2, stock: 30, returnable: true },
    { id: 'dht11', cat: 'boards', bin: 'C4', art: 'dht', name: 'DHT11 sensor', spec: 'Temperature and humidity, one data pin.', limit: 2, stock: 28 },
    { id: 'ir', cat: 'boards', bin: 'C5', art: 'irsensor', name: 'IR obstacle sensor', spec: 'Adjustable range, digital output.', limit: 3, stock: 40 },

    { id: 'sg90', cat: 'power', bin: 'D1', art: 'servo', name: 'SG90 micro servo', spec: '180° sweep, 1.8 kg·cm torque.', limit: 2, stock: 36, returnable: true },
    { id: 'tt', cat: 'power', bin: 'D2', art: 'motor', name: 'TT gear motor', spec: '3 to 6 V, 1:48 gearbox, with wheel.', limit: 2, stock: 0 },
    { id: 'relay', cat: 'power', bin: 'D3', art: 'relay', name: '5 V relay module', spec: 'One channel, switches up to 10 A.', limit: 2, stock: 32 },
    { id: 'bat9', cat: 'power', bin: 'D4', art: 'battery', name: '9 V battery and snap', spec: 'Snap lead ends in a barrel jack.', limit: 2, stock: 50 },

    { id: 'res', cat: 'passives', bin: 'E1', art: 'resistor', name: 'Resistor kit', spec: '220 Ω to 100 kΩ, 10 values, 100 pieces.', limit: 1, stock: 40 },
    { id: 'caps', cat: 'passives', bin: 'E2', art: 'cap', name: 'Electrolytic capacitors', spec: '1 µF to 470 µF, 20 assorted.', limit: 1, stock: 40 },
    { id: 'btn', cat: 'passives', bin: 'E3', art: 'button', name: 'Push buttons', spec: '6 × 6 mm tactile. Pack of 5.', limit: 2, stock: 60 },
    { id: 'pot', cat: 'passives', bin: 'E4', art: 'pot', name: '10 kΩ potentiometer', spec: 'Linear, fits a breadboard.', limit: 3, stock: 45 }
  ];
  const byId = Object.fromEntries(CATALOG.map(p => [p.id, p]));

  const now = () => new Date().toISOString();
  const ago = min => new Date(Date.now() - min * 60000).toISOString();
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));

  /* ---------- Storage ---------- */
  // Fallback when localStorage is blocked (private windows, previews): keep the
  // state in memory and in window.name, which survives moving between pages in one tab.
  let mem = null;
  function read() {
    try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) { /* fall through */ }
    if (!mem) {
      try { const n = JSON.parse(window.name || 'null'); if (n && n.v === 1 && Array.isArray(n.orders)) mem = n; } catch (e) { /* not ours */ }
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
  const emit = () => window.dispatchEvent(new CustomEvent('ih:change'));
  const find = (db, no) => db.orders.find(o => o.no === Number(no));

  /* ---------- LLM check (mocked) ----------
     BACKEND: LLM check. Runs on the server straight after a request is stored.
       Send the model: the parts list (names, quantities, team limits, stock),
       the project name and reason, and text extracted from the diagram or
       Tinkercad link. Ask for JSON: { verdict: "pass" | "flag", summary, flags[] }.
       The verdict never approves or rejects anything on its own. It only sorts
       and annotates the moderator queue. This mock fakes it with simple rules. */
  function mockLlmCheck(o) {
    const flags = [];
    o.items.forEach(l => {
      const p = byId[l.id];
      if (p && l.qty > p.limit) flags.push(`Asks for ${l.qty} × ${p.name}. The team limit is ${p.limit}.`);
    });
    const boards = o.items.filter(l => l.id === 'uno' || l.id === 'esp32').reduce((n, l) => n + l.qty, 0);
    if (boards > 1) flags.push(`Asks for ${boards} microcontroller boards. One board usually runs a single build.`);
    if ((o.reason || '').trim().length < 60) flags.push('The reason is short and doesn’t say what each part does.');
    if (!o.diagram && !o.tinkercad) flags.push('No circuit diagram or Tinkercad link is attached.');
    const copies = (o.prints || []).reduce((n, j) => n + j.copies, 0);
    if (copies > 3) flags.push(`Asks for ${copies} printed copies, which is a lot of printer time.`);
    return {
      verdict: flags.length ? 'flag' : 'pass',
      summary: flags.length
        ? 'Some of this request doesn’t match the description or the team limits.'
        : 'The parts match the described build, and every quantity is within team limits.',
      flags
    };
  }

  /* BACKEND: the server generates the pickup code when a moderator approves.
     It must be unique and unguessable; never accept a code made in the browser.
     8 characters from a 32-character alphabet gives about 10^12 codes. */
  function randomCode() {
    const a = new Uint32Array(8);
    crypto.getRandomValues(a);
    const s = Array.from(a, n => CODE_CHARS[n % CODE_CHARS.length]).join('');
    return s.slice(0, 4) + '-' + s.slice(4);
  }
  function makeCode(db) {
    let code;
    do { code = randomCode(); } while (db.orders.some(o => o.code === code));
    return code;
  }
  function normCode(raw) {
    const s = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4) : null;
  }
  const teamName = u => u.replace(/[-_.]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, c => c.toUpperCase());

  /* ---------- Sample data so the moderator panel and counter aren't empty ---------- */
  function seed(session) {
    const mk = o => Object.assign(o, { createdAt: o.history[0].at, ai: mockLlmCheck(o) });
    const orders = [
      mk({
        no: 137, team: 'Ohm Sweet Ohm', username: 'ohm-sweet-ohm', project: 'Gesture-controlled robot arm',
        reason: 'Two SG90 servos drive the shoulder and elbow. The Uno reads the HC-SR04 to track how far a hand is from the arm and maps that distance to joint angles. The breadboard and jumpers hold the sensor wiring.',
        diagram: { name: 'arm-wiring.png', size: 248311 }, tinkercad: '',
        items: [{ id: 'uno', qty: 1 }, { id: 'sg90', qty: 2 }, { id: 'hcsr04', qty: 1 }, { id: 'bb', qty: 1 }, { id: 'jmm', qty: 1 }],
        prints: [], status: 'collected', code: 'Q7HD-3NPX',
        moderator: { note: 'Approved. Servos are on shelf D.', at: ago(171) },
        history: [{ s: 'submitted', at: ago(182) }, { s: 'ai', at: ago(181) }, { s: 'approved', at: ago(171) }, { s: 'collected', at: ago(150) }]
      }),
      mk({
        no: 138, team: 'Byte Me', username: 'byte-me', project: 'Cold-chain temperature logger',
        reason: 'The ESP32 reads a DHT11 inside a vaccine cool box and posts a reading over Wi-Fi every minute. The LEDs show green, yellow or red for the temperature band. The printed case holds the board and sensor on the lid.',
        diagram: { name: 'logger-schematic.pdf', size: 412004 }, tinkercad: '',
        items: [{ id: 'esp32', qty: 1 }, { id: 'dht11', qty: 1 }, { id: 'led5', qty: 1 }, { id: 'bb', qty: 1 }, { id: 'jmf', qty: 1 }],
        prints: [{ id: 'pj-seed1', file: 'logger-case.stl', size: 1835008, material: 'PETG', colour: 'White', infill: 30, copies: 1, notes: 'Print with the opening facing up.' }],
        status: 'approved', code: 'M4TR-8KZ2',
        moderator: { note: 'Approved. Your case will be on the print shelf at the counter.', at: ago(38) },
        history: [{ s: 'submitted', at: ago(64) }, { s: 'ai', at: ago(63) }, { s: 'approved', at: ago(38) }]
      }),
      mk({
        no: 139, team: 'Pull-Up Resistance', username: 'pull-up-resistance', project: 'Smart bin',
        reason: 'For our smart bin project we need these.',
        diagram: null, tinkercad: '',
        items: [{ id: 'esp32', qty: 1 }, { id: 'uno', qty: 1 }, { id: 'hcsr04', qty: 2 }, { id: 'sg90', qty: 2 }],
        prints: [], status: 'rejected', code: null,
        moderator: { note: 'Pick one board, the ESP32 or the Uno, and add a circuit diagram that shows how the two ultrasonic sensors are used. Then resubmit.', at: ago(30) },
        history: [{ s: 'submitted', at: ago(47) }, { s: 'ai', at: ago(46) }, { s: 'rejected', at: ago(30) }]
      }),
      mk({
        no: 140, team: 'Voltage Vultures', username: 'voltage-vultures', project: 'Line-following robot',
        reason: 'Robot that follows a black line.',
        diagram: null, tinkercad: 'https://www.tinkercad.com/things/line-follower-demo',
        items: [{ id: 'uno', qty: 1 }, { id: 'esp32', qty: 1 }, { id: 'l293d', qty: 2 }, { id: 'ir', qty: 3 }, { id: 'bat9', qty: 2 }],
        prints: [{ id: 'pj-seed2', file: 'chassis-plate.3mf', size: 3407872, material: 'PLA', colour: 'Black', infill: 60, copies: 2, notes: '' }],
        status: 'review', code: null, moderator: null,
        history: [{ s: 'submitted', at: ago(12) }, { s: 'ai', at: ago(12) }]
      }),
      mk({
        no: 141, team: 'Null & Void', username: 'null-and-void', project: 'Plant watering node',
        reason: 'The ESP32 reads soil moisture through the LM358 comparator and switches a small pump through the relay when the soil is dry. The push button forces a watering cycle, and the LEDs show pump and Wi-Fi status.',
        diagram: { name: 'watering-node.png', size: 182344 }, tinkercad: 'https://www.tinkercad.com/things/watering-node',
        items: [{ id: 'esp32', qty: 1 }, { id: 'lm358', qty: 1 }, { id: 'relay', qty: 1 }, { id: 'btn', qty: 1 }, { id: 'led5', qty: 1 }, { id: 'res', qty: 1 }],
        prints: [], status: 'review', code: null, moderator: null,
        history: [{ s: 'submitted', at: ago(4) }, { s: 'ai', at: ago(4) }]
      })
    ];
    return {
      v: 1,
      session,
      cart: { items: {}, prints: [] },
      stock: Object.fromEntries(CATALOG.map(p => [p.id, p.stock])),
      orders,
      nextNo: 142,
      log: [{ at: ago(150), kind: 'release', code: 'Q7HD-3NPX', no: 137, team: 'Ohm Sweet Ohm' }]
    };
  }

  // Shared with js/firebase-api.js so both backends use one catalog and one set of rules.
  window.IH_RULES = { CATALOG, CATEGORIES, CODE_CHARS, llmCheck: mockLlmCheck, randomCode, normCode, teamName };

  window.API = {
    mode: 'demo',
    KEY, CART_KEY: KEY, CODE_CHARS, normCode,
    categories: CATEGORIES,
    catalog: CATALOG,
    guard() { /* demo mode: nothing to watch */ },
    // Calls fn when requests change in another tab (Firebase mode uses live Firestore listeners).
    subscribe(fn) {
      const h = e => { if (e.key === KEY) fn(); };
      window.addEventListener('storage', h);
      return () => window.removeEventListener('storage', h);
    },

    /* ---------- Auth ---------- */
    async login(username, password) {
      // BACKEND: POST /api/auth/login { username, password }
      //   Usernames and passwords are pre-registered per team. The server checks
      //   them, sets an httpOnly session cookie and returns { username, team }.
      //   Return 401 with a plain message for a wrong pair. This mock accepts any
      //   non-empty username and password and derives the team name from it.
      await wait(550);
      const u = String(username || '').trim();
      if (!u || !password) throw new Error('Enter your team username and password.');
      const db = read();
      if (!db.session || db.session.username !== u.toLowerCase()) db.cart = { items: {}, prints: [] }; // a cart belongs to one team
      db.session = { username: u.toLowerCase(), team: teamName(u), since: now() };
      write(db);
      return clone(db.session);
    },
    session() {
      // BACKEND: GET /api/auth/me, or read the session the server rendered into the page.
      return clone(read().session);
    },
    logout() {
      // BACKEND: POST /api/auth/logout
      const db = read();
      db.session = null;
      db.cart = { items: {}, prints: [] };
      write(db);
    },

    /* ---------- Catalog ---------- */
    async getStock() {
      // BACKEND: GET /api/components (stock is part of each row there).
      await wait(120);
      return clone(read().stock);
    },

    /* ---------- Cart: kept in the browser until the request is submitted ----------
       BACKEND: optional. Keep the cart client-side like this, or mirror it to
       /api/cart so it survives switching devices. */
    getCart() { return clone(read().cart); },
    cartCount() {
      const c = read().cart;
      return { parts: Object.values(c.items).reduce((a, b) => a + b, 0), lines: Object.keys(c.items).length, prints: c.prints.length };
    },
    setQty(id, qty) {
      const db = read(), p = byId[id];
      if (!p) return 0;
      const q = Math.max(0, Math.min(p.limit, db.stock[id], qty | 0));
      if (q) db.cart.items[id] = q; else delete db.cart.items[id];
      write(db); emit();
      return q;
    },
    addPrint(job) {
      // BACKEND: upload the model first (POST /api/uploads, multipart/form-data)
      //   and store the returned file id on the job. The prototype keeps only the
      //   file name and size; the file itself is never read.
      const db = read();
      const j = Object.assign({ id: 'pj-' + Date.now().toString(36) }, job);
      db.cart.prints.push(j);
      write(db); emit();
      return clone(j);
    },
    removePrint(id) {
      const db = read();
      db.cart.prints = db.cart.prints.filter(j => j.id !== id);
      write(db); emit();
    },
    restoreToCart(no) {
      // Puts a rejected request back in the cart so the team can edit and resubmit.
      const db = read(), o = find(db, no);
      if (!o) return;
      db.cart = { items: {}, prints: clone(o.prints) };
      o.items.forEach(l => {
        const q = Math.min(l.qty, byId[l.id].limit, db.stock[l.id]);
        if (q > 0) db.cart.items[l.id] = q;
      });
      write(db); emit();
    },

    /* ---------- Requests ---------- */
    async submitOrder(p, onStep = () => {}) {
      // BACKEND: POST /api/orders (multipart/form-data)
      //   Body: diagram file or tinkercadUrl, project, reason, cart lines and
      //   print-job file ids. The server then:
      //     1. stores the files and creates the request with status "submitted";
      //     2. runs the LLM check (see mockLlmCheck above) and saves its verdict;
      //     3. sets status "review" so it appears in the moderator panel.
      //   Respond as soon as step 1 is done and push steps 2 and 3 to the page
      //   (server-sent events or polling GET /api/orders/:no).
      const start = read();
      if (!start.session) throw new Error('Your session ended. Sign in again.');
      if (!Object.keys(start.cart.items).length && !start.cart.prints.length) throw new Error('Your cart is empty.');

      onStep('upload');
      await wait(p.diagram ? 900 : 350);
      onStep('create');
      await wait(650);

      let db = read();
      const order = {
        no: db.nextNo++,
        team: db.session.team, username: db.session.username,
        project: p.project, reason: p.reason,
        diagram: p.diagram || null, tinkercad: p.tinkercad || '',
        items: Object.keys(db.cart.items).map(id => ({ id, qty: db.cart.items[id] })),
        prints: db.cart.prints.slice(),
        status: 'submitted', code: null, ai: null, moderator: null,
        createdAt: now(),
        history: [{ s: 'submitted', at: now() }]
      };
      db.orders.push(order);
      db.cart = { items: {}, prints: [] };
      write(db); emit();

      onStep('ai');
      await wait(1700);
      db = read();
      const o = find(db, order.no);
      o.ai = mockLlmCheck(o);
      o.history.push({ s: 'ai', at: now() });
      o.status = 'review';
      write(db); emit();

      onStep('queue');
      await wait(500);
      return clone(o);
    },
    async myOrders() {
      // BACKEND: GET /api/orders/mine
      await wait(120);
      const db = read();
      if (!db.session) return [];
      return clone(db.orders.filter(o => o.username === db.session.username).sort((a, b) => b.no - a.no));
    },

    /* ---------- Moderator panel ----------
       BACKEND: every /api/admin/* route needs a signed-in staff account with
       the "moderator" role. */
    async listOrders() {
      // BACKEND: GET /api/admin/orders?status=review
      await wait(120);
      return clone(read().orders.slice().sort((a, b) => b.no - a.no));
    },
    async approveOrder(no, note) {
      // BACKEND: POST /api/admin/orders/:no/approve { note }
      //   Server reserves the stock, generates the pickup code (makeCode),
      //   sets status "approved" and notifies the team (email or push).
      await wait(450);
      const db = read(), o = find(db, no);
      if (!o || o.status !== 'review') throw new Error('This request was already decided. Reload to see its status.');
      o.status = 'approved';
      o.code = makeCode(db);
      o.moderator = { note: (note || '').trim(), at: now() };
      o.history.push({ s: 'approved', at: now() });
      o.items.forEach(l => { db.stock[l.id] = Math.max(0, db.stock[l.id] - l.qty); });
      write(db); emit();
      return clone(o);
    },
    async rejectOrder(no, note) {
      // BACKEND: POST /api/admin/orders/:no/reject { note } (note is required)
      await wait(400);
      if (!(note || '').trim()) throw new Error('Add a note so the team knows what to change.');
      const db = read(), o = find(db, no);
      if (!o || o.status !== 'review') throw new Error('This request was already decided. Reload to see its status.');
      o.status = 'rejected';
      o.moderator = { note: note.trim(), at: now() };
      o.history.push({ s: 'rejected', at: now() });
      write(db); emit();
      return clone(o);
    },

    /* ---------- Counter ----------
       BACKEND: every /api/counter/* route needs a staff account with the
       "counter" role. Rate-limit lookups so codes can't be brute-forced. */
    async lookupCode(raw) {
      // BACKEND: GET /api/counter/lookup?code=XXXX-XXXX
      await wait(380);
      const code = normCode(raw);
      if (!code) throw new Error('A pickup code has 8 characters, like M4TR-8KZ2.');
      const o = read().orders.find(x => x.code === code);
      if (!o) throw new Error(`No approved request uses ${code}. Check the code with the team.`);
      return clone(o);
    },
    async markCollected(code) {
      // BACKEND: POST /api/counter/release { code }
      //   Server re-checks status === "approved", sets "collected" and logs who
      //   released it. A code can only be released once.
      await wait(450);
      const db = read(), o = db.orders.find(x => x.code === code);
      if (!o || o.status !== 'approved') throw new Error('This code can’t be released. Look it up again.');
      o.status = 'collected';
      o.history.push({ s: 'collected', at: now() });
      db.log.push({ at: now(), kind: 'release', code, no: o.no, team: o.team });
      write(db); emit();
      return clone(o);
    },
    async markReturned(code) {
      // BACKEND: POST /api/counter/return { code, items }
      //   Server checks status === "collected", returns the lent items to stock
      //   and closes the request. The same pickup code is the return key.
      await wait(450);
      const db = read(), o = db.orders.find(x => x.code === code);
      if (!o || o.status !== 'collected') throw new Error('This code has nothing out on loan.');
      o.status = 'returned';
      o.history.push({ s: 'returned', at: now() });
      o.items.filter(l => byId[l.id].returnable).forEach(l => { db.stock[l.id] += l.qty; });
      db.log.push({ at: now(), kind: 'return', code, no: o.no, team: o.team });
      write(db); emit();
      return clone(o);
    },
    async counterLog() {
      // BACKEND: GET /api/counter/log?since=today
      await wait(100);
      return clone(read().log.slice().reverse());
    },

    /* Prototype only: restore the sample data but keep the signed-in team. */
    resetDemo() {
      write(seed(read().session));
      emit();
    }
  };
})();
