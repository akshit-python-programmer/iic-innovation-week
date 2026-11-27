# InnoHack ’27 Parts counter: front-end prototype

A front-end prototype for ordering hackathon components and 3D prints. Teams sign in, fill a cart, attach a circuit diagram and a reason, and submit. An AI check reads each request, then a moderator approves it and issues a pickup code. The counter person types that code to release the parts, and types it again to take back anything that was lent.

Nothing here talks to a server. `js/mock-api.js` fakes every backend call with Promises and keeps state in `localStorage`, so the whole flow can be clicked through in one browser.

## Run it

```bash
python -m http.server 5321 --directory parts-counter
```

Then open <http://localhost:5321>. Any username and password signs in.

To try the full loop, open the moderator panel in a second tab:

1. Sign in, add parts on **Components**, and optionally add a model on **3D prints**.
2. On **Review and submit**, attach a diagram (or a Tinkercad link), write a reason and submit.
3. In the other tab, approve the request in the **Moderator panel**. The student's **My orders** page updates live and the ticket shows the code.
4. On **Counter**, type the code, tick the pick list and mark it collected. Switch to **Accept a return** and use the same code again.

**Reset demo data** in the footer restores the sample requests.

## Files

```
parts-counter/
  index.html      Login
  catalog.html    Component catalog and cart
  print.html      3D print upload
  checkout.html   Review and submit: diagram/Tinkercad, reason, LLM check progress
  status.html     My orders: progress track and the receipt token
  admin.html      Moderator panel
  counter.html    Counter verification: release and returns
  css/style.css   All styling (tokens at the top)
  js/mock-api.js  Demo backend. Every integration point is marked BACKEND:
  js/firebase-api.js     Firebase backend (Auth + Firestore), same methods
  js/firebase-config.js  Firebase keys; empty = demo mode (see FIREBASE.md)
  firestore.rules, storage.rules, tools/create-users.js
  js/app.js       Shared UI: app bars, footer, toasts, status helpers, part illustrations
  js/*.js         One script per page
```

## Visual system

Neobrutalism grounded in two places: the InnoHack ’27 brand (ink, amber, indigo, Big Shoulders, IBM Plex Sans) and the electronics bench itself.

| Token | Value | Use |
|---|---|---|
| Ink | `#1B1A33` | Every border, every hard shadow, all text |
| Breadboard | `#ECEDF3` + square hole pattern | Page background |
| Amber | `#F5A623` | Primary actions, the issued ticket |
| Indigo | `#2B2E83` | Staff views (moderator, counter), focus rings |
| Rail red / blue | `#D93A2B` / `#2B59C3` | Footer power rail, errors |
| Drawer tints | amber, lilac, sky, mint, rose | One per parts drawer (A–E) |

- **Type:** Big Shoulders 800–900 for headings (condensed, signage-like). IBM Plex Sans for everything else. IBM Plex Mono appears only in the pickup code, because people read it aloud and type it.
- **Edges:** 3 px ink borders, flat fills, hard offset shadows (3 px, 5 px or 8 px; bigger means more important). Panels have square corners; controls get a 6 px radius; chips are pills.
- **Press:** buttons lift 1 px on hover and sink into their shadow on click.
- **Bench vernacular:** breadboard background, power-rail footer, "Bin B3" labels on parts, drawer letters on sections, and a perforated claim ticket for the code.
- **One loud element:** the amber pickup ticket. Everything else stays quiet.
- **Placeholders:** dashed amber boxes, as in the other InnoHack ’27 drafts, mark content the backend or organizers must supply: `[Unique Token Code]`, `[counter location]`, `[help desk location]`, `[return deadline]`, `[print-time limit]`, `[queue estimate]`, `[LLM model]`.

## Pages

### 1. Login (`index.html`)

```
┌──────────────────────────────────────┬────────────────────────┐
│ [IH’27] InnoHack ’27, IIC VIT Vellore│ ┌────────────────────┐ │
│                                      │ │ Sign in            │ │
│ PARTS                                │ │ Team username [  ] │ │
│ COUNTER   ← giant, amber hard shadow │ │ Password   [  ][👁]│ │
│ [▣][▣][▣][▣][▣][▣]  parts tray       │ │ [    Sign in     ] │ │
│ Request components and 3D prints…    │ │ ⚠ prototype note   │ │
│ ┌──────────┬──────────┬──────────┐   │ │ Lost login? help…  │ │
│ │1 Request │2 Approval│3 Collect │   │ └────────────────────┘ │
│ └──────────┴──────────┴──────────┘   │                        │
└──────────────────────────────────────┴────────────────────────┘
```

