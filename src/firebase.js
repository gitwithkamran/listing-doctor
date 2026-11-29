// Firebase setup: App Check, anonymous Auth, Firestore, Remote Config and
// Firebase AI Logic with hybrid (on-device first, cloud fallback) inference.
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, ReCaptchaV3Provider } from 'firebase/app-check';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore, collection, addDoc, query, orderBy, limit, getDocs, serverTimestamp,
} from 'firebase/firestore';
import { getRemoteConfig, fetchAndActivate, getNumber, getString } from 'firebase/remote-config';
import {
  getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, Schema, ThinkingLevel,
} from 'firebase/ai';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const app = initializeApp(firebaseConfig);

// App Check is required by Firebase AI Logic.
// Production: a real attestation provider (reCAPTCHA v3, free, or reCAPTCHA
// Enterprise). Debug tokens are ONLY honoured in `vite dev` builds, so a
// production bundle can never ship one (a shipped debug token is a public
// bypass of App Check for anyone who reads the JavaScript).
if (import.meta.env.DEV) {
  if (import.meta.env.VITE_APPCHECK_DEBUG_TOKEN) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
  } else if (import.meta.env.VITE_APPCHECK_DEBUG === 'true') {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }
}
const v3Key = import.meta.env.VITE_RECAPTCHA_V3_SITE_KEY;
const enterpriseKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
// Cloud inference needs a real App Check attestation in production. Without a configured key the
// production build fails SAFE: App Check is not initialised and cloud inference is switched off
// (on-device AI and the offline policy checks keep working). No debug-token fallback exists.
export const cloudEnabled = import.meta.env.DEV || Boolean(v3Key || enterpriseKey);
if (cloudEnabled) {
  initializeAppCheck(app, {
    provider: v3Key ? new ReCaptchaV3Provider(v3Key) : new ReCaptchaEnterpriseProvider(enterpriseKey || 'debug'),
    isTokenAutoRefreshEnabled: true,
  });
}

export const auth = getAuth(app);
export const db = getFirestore(app);

// ---------- Remote Config: marketplace rules can change without a redeploy
const rc = getRemoteConfig(app);
rc.settings.minimumFetchIntervalMillis = 60 * 60 * 1000;
rc.defaultConfig = {
  amazon_title_max: 75, // verified Amazon limit (Seller Central, 29 Nov 2026); Remote Config may only LOWER it
  bullet_max: 250,
  banned_terms: 'best,#1,guaranteed,cure,eco-friendly,100% safe,free shipping,sale',
};
export async function loadRules() {
  try { await fetchAndActivate(rc); } catch { /* defaults are fine offline */ }
  return {
    // Never trust a stale Remote Config value above Amazon's verified 75-char limit.
    titleMax: Math.min(getNumber(rc, 'amazon_title_max') || 75, 75),
    bulletMax: getNumber(rc, 'bullet_max'),
    bannedTerms: getString(rc, 'banned_terms').split(',').map((s) => s.trim()).filter(Boolean),
  };
}

// ---------- Firebase AI Logic (hybrid)
// Limited-use App Check tokens (Firebase AI Logic production checklist): each token is consumed once, so a
// stolen token cannot be replayed once replay protection is enforced in the console.
const ai = getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens: true });

export const listingSchema = Schema.object({
  properties: {
    title: Schema.string(),
    itemHighlights: Schema.string(),
    bullets: Schema.array({ items: Schema.string() }),
    searchTerms: Schema.array({ items: Schema.string() }),
    issues: Schema.array({ items: Schema.string() }),
    score: Schema.integer(),
  },
});

export function getModel(mode) {
  return getGenerativeModel(ai, {
    mode,
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: 'text', languages: ['en', 'es'] }],
        expectedOutputs: [{ type: 'text', languages: ['en', 'es'] }],
      },
      promptOptions: { responseConstraint: listingSchema },
    },
    inCloudParams: {
      model: new URLSearchParams(location.search).get('model') || 'gemini-3.5-flash-lite',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: listingSchema,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    },
  }, { timeout: 60000 });
}
export { InferenceMode };

// ---------- Auth + Firestore history
export function ensureUser() {
  return new Promise((resolve, reject) => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) { unsub(); resolve(user); return; }
      try { await signInAnonymously(auth); } catch (e) { unsub(); reject(e); }
    });
  });
}

export async function saveRun(uid, run) {
  return addDoc(collection(db, 'users', uid, 'runs'), { ...run, createdAt: serverTimestamp() });
}

export async function loadHistory(uid) {
  const q = query(collection(db, 'users', uid, 'runs'), orderBy('createdAt', 'desc'), limit(10));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
