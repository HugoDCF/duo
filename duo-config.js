/* DuO : connexion au serveur commun (Firebase, projet duo-app).
   Ces clés ne sont pas secrètes : elles disent seulement où est le serveur.
   L'accès est protégé par les comptes de Hugo et Maxime et par les règles (firestore.rules).
   Mettre null à la place désactive la synchro : l'app marche alors comme avant. */
window.DUO_FIREBASE = {
  firebase: {
    apiKey: 'AIzaSyB7Q6HEcTuBhyykFbz4kCjkCBtrJvKB3cA',
    authDomain: 'duo-app-2466c.firebaseapp.com',
    projectId: 'duo-app-2466c',
    storageBucket: 'duo-app-2466c.firebasestorage.app',
    messagingSenderId: '1026863598881',
    appId: '1:1026863598881:web:5b0e00462b5a9f163e4260'
  }
};
