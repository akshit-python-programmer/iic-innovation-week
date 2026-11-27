/* Creates (or updates) team and staff accounts from a CSV.

   Usage:
     npm install firebase-admin
     node tools/create-users.js tools/teams.csv path/to/service-account.json

   CSV columns: username,team,password,role   (role: team | moderator | counter)
   Get the service-account key from Firebase console → Project settings →
   Service accounts → Generate new private key. Never commit that file.

   Each row becomes a Firebase Authentication user <username>@<USERNAME_DOMAIN>
   plus a users/{uid} profile that firestore.rules reads for the role. */
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

const [csvPath, keyPath] = process.argv.slice(2);
if (!csvPath || !keyPath) {
  console.error('Usage: node tools/create-users.js teams.csv service-account.json');
  process.exit(1);
}
const DOMAIN = process.env.USERNAME_DOMAIN || 'innohack.team'; // must match IH_SETTINGS.usernameDomain

admin.initializeApp({ credential: admin.credential.cert(require(path.resolve(keyPath))) });

const rows = fs.readFileSync(csvPath, 'utf8').trim().split(/\r?\n/).slice(1)
  .filter(line => line.trim())
  .map(line => line.split(',').map(s => s.trim()));

(async () => {
  for (const [username, team, password, role = 'team'] of rows) {
    if (!['team', 'moderator', 'counter'].includes(role)) throw new Error(`Unknown role "${role}" for ${username}`);
    const email = `${username.toLowerCase()}@${DOMAIN}`;
    let user;
    try {
      user = await admin.auth().getUserByEmail(email);
      await admin.auth().updateUser(user.uid, { password, displayName: team });
    } catch (e) {
      if (e.code !== 'auth/user-not-found') throw e;
      user = await admin.auth().createUser({ email, password, displayName: team });
    }
    await admin.firestore().doc(`users/${user.uid}`).set({ username: username.toLowerCase(), team, role });
    console.log(`${role.padEnd(9)} ${username.padEnd(24)} ${team}`);
  }
  console.log(`Done: ${rows.length} accounts.`);
})().catch(e => { console.error(e.message); process.exit(1); });
