# Innovation Week ’27 Workshop pass

Seat booking for Innovation Week ’27 workshops (15–19 March 2027), run by IIC VIT Vellore. Every attendee, VIT student or visiting student, has one universal pass. With it they reserve seats in workshops across the week, then scan the pass QR at each door.

A front-end prototype in the same neobrutalist system as the InnoHack ’27 Parts counter. Nothing talks to a server yet: `js/mock-api.js` fakes every backend call with Promises and keeps state in `localStorage`, so the whole flow can be clicked through in one browser.

## Run it

```bash
python -m http.server 5322 --directory workshop-pass
```

Then open <http://localhost:5322>. Any email and any 6-digit code signs in. Use `aarav.mehta2024@vitstudent.ac.in` to see a pass that already has bookings.

To try the full loop:

1. Sign in, then reserve a few workshops on **Workshops**. Try one that clashes, one that’s full (waitlist) and the swap link.
2. Open **My pass**: the QR, your workshops by day, and **Add to calendar**.
3. In a second tab, open **Door check-in** from the footer, keep “Arduino from zero” selected and scan your pass code. Your pass tab updates live.
4. **Organiser panel** shows seats across the week. Raise a full workshop’s capacity and people move up from its waitlist.

**Reset demo data** in the footer restores the sample seats.

## Pages

| Page | Who | File |
| --- | --- | --- |
| Sign in (VIT or another college, emailed code) | Everyone | `index.html` |
| Workshops: the week by day, reserve, waitlist, swap | Pass holders | `workshops.html` |
| My pass: QR ticket, bookings, calendar file | Pass holders | `pass.html` |
| Door check-in: scan passes into one workshop | Door volunteers | `door.html` |
| Organiser panel: fill rates, capacity, attendee CSV | Organisers | `admin.html` |

## Rules the prototype applies

- **One pass, every workshop.** The QR holds `IW27-` and the 8-character pass code (no O, 0, I or 1).
- **Up to 6 workshops per pass**, seats and waitlist places together (`MAX_PER_PASS`). Organisers should confirm this number.
- **No clashes.** You can’t hold two workshops that overlap. When one clashes and has seats, “Swap my seat to this one” moves you in a single step.
- **Full workshops keep a waitlist.** A cancelled seat goes to the next person straight away; so do seats added in the organiser panel.
- **No-shows.** 10 minutes after the start (`RELEASE_AFTER_MIN`), the door volunteer can release seats nobody scanned into, then admit waitlisted people and walk-ins.
- **Wrong door.** Scanning a pass at the wrong room says which room that person actually booked.

## Things organisers need to supply

Dashed amber boxes mark them in the UI: `[pass sales link]`, `[help desk location]`, `[hostel block]`. The schedule in `js/mock-api.js` is a sample: only the Google workshop is confirmed. Replace titles, times, venues and capacities with the real programme.

## Backend integration points

Search for `BACKEND:` in the code. Each one names the endpoint.

| Concern | Where | Endpoint (suggested) |
| --- | --- | --- |
| Sign in with an emailed code | `API.requestCode`, `API.verifyCode` | `POST /api/auth/code`, `POST /api/auth/verify`, `GET /api/auth/me` |
| Schedule and seat counts | `API.listWorkshops` | `GET /api/workshops` |
| My bookings | `API.myBookings` | `GET /api/bookings/mine` |
| **Reserve, waitlist, cancel, swap** | `API.reserve` etc. | `POST /api/bookings`, `DELETE /api/bookings/:id`, `POST /api/bookings/swap`, each in one transaction |
| Waitlist promotion and email | `promote` in `mock-api.js` | Server-side, on cancel and on capacity change |
| **Door scan** | `API.scan`, `admit`, `undoCheckIn`, `releaseNoShows` | `/api/door/*` (door role, rate-limited) |
| Organiser views | `API.attendees`, `setCapacity` | `/api/admin/*` (organiser role) |
| Pass codes | issued at purchase | Never generated in the browser |

The seat check must run inside a database transaction: two people racing for the last seat must never both get it.

## Files

```
workshop-pass/
  index.html, workshops.html, pass.html, door.html, admin.html
  css/style.css      All styling (tokens at the top)
  js/mock-api.js     Demo backend and sample schedule. Every integration point is marked BACKEND:
  js/app.js          Shared UI: app bars, footer, toasts, QR renderer, illustrations
  js/*.js            One script per page
  DESIGN.md          Visual system and page wireframes
```

Plain HTML, CSS and JavaScript; no build step. Two libraries load from CDNs: `qrcode-generator` 1.4.4 (draws the pass QR) and `jsQR` 1.4.0 (camera scanning on browsers without `BarcodeDetector`, loaded only when the camera starts).