The title is set huge with an amber offset shadow. Six tiles of illustrated parts sit under it. The three-step strip explains the whole flow before sign-in. The card has the deepest shadow on the page.

### 2. Components (`catalog.html`)

```
Components
┌ search ───────────────────────────────┐   ┌ Cart ──────────── 5 parts ┐
[All 24][LEDs and wiring 5][ICs 6]…           │ ▣ 5 mm LEDs     [-]1[+]  │
                                              │ ▣ Arduino Uno ↺ [-]1[+]  │
LEDs and wiring  (Drawer A)                   │ 3D prints                │
┌─────────┐┌─────────┐┌─────────┐             │ ▣ mount.stl ×2      [x]  │
│Bin A1   ││Bin A2   ││Bin A3 ↺ │             │ [  Review and submit  ]  │
│  (art)  ││  (art)  ││  (art)  │             └──────────────────────────┘
│5 mm LEDs││RGB LED  ││…        │   sticky; on phones it becomes a bar
│120 in stock  Limit 3│         │   fixed to the bottom of the screen
│[+ Add to cart]      │         │
└─────────┘└─────────┘└─────────┘
```

Parts are grouped by drawer, and each drawer has its own tint. Every card has an illustrated part, a bin label, stock (red when low), the team limit, and a "Return" badge for lent items. "Add to cart" turns into a stepper that stops at the team limit or the stock left.

### 3. 3D prints (`print.html`)

```
3D prints
┌ Model file ─────────────────────────┐  ┌ Before you upload ┐
│ ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐ │  │ ■ 220×220×250 mm  │
│   (cube) Drop an STL, OBJ or 3MF    │  │ ■ [print-time]…   │
│ └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘ │  └───────────────────┘
│ Material  [● PLA      ][○ PETG    ] │  ┌ Printer queue ────┐ ink panel
│ Colour [Black ▾]   Copies [-] 1 [+] │  │ [queue estimate]  │
│ Infill  [15%|30%|60%]               │  └───────────────────┘
│ Notes [                           ] │  ┌ In your cart ─────┐
│ [+ Add to cart]                     │  │ ▣ mount.stl  [x]  │
└─────────────────────────────────────┘  └───────────────────┘
```

Print jobs use the same workflow as parts: they go into the same cart and are approved with the request.

### 4. Review and submit (`checkout.html`)

```
Review and submit
┌ [1] Your parts ───────────────────┐   ┌ Summary ────────────┐
│ ▣ NE555 timer  Bin B1  [-]2[+] [x]│   │ Parts            5  │
│ ▣ mount.stl    PETG    ×2      [x]│   │ 3D print jobs    1  │
├ [2] Circuit diagram ──────────────┤   │ To return        3  │
│ ┌ ─ drop a diagram ─ ┐            │   │ ☐ We'll return…     │
│ ──────── or ────────               │   │ [✓ Submit request] │
│ Tinkercad link [https://…       ] │   └─────────────────────┘
├ [3] What you're building ─────────┤
│ Project name [                  ] │
│ Why do you need these parts?      │
│ [                               ] │ 0 / 600
└───────────────────────────────────┘
```

The numbered steps are a real sequence. A diagram file or a Tinkercad link is required, along with a reason of at least 40 characters. The return checkbox only appears when the cart has lent items. Submitting opens a dialog that ticks through upload, request creation, the AI check and the moderator queue, then shows the AI verdict and any flags.

### 5. My orders and the receipt token (`status.html`)

```
┌ #0142 ┐   Request #0142                        (Ready to collect)
│ …     │   ┌─────────┬─────────┬─────────┬─────────┬─────────┬─────────┐
└───────┘   │✓Submitted│✓AI check│✓Review │4 Ready  │5 Collect│6 Return │
            └─────────┴─────────┴─────────┴─────────┴─────────┴─────────┘
            ╔════════════════════════════════════════╦══════════╗
            ║ InnoHack ’27 Parts counter             ┆ Request  ║
            ║ Pickup code                            ┆ #0142    ║
            ║ AV26-BAAG   ← mono, huge               ┆ Parts 5  ║
            ║ Team…   Approved…        [Copy code]   ┆ Prints 1 ║
            ║ Show this code at [counter location]…  ┆ Borrowed ║
            ╚════════════════════════════════════════╩══════════╝
                                    perforation with punched notches
            ┌ Parts ───────────┐ ┌ Review notes ─────────────────┐
```

The ticket has four states:

- **Waiting:** a white, hatched ticket stamped "Not issued yet". The code slot shows the `[Unique Token Code]` placeholder.
- **Approved:** amber, with the code and a copy button.
- **Collected:** stamped "Collected", with a reminder to return lent items using the same code.
- **Returned:** grey, with the code struck through.

