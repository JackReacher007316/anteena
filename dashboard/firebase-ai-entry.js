import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

const MODEL_NAME = String(window.ANTEENA_AI_CONFIG?.model || 'gemini-3.5-flash-lite');
const config = window.ANTEENA_AI_CONFIG?.firebase || {};
let servicePromise;

function missingConfiguration() {
  const required = ['apiKey', 'authDomain', 'projectId', 'appId', 'appCheckSiteKey'];
  return required.filter(key => {
    const value = String(config[key] || '').trim();
    return !value || /^(YOUR_|FIREBASE_|REPLACE_)/i.test(value);
  });
}

function status() {
  const missing = missingConfiguration();
  return {
    configured: missing.length === 0,
    provider: 'Firebase AI Logic · Gemini Developer API',
    model: MODEL_NAME,
    message: missing.length
      ? `Firebase AI Logic setup is incomplete. Add ${missing.join(', ')} in dashboard/ai-config.js and finish Firebase AI Logic/App Check setup.`
      : 'Firebase client configuration is present. The first AI request will verify project provisioning and App Check.',
  };
}

async function getService() {
  const missing = missingConfiguration();
  if (missing.length) throw new Error(status().message);
  if (!servicePromise) {
    servicePromise = Promise.resolve().then(() => {
      const app = getApps().length ? getApp() : initializeApp(config);
      initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider(config.appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
      const ai = getAI(app, {
        backend: new GoogleAIBackend(),
        useLimitedUseAppCheckTokens: true,
      });
      return ai;
    }).catch(error => {
      servicePromise = null;
      throw error;
    });
  }
  return servicePromise;
}

async function generateContent(prompt, options = {}) {
  const ai = await getService();
  const generationConfig = {};
  if (options.responseMimeType) generationConfig.responseMimeType = options.responseMimeType;
  const model = getGenerativeModel(ai, {
    model: options.model || MODEL_NAME,
    systemInstruction: options.systemInstruction,
    ...(Object.keys(generationConfig).length ? { generationConfig } : {}),
  });
  const result = await model.generateContent(prompt);
  const text = result?.response?.text?.();
  if (!text) throw new Error('Firebase AI Logic returned an empty response.');
  return { text, model: options.model || MODEL_NAME };
}

window.anteenaFirebaseAI = Object.freeze({ status, generateContent });
