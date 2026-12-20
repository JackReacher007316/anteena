// Public Firebase Web configuration and App Check site key only. These are browser-visible client values,
// not Gemini API secrets. Never place a service-account credential or OAuth client secret here.
window.ANTEENA_AI_CONFIG = Object.freeze({
  // Set this to the deployed Cloudflare Worker URL ending in /api/vision. This is public.
  sharedVisionEndpoint: "",
  firebase: Object.freeze({
    apiKey: "YOUR_FIREBASE_WEB_API_KEY",
    authDomain: "anteena-6860b.firebaseapp.com",
    projectId: "anteena-6860b",
    storageBucket: "anteena-6860b.firebasestorage.app",
    messagingSenderId: "931271770915",
    appId: "YOUR_FIREBASE_WEB_APP_ID",
    // Get this site key from Firebase Console > App Check > Web app (reCAPTCHA v3).
    appCheckSiteKey: "YOUR_RECAPTCHA_V3_SITE_KEY",
  }),
  model: "gemini-3.5-flash-lite",
});
