/* ============================================================================
   Firebase settings
   ----------------------------------------------------------------------------
   While apiKey is empty the site runs in DEMO MODE: draws are saved in this
   browser only and anyone can type any team name. Fill these in and the site
   switches to Firebase (Authentication + Firestore) on the next page load.

   Using the same Firebase project as the Parts Counter? Copy the same values
   from parts-counter/js/firebase-config.js: teams then sign in with the
   accounts they already have. See README.md.

   These values are safe to commit: a web API key only identifies the project.
   Access is controlled by firestore.rules.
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
  usernameDomain: 'innohack.team'
};
