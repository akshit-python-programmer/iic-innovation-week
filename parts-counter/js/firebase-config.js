/* ============================================================================
   Firebase settings
   ----------------------------------------------------------------------------
   Paste your web app config from the Firebase console:
   Project settings → General → Your apps → Web app → "SDK setup and configuration" → Config.

   While apiKey is empty the site runs in DEMO MODE: sample data in the
   browser, no sign-in checks. Fill it in and the site switches to Firebase
   (Authentication + Firestore) on the next page load. See FIREBASE.md.

   These values are safe to commit: a web API key only identifies the project.
   Access is controlled by firestore.rules and storage.rules.
   ============================================================================ */
window.FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: ''
};

window.IH_SETTINGS = {
  // A team signs in as "null-and-void"; Firebase Authentication stores it as
  // null-and-void@innohack.team. Staff can also type their full email address.
  usernameDomain: 'innohack.team',

  // true once Cloud Storage is enabled: circuit diagrams and 3D models are then
  // uploaded and the moderator can open them. false keeps only the file name.
  uploads: false
};
