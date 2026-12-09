(() => {
  const $ = id => document.getElementById(id);
  const form = $('auth-form');
  const email = $('email');
  const password = $('password');
  const confirmPassword = $('confirm-password');
  const message = $('auth-message');
  const submit = $('submit-auth');
  const actions = [$('google-signin'), $('github-signin'), submit, $('forgot-password'), $('switch-mode')];
  let auth = null;
  let mode = 'login';

  const showMessage = (text, kind = '') => {
    message.textContent = text;
    message.className = `notice${kind ? ` ${kind}` : ''}`;
  };
  const setBusy = busy => {
    actions.forEach(button => { if (button) button.disabled = busy; });
    submit.querySelector('.spinner').classList.toggle('hidden', !busy);
  };
  const configureMode = () => {
    const creating = mode === 'signup';
    $('form-eyebrow').textContent = creating ? 'GET STARTED' : 'WELCOME BACK';
    $('auth-heading').textContent = creating ? 'Create your account' : 'Sign in to Anteena';
    $('auth-subheading').textContent = creating ? 'Start building your antenna design workspace.' : 'Continue to your antenna design workspace.';
    $('submit-label').textContent = creating ? 'Create account' : 'Sign in';
    $('switch-copy').textContent = creating ? 'Already have an account?' : 'New to Anteena?';
    $('switch-mode').textContent = creating ? 'Sign in' : 'Create an account';
    $('confirm-wrap').classList.toggle('hidden', !creating);
    $('password-hint').classList.toggle('hidden', !creating);
    $('forgot-password').classList.toggle('hidden', creating);
    $('social-buttons').classList.toggle('hidden', creating);
    password.autocomplete = creating ? 'new-password' : 'current-password';
    password.minLength = creating ? 8 : 6;
    confirmPassword.required = creating;
  };
  const humanError = error => ({
    'auth/email-already-in-use': 'An account already exists for this email. Try signing in instead.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/weak-password': 'Choose a stronger password with at least 8 characters.',
    'auth/user-not-found': 'We could not find an account with that email.',
    'auth/wrong-password': 'That password does not match this account.',
    'auth/invalid-credential': 'Email or password is incorrect. Check your details and try again.',
    'auth/popup-closed-by-user': 'The sign-in window was closed before completion.',
    'auth/popup-blocked': 'Your browser blocked the sign-in popup. Allow popups for this site and retry.',
    'auth/account-exists-with-different-credential': 'This email uses a different sign-in method. Try that provider instead.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled for Anteena yet.',
    'auth/unauthorized-domain': 'This website is not authorized in the Firebase project yet.',
    'auth/too-many-requests': 'Too many attempts. Please wait a little while and try again.',
    'auth/network-request-failed': 'Could not reach the sign-in service. Check your connection and retry.',
    'auth/requires-recent-login': 'Please sign in again before signing out.'
  }[error?.code] || 'We could not complete that request. Check the Firebase Authentication setup and try again.');

  $('switch-mode').addEventListener('click', () => {
    mode = mode === 'login' ? 'signup' : 'login';
    confirmPassword.value = '';
    message.classList.add('hidden');
    configureMode();
  });
  $('toggle-password').addEventListener('click', event => {
    const visible = password.type === 'password';
    password.type = visible ? 'text' : 'password';
    event.currentTarget.textContent = visible ? 'Hide' : 'Show';
    event.currentTarget.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} password`);
  });
  $('toggle-confirm').addEventListener('click', event => {
    const visible = confirmPassword.type === 'password';
    confirmPassword.type = visible ? 'text' : 'password';
    event.currentTarget.textContent = visible ? 'Hide' : 'Show';
    event.currentTarget.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} confirmation password`);
  });
  $('forgot-password').addEventListener('click', async () => {
    const address = email.value.trim();
    if (!address) { email.focus(); showMessage('Enter your email address first and we will send a reset link.', 'warning'); return; }
    if (!auth) { showMessage('Password reset is unavailable until the site owner configures Firebase Authentication.', 'warning'); return; }
    setBusy(true);
    try {
      await auth.sendPasswordResetEmail(address);
      showMessage('If an account exists for this address, a password reset email is on its way. Check your inbox and spam folder.', 'success');
    } catch (error) { showMessage(humanError(error), 'error'); }
    finally { setBusy(false); }
  });
  $('google-signin').addEventListener('click', () => providerSignIn('google'));
  $('github-signin').addEventListener('click', () => providerSignIn('github'));
  async function providerSignIn(providerName) {
    if (!auth) { showMessage('Sign-in is not active because Firebase Authentication is not configured for this site.', 'warning'); return; }
    setBusy(true);
    try {
      const provider = providerName === 'google' ? new window.firebase.auth.GoogleAuthProvider() : new window.firebase.auth.GithubAuthProvider();
      await auth.signInWithPopup(provider);
    } catch (error) { showMessage(humanError(error), 'error'); }
    finally { setBusy(false); }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!auth) { showMessage('Sign-in is not active yet. The site owner needs to configure Firebase Authentication.', 'warning'); return; }
    if (mode === 'signup') {
      if (password.value.length < 8) { password.setCustomValidity('Use at least 8 characters.'); password.reportValidity(); password.setCustomValidity(''); return; }
      if (password.value !== confirmPassword.value) { confirmPassword.setCustomValidity('Passwords do not match.'); confirmPassword.reportValidity(); confirmPassword.setCustomValidity(''); return; }
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const credential = await auth.createUserWithEmailAndPassword(email.value.trim(), password.value);
        await credential.user.sendEmailVerification();
        showMessage('Your account is ready. We sent a verification link to your email address.', 'success');
        form.reset();
      } else {
        await auth.signInWithEmailAndPassword(email.value.trim(), password.value);
      }
    } catch (error) { showMessage(humanError(error), 'error'); }
    finally { setBusy(false); }
  });
  $('signout').addEventListener('click', async () => {
    if (!auth) return;
    setBusy(true);
    try { await auth.signOut(); showMessage('You have signed out.', 'success'); }
    catch (error) { showMessage(humanError(error), 'error'); }
    finally { setBusy(false); }
  });

  const meta = name => document.querySelector(`meta[name="${name}"]`)?.content?.trim() || '';
  const config = { apiKey: meta('firebase-api-key'), authDomain: meta('firebase-auth-domain'), projectId: meta('firebase-project-id'), appId: meta('firebase-app-id') };
  const configured = Object.values(config).every(value => value && !/^FIREBASE_/i.test(value));
  if (!configured) {
    actions.forEach(button => { if (button && button.id !== 'switch-mode') button.disabled = true; });
    email.disabled = true; password.disabled = true; confirmPassword.disabled = true;
    showMessage('The sign-in page is ready, but account access is not enabled yet. The site owner must add the Firebase Web configuration and enable sign-in providers.', 'warning');
  } else {
    const loadScript = src => new Promise((resolve, reject) => {
      const script = document.createElement('script'); script.src = src; script.async = true;
      script.onload = resolve; script.onerror = () => reject(new Error('Firebase Authentication SDK could not load. Check your network or content blocker.'));
      document.head.appendChild(script);
    });
    (async () => {
      try {
        if (!window.firebase?.initializeApp) await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
        if (!window.firebase?.auth) await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js');
        const app = window.firebase.apps.length ? window.firebase.app() : window.firebase.initializeApp(config);
        auth = app.auth();
        window.anteenaFirebaseAuth = auth;
        auth.onAuthStateChanged(user => {
          const state = $('account-state');
          const formSection = $('auth-form');
          if (user) {
            $('profile-name').textContent = user.displayName || 'Signed in to Anteena';
            $('profile-email').textContent = user.email || '';
            $('avatar').replaceChildren();
            if (user.photoURL) {
              const image = document.createElement('img'); image.src = user.photoURL; image.alt = '';
              $('avatar').appendChild(image);
            } else $('avatar').textContent = (user.displayName || user.email || 'A').slice(0, 1).toUpperCase();
            state.classList.remove('hidden');
            $('open-workspace').classList.remove('hidden');
            formSection.classList.add('hidden');
            $('social-buttons').classList.add('hidden');
            document.querySelector('.divider').classList.add('hidden');
            document.querySelector('.switch-mode').classList.add('hidden');
            $('auth-heading').textContent = 'You’re signed in';
            $('auth-subheading').textContent = user.emailVerified ? 'Your Anteena workspace is ready.' : 'Your account is active. Verify your email to secure your account.';
            if (!message.textContent) showMessage(user.emailVerified ? 'Signed in successfully.' : 'Check your inbox for the verification email.', user.emailVerified ? 'success' : 'warning');
          } else {
            state.classList.add('hidden'); $('open-workspace').classList.add('hidden');
            formSection.classList.remove('hidden'); $('social-buttons').classList.toggle('hidden', mode === 'signup');
            document.querySelector('.divider').classList.remove('hidden'); document.querySelector('.switch-mode').classList.remove('hidden');
          }
        });
      } catch (error) {
        showMessage(error.message || 'Firebase Authentication could not initialize.', 'error');
      }
    })();
  }
  configureMode();
})();
