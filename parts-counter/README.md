# InnoHack ’27 Parts Counter

Parts ordering for InnoHack ’27 teams: request components and 3D prints, pass an AI check and a moderator, collect at the counter with a pickup code, return borrowed boards with the same code.

**Live:** https://akshit-python-programmer.github.io/innohack-parts-counter/

| Page | Who | File |
| --- | --- | --- |
| Sign in | Everyone | `index.html` |
| Components, 3D prints, Review and submit, My orders | Teams | `catalog.html`, `print.html`, `checkout.html`, `status.html` |
| Moderator panel | Moderators | `admin.html` |
| Counter | Counter staff | `counter.html` |

## Two modes

- **Demo** (now): sample data in your browser. Any username and password signs in. Staff pages open directly from the footer.
- **Firebase**: fill in `js/firebase-config.js` and follow [FIREBASE.md](FIREBASE.md). Accounts are pre-registered, and roles decide who sees the moderator panel and the counter.

## Run locally

```bash
python -m http.server 5321
```

Design notes and wireframes: [DESIGN.md](DESIGN.md). Plain HTML, CSS and JavaScript; no build step.
