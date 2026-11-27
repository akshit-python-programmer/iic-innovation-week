# InnoHack ’27 Bingo Constraint

Each team draws one random constraint from a 5 × 5 Bingo card. The draw locks to the team, with no redraws. Building that constraint into the project and showing it at review is worth **10% of the final marks**.

| Page | Who | File |
| --- | --- | --- |
| Draw your square | Teams | `index.html` |
| Bingo board: live counts, team list, open/close draws, reset, CSV export | Organizers | `board.html` |

## How the draw stays fair

- **One draw per team.** The draw is stored under the team (account in Firebase mode, team name in demo mode). A second draw returns the first one.
- **Nobody picks the square.** The square is the millisecond the draw was recorded, `% 24`. In Firebase mode the rules only accept the server's own clock (`serverTimestamp`), so a team can't choose a time, and network jitter alone covers many 24 ms cycles.
- **Organizers control timing.** Draws stay closed until a moderator presses **Open draws** on the board, for example right after problem statements are released.
- **Resets are moderator-only** and meant for genuine mistakes.

## Edit the squares and the score

Everything lives in [`js/constraints.js`](js/constraints.js): 24 squares (title, rule, “Show it” proof) and the rubric (`RUBRIC.weight` = 10%, levels 10 / 5 / 0).

> ⚠ Don't reorder, add or remove squares once draws open. A team's square is worked out from its draw time, so changing the order changes every team's constraint. Fixing wording is fine.

## Two modes

- **Demo** (now): draws are saved in this browser's `localStorage` and anyone can type any team name. Use it to try the flow or run a small event on one kiosk laptop. Sample teams appear on the board, and **Reset demo data** in the footer clears everything.
- **Firebase**: fill in [`js/firebase-config.js`](js/firebase-config.js). Teams sign in with their team account, and the lock is enforced by [`firestore.rules`](firestore.rules).

## Connect Firebase

The quickest route is the **same Firebase project as the Parts Counter**, so teams use the accounts they already have (`users/{uid}` with `username`, `team`, `role`).

1. Copy the config values from `parts-counter/js/firebase-config.js` into `bingo/js/firebase-config.js`.
2. A project has **one** rules file. Paste the two blocks marked `BINGO` from [`firestore.rules`](firestore.rules) into `parts-counter/firestore.rules`, then publish: Firestore → Rules → Publish, or `firebase deploy --only firestore:rules`.
3. Add your Pages domain under Authentication → Settings → Authorized domains.
4. Sign in to `board.html` with a **moderator** account and press **Open draws** when it's time.

With a separate project, follow steps 1 to 6 of `parts-counter/FIREBASE.md` (Email/Password sign-in, Firestore, team accounts via `tools/create-users.js`), then deploy this folder's `firestore.rules` as-is.

| Path | Holds | Written by |
| --- | --- | --- |
| `users/{uid}` | `username`, `team`, `role` (`team`, `moderator`, `counter`) | Organizers |
| `bingo/{uid}` | `team`, `drawnAt` (server time) | The team, once. Moderators can delete. |
| `meta/bingo` | `open: true/false` (missing = closed) | Moderators |

Moderators and counter staff can view the board. Only moderators can open or close draws and reset a team.

## Run locally

```bash
python -m http.server 5325 --directory bingo
```

Then open <http://localhost:5325>. Plain HTML, CSS and JavaScript; no build step. Host it on GitHub Pages like the Parts Counter.
