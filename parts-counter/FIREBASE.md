# Connect Firebase

The site runs in **demo mode** (sample data in the browser) until `js/firebase-config.js` has an `apiKey`. With the config filled in, it switches to **Firebase Authentication + Cloud Firestore** on the next page load. No page code changes.

## Setup (about 15 minutes)

1. **Create a project**: [console.firebase.google.com](https://console.firebase.google.com) → Add project.
2. **Register a web app**: Project settings → General → Your apps → Web (`</>`). Copy the `firebaseConfig` values into `js/firebase-config.js`.
3. **Turn on sign-in**: Build → Authentication → Get started → Sign-in method → **Email/Password** → Enable. Then Settings → Authorized domains → add `akshit-python-programmer.github.io`.
4. **Create the database**: Build → Firestore Database → Create database → production mode → region `asia-south1` (Mumbai).
5. **Publish the rules**: Firestore → Rules → paste [`firestore.rules`](firestore.rules) → Publish. With the Firebase CLI: `firebase deploy --only firestore:rules`.
6. **Create accounts** (teams and staff), either way:
   - **Script**: copy `tools/teams.example.csv` to `tools/teams.csv`, fill it in (no commas inside names), then
     `npm install firebase-admin` and `node tools/create-users.js tools/teams.csv service-account.json`.
     Get the key from Project settings → Service accounts → Generate new private key. Never commit it.
   - **By hand**: Authentication → Add user (`<username>@innohack.team` + password), copy its **UID**.
     Firestore → collection `users` → document ID = that UID → fields `username`, `team`, `role`.
7. **Push** `js/firebase-config.js`. GitHub Pages redeploys in about a minute.

## Roles and the admin panel

| `role` | Signs in with | Lands on | Can open |
| --- | --- | --- | --- |
| `team` | team username | Components | Student pages |
| `moderator` | staff username | **Moderator panel** (`admin.html`) | Moderator panel + Counter |
| `counter` | staff username | **Counter** (`counter.html`) | Counter |

Staff sign in on the **same login page** as teams. Opening `admin.html` without a moderator account sends you to sign in. Staff can also type a full email address instead of a username.

In demo mode there are no roles: `admin.html` and `counter.html` open directly (footer links).

## Data in Firestore

| Path | Holds | Written by |
| --- | --- | --- |
| `users/{uid}` | `username`, `team`, `role` | Organizers |
| `orders/{no}` | One request: parts, prints, reason, AI check, status, code | Team (create), staff (decide, release, return) |
| `meta/counter` | Next request number | Team, +1 per request |
| `meta/stock` | Live stock per part | Staff |
| `codes/{code}` | Keeps pickup codes unique | Moderator |
| `log/{id}` | Counter releases and returns | Staff |

## Optional

- **File uploads** (diagrams, 3D models): Cloud Storage needs the Blaze plan. Enable Storage, publish [`storage.rules`](storage.rules), set `uploads: true` in `js/firebase-config.js`. Moderators then get clickable files.
- **Real LLM check**: the browser currently stores a rule-based check in `orders/{no}.ai`. Add a Cloud Function on `orders/{no}` create that calls the LLM and overwrites `ai` with `{ verdict: "pass" | "flag", summary, flags[] }`. The pages show whatever is stored.
