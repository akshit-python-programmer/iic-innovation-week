# Workshop pass: design notes

Same neobrutalist system as the InnoHack ’27 Parts counter, so the IIC sites read as one family. The vernacular changes from the electronics bench to the event week itself.

| Token | Value | Use |
| --- | --- | --- |
| Ink | `#1B1A33` | Every border, every hard shadow, all text |
| Paper | `#ECEDF3` + dot grid | Page background (workbook paper) |
| Amber | `#F5A623` | Primary actions, the pass, seat meters |
| Indigo | `#2B2E83` | Staff views (door, organiser), focus rings |
| Track tints | lilac, sky, mint, rose, amber | AI and data, Hardware and IoT, Software and cloud, Design and product, IPR and startups |

- **Type:** Big Shoulders 800–900 for headings and time slots, IBM Plex Sans for everything else, IBM Plex Mono only for the pass code, because people read it aloud and type it.
- **Edges:** 3 px ink borders, flat fills, hard offset shadows (3, 5 or 8 px; bigger means more important). Buttons lift on hover and sink on click.
- **Event vernacular:** dot-grid paper, a timeline-ruler footer, time slots pinned to cards like room labels, a five-day planner in the sidebar, and the pass as a perforated ticket with the QR on its stub.
- **One loud element:** the amber pass. Everything else stays quiet.
- **Placeholders:** dashed amber boxes for content the organisers must supply.

## Pages

### Sign in (`index.html`)

```
[IW’27] Innovation Week ’27, IIC VIT Vellore  (15–19 March 2027)   ┌ Sign in ─────────────────┐
WORKSHOP                                                            │ I study at [VIT|Another] │
PASS        ← giant, amber hard shadow                              │ VIT email [            ] │
[▣][▣][▣][▣][▣][▣]  track tiles                                     │ [   Email me a code    ] │
┌ 1 Get a pass ┬ 2 Reserve ┬ 3 Scan in ┐                            │ then: 6-digit code       │
└──────────────┴───────────┴───────────┘                            └──────────────────────────┘
```

VIT students use their `@vitstudent.ac.in` address; visiting students use the email they bought the pass with. A 6-digit code replaces passwords, so nobody needs a separate account.

### Workshops (`workshops.html`)

```
Workshops
[search                              ]          ┌ My week ───────── 3 of 6 used ┐
[All week][Mon 15][Tue 16]…                     │    Mon Tue Wed Thu Fri        │
[All tracks][AI and data][Hardware]…            │  9 ▇▇                         │
☐ Only workshops with seats left                │ 12     ▨▨  (waitlist hatched) │
                                                │  3 ▇▇  ▇▇                     │
Monday 15 March (Day 1)                         │ Mon 10 am Arduino from zero ✕ │
┌──────────────┐┌──────────────┐                │ [   ⌗ Show my pass   ]        │
│[10 am–1 pm] 💻││[10 am–12:30] │                └───────────────────────────────┘
│    (art)     ││    (art)     │    sticky; on phones a bar at the bottom
│Arduino from… ││Building with…│
│▇▇▇▇▇░░ 11 left││██████ Full,15│
│[✓ Reserved  Cancel]│[Clashes with…]│
└──────────────┘└──────────────┘
```

Reserving is instant, with no cart, because seats are scarce. Each card shows one action that fits the situation: Reserve seat, Join the waitlist, Clashes with X (plus Swap if there’s room), the pass limit, or what you already hold. Cancelling asks first, in the card, because a released seat goes to the waitlist immediately.

### My pass (`pass.html`)

```
╔═══════════════════════════════════════════════╦═══════════╗
║ Innovation Week ’27       15–19 March 2027    ┆ ┌───────┐ ║
║ Universal workshop pass                       ┆ │  QR   │ ║
║ AARAV MEHTA   ← huge                          ┆ └───────┘ ║
║ College   Pass type   Pass code  [Copy code]  ┆ Scan at   ║
║ Valid for every workshop you reserve…         ┆ the door  ║
╚═══════════════════════════════════════════════╩═══════════╝
Your workshops                       [Add to calendar] [Browse]
Monday 15 March
┌10 am ──┬ Arduino from zero  MGB Lab 2  💻 ───── (Seat reserved) [Cancel]┐
```

On a phone the QR stub moves to the top, at full width, because this is the screen people hold up at the door. Visiting students also see where they’re staying on campus.

### Door check-in (`door.html`, staff)

```
(indigo bar: Staff [Door check-in] Organiser panel)
Workshop at this door [Mon 10 am · Arduino from zero ▾]       ┌ No-shows ─────────┐
┌ Arduino from zero · MGB Lab 2 ─────────────────────────┐    │ Not in yet │ Free │
│ ▇▇▇▇▇▇▇▇░░░  24 in · 49 of 60 taken · 11 free · 0 wait │    │ [Release no-shows]│
└────────────────────────────────────────────────────────┘    └───────────────────┘
[ X X X X - X X X X ]  [✓ Check in]                           ┌ At this door ─────┐
📷 Scan with this device’s camera                             │ 8:47 Checked in…  │
┌ ✓ Checked in ──────────────────────────────┐                └───────────────────┘
│ Aarav Mehta (VIT student) VIT Vellore K7Q2…│
│ [Undo]                                     │
└────────────────────────────────────────────┘
```

Built for a line of people. A handheld scanner types the code and presses Enter; the phone camera works too. A reserved seat checks in and the field clears for the next scan. Every other outcome says what to do: already in, waitlist position, seat released, no seat, or wrong door with the room they actually booked.

### Organiser panel (`admin.html`, staff)

Week totals (seats reserved, full workshops, waitlists, check-ins), then every workshop with its seat meter. Picking one shows its numbers, a capacity editor (extra seats go to the waitlist first), the attendee table, a CSV download for the speaker and a link to door check-in for that room.

## Quality notes

- Responsive down to 375 px with no horizontal scroll.
- Visible keyboard focus everywhere; focus moves to the right control after every action. Errors use `role="alert"`, and seat changes are announced in live regions.
- Pages update live when another tab changes seats (a door scan shows up on My pass).
- `prefers-reduced-motion` turns off the button press, the card flash and the ticket entrance.
- All user text is escaped before it is rendered. CSV cells are quoted and protected against formula injection.