A rejected request shows the moderator's note and an "Edit and resubmit" button, which puts the parts back in the cart. The page listens for changes, so an approval in another tab animates the ticket in and shows a toast.

### 6. Moderator panel (`admin.html`)

```
(indigo app bar: Staff  [Moderator panel] Counter)
┌ Queue ───────────────┐  ┌ Request #0140, submitted 14 min ago ──────────┐
│[Needs review 2][…]   │  │ Voltage Vultures                (Waiting)     │
│┌#0140 ──── 14 min┐   │  ├───────────────────────────────────────────────┤
││Voltage Vultures │   │  │ (✦) AI check: needs a closer look             │
││⚑ AI flagged     │   │  │     ⚠ 2 microcontroller boards…               │
│└─────────────────┘   │  ├ Why they need it ─────────────────────────────┤
│┌#0141 ───────────┐   │  ├ Parts table: Bin, Asked, Team limit, Stock    │
│└─────────────────┘   │  ├ 3D prints table                               │
└──────────────────────┘  ├ Note to the team [                          ] │
                          │                 [x Reject] [✓ Approve, issue] │
                          └───────────────────────────────────────────────┘
```

The indigo bar marks staff-only views. The review queue is first come, first served, and flagged requests carry a chip. The AI verdict sits on top in amber (flagged) or mint (passed), with a reminder that it only sorts the queue. Rows that go over the team limit or the stock left turn red. Rejecting requires a note. Approving issues the code and moves on to the next request.

### 7. Counter (`counter.html`)

```
Counter
┌──────────────────────────────────────────────┐  ┌ Today at this counter ┐
│ [Release parts | Accept a return]            │  │ 2:06 pm  Released…    │
│ Pickup code                                  │  │          #0142 AV26…  │
│ [ X X X X - X X X X ]   [🔍 Look up]          │  └───────────────────────┘
│ ┌ Byte Me ───────────── (Ready to collect) ┐ │
│ │ ☐ [A1] 5 mm LEDs                     × 1 │ │
│ │ ☐ [C2] ESP32 DevKit  (lent)          × 1 │ │
│ │ ☐ [Print] logger-case.stl            × 1 │ │
│ │ 0 of 5 ticked        [✓ Mark as collected]│ │
│ └──────────────────────────────────────────┘ │
└──────────────────────────────────────────────┘
```

This page is built for a person at a desk with a queue. The code field is huge, uppercases what you type, inserts the dash and drops characters that codes never use. The pick list is sorted by bin, and "Mark as collected" unlocks only when every line is ticked. Return mode lists only lent items. Mistakes get a direct message with a fix, for example "Already collected" with a button that switches to returns.

## Backend integration points

Search for `BACKEND:` in the code. Each one names the endpoint to call.

| Concern | Where | Endpoint (suggested) |
|---|---|---|
| Authentication | `index.html`, `API.login` | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` |
| Catalog and stock | `API.getStock` | `GET /api/components` |
| File uploads | `print.js`, `checkout.js`, `API.addPrint` | `POST /api/uploads` (or multipart with the order) |
| Submit request | `API.submitOrder` | `POST /api/orders` |
| **LLM check** | `mockLlmCheck` in `mock-api.js` | Runs server-side after the order is stored; returns `{verdict, summary, flags[]}` |
| Team's orders and live status | `status.js`, `API.myOrders` | `GET /api/orders/mine`, plus SSE or polling |
| **Moderator approval** | `admin.html`, `API.approveOrder` / `rejectOrder` | `POST /api/admin/orders/:no/approve` and `/reject` (moderator role) |
| **Pickup code generation** | `makeCode` in `mock-api.js` | Server-side only, at approval |
| **Token verification** | `counter.html`, `API.lookupCode` | `GET /api/counter/lookup?code=` (counter role, rate-limited) |
| Release and return | `API.markCollected` / `markReturned` | `POST /api/counter/release`, `POST /api/counter/return` |
| Staff sign-in | `IH.staffBar` in `app.js` | Separate staff accounts with `moderator` and `counter` roles |

## Quality notes

- Responsive down to 375 px with no horizontal scroll. The cart becomes a bottom bar, and the queue and order lists scroll sideways.
- Visible keyboard focus everywhere (indigo ring, amber on indigo). Focus moves to the right place after each action. Errors are announced with `role="alert"`, and status changes use live regions.
- `prefers-reduced-motion` turns off the button press, the ticket entrance and the spinners.
- All user text is escaped before it is rendered.
