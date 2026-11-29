# 🩺 Listing Doctor

**A private AI listing optimiser for marketplace sellers. Gemini Nano runs on your device, and Gemini in the cloud is the fallback, both through Firebase AI Logic.**

Built for **#BuildHybridAI 2026** (Web / Chrome).

## The problem

Small e-commerce sellers lose sales to weak product listings on Amazon, Shopify, Carrefour, eBay and similar marketplaces. Typical problems:
- vague titles;
- missing facts;
- keywords in the wrong place;
- risky claims ("best", "100% safe", "eco-friendly") that can get a listing suppressed.

Most AI writing tools send unreleased product data to a server. For a brand preparing a launch, that is a real business risk.

## What Listing Doctor does

You paste a title, your bullet points and the real product facts. Listing Doctor returns:
- an optimised **title** within the marketplace's character limit;
- **5 benefit-first bullets**;
- **backend search terms** that aren't already in the title;
- a list of **problems in the original** (policy risks, missing information, weak keywords);
- a **0–100 quality score** for the original listing.

The model is told to use **only the facts you provide**: no invented specs, warranties or certifications.

### Hybrid AI: private by default

| Mode | What happens |
|---|---|
| **Prefer on-device** (default) | Runs on **Gemini Nano** in Chrome, so the draft never leaves the browser. Falls back to the cloud if Nano is unavailable. |
| Only on-device | Strict privacy mode, for confidential launches. |
| Prefer cloud / Only cloud | Uses Gemini 3.5 Flash-Lite through Firebase AI Logic for maximum quality. |

Every result shows a badge saying **where the inference ran** (`inferenceSource`), with the time it took.

## Firebase products used

| Product | Use |
|---|---|
| **Firebase AI Logic** | `getGenerativeModel` with `HybridParams` and `InferenceMode`, plus a structured JSON `responseSchema` / on-device `responseConstraint`. See [`src/firebase.js`](src/firebase.js). |
| **App Check** | Protects the AI endpoint. reCAPTCHA v3 (or Enterprise) in production; debug tokens only in local dev builds. |
| **Authentication** | Anonymous sign-in, with no account needed. |
| **Cloud Firestore** | Saves each user's last runs (`users/{uid}/runs`), locked down by security rules. |
| **Remote Config** | Marketplace rules such as title length, bullet length and banned risky terms can change without a redeploy. |

A deterministic local check also flags banned terms even with no model available.

## Run it locally

```bash
# Live demo: https://listing-doctor-d9b16.web.app
git clone https://github.com/gitwithkamran/listing-doctor.git
cd listing-doctor
npm install
cp .env.example .env   # fill in your Firebase web config
npm run dev
```

1. Create a Firebase project, add a **Web app**, and copy its config into `.env`.
2. Enable **Firebase AI Logic** (Gemini Developer API), **Anonymous Auth** and **Firestore**.
3. App Check: create a free reCAPTCHA v3 key for the production domain only, register it under App Check in the Firebase console, and set `VITE_RECAPTCHA_V3_SITE_KEY`. Debug tokens (`VITE_APPCHECK_DEBUG=true`) only work in `npm run dev` and are never included in production builds.
4. On-device AI: use a recent desktop Chrome with Gemini Nano / the Prompt API enabled. Without it, the app uses the cloud automatically.

## Value

- **For sellers:** better listings in seconds, without leaking launch data.
- **For marketplaces:** fewer policy-violating claims.
- **Cost:** on-device inference is free and works offline. The cloud is used only when needed.

The idea comes from real experience running Amazon Spain, Shopify and Carrefour listings for a luggage brand, where listing quality and claim compliance directly changed sales and account health.

## License

[Apache-2.0](LICENSE)
