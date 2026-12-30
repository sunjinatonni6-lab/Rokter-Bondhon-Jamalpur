/**
 * Firebase client configuration.
 *
 * Replace the placeholder values with the configuration from your Firebase
 * project. Firebase web configuration is public; never place Admin SDK
 * credentials or service-account private keys in this file.
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const firebaseConfig = {

  apiKey: "AIzaSyCIDw1U3l-D2BGJ9a37WsUvX2TdsMAWF-k",

  authDomain: "rokter-bondhon-jamalpur.firebaseapp.com",

  projectId: "rokter-bondhon-jamalpur",

  storageBucket: "rokter-bondhon-jamalpur.firebasestorage.app",

  messagingSenderId: "498558663607",

  appId: "1:498558663607:web:766a12d0ddbb4d323bc632",

  measurementId: "G-Z3XH963P4M"

};

/** Indicates whether the project-specific Firebase settings are configured. */
export const firebaseConfigured = !Object.values(firebaseConfig).some((value) =>
  String(value).startsWith('YOUR_'),
);

const firebaseApp = initializeApp(firebaseConfig);

export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
