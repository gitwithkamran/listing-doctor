import './style.css';
import { evaluate as evaluatePolicy } from './vendor/listing-policy/index.js';
import {
  ensureUser, loadRules, getModel, InferenceMode, saveRun, loadHistory, cloudEnabled,
} from './firebase.js';

const $ = (id) => document.getElementById(id);
let rules;
let user;

function buildPrompt({ marketplace, language, title, bullets, notes }) {
  return `You are an expert ${marketplace} marketplace listing editor.
Rewrite this product listing to maximise search visibility and conversion while staying 100% truthful.
Rules:
- Title: max ${rules.titleMax} characters (Amazon's verified limit), brand first, main keyword early, key size/colour/capacity; no promotional phrases (e.g. free shipping), no ! $ ? _ { } ^ ¬ ¦, no word more than twice.
- If details do not fit, put them in itemHighlights: max 125 characters, short comma-separated phrases (not sentences).
- 3 to 5 bullets (Amazon recommends at least three), each max ${rules.bulletMax} characters (real limits vary by product type), benefit first then the fact.
  Bullets: start with a capital letter, no end punctuation, a space between number and unit ("60 ml"); never use ™ ® € … ~ or emojis,
  ALL CAPS phrases, abbreviations (qty, pkg, w/, approx.), links or contact details, guarantees/refund promises, eco-friendly or antibacterial claims, ASINs, or the same information twice.
- Never invent specs, certifications, warranties or claims that are not in the input.
- Do not use these risky terms: ${rules.bannedTerms.join(', ')}.
- searchTerms: up to 10 backend keywords not already in the title (no brand names of competitors).
- issues: list concrete problems found in the ORIGINAL listing (policy risks, missing info, weak keywords).
- score: 0-100 quality score of the ORIGINAL listing.
Write the output in ${language}. Return JSON only.

ORIGINAL TITLE: ${title}
ORIGINAL BULLETS:
${bullets}
SELLER NOTES / FACTS: ${notes || '(none)'}`;
}

// Deterministic policy check that never needs a model (works fully offline).
// Shared engine @gitwithkamran/listing-policy (vendored): verified marketplace rules vs risks vs optimisations.
function localChecks(text) {
  const [title, ...rest] = String(text).split('\n');
  const r = evaluatePolicy({ marketplace: $('marketplace')?.value || 'amazon', title, bullets: rest.filter(Boolean) });
  const label = { violation: 'Policy', risk: 'Risk', optimization: 'Tip' };
  return r.findings.map((f) => `${label[f.class]} (${f.rule_id}): ${f.evidence}. ${f.suggestion}`);
}

function render(result, source, ms) {
  $('out-title').textContent = result.title || '';
  $('out-title-len').textContent = `${(result.title || '').length}/${rules.titleMax}`;
  if ($('out-ih')) { $('out-ih').textContent = result.itemHighlights || '–'; $('out-ih-len').textContent = `(${[...(result.itemHighlights || '')].length}/125)`; }
  $('out-bullets').innerHTML = (result.bullets || []).map((b) => `<li>${escapeHtml(b)}</li>`).join('');
  $('out-terms').textContent = (result.searchTerms || []).join(', ');
  $('out-issues').innerHTML = (result.issues || []).map((i) => `<li>${escapeHtml(i)}</li>`).join('') || '<li>No issues found</li>';
  $('out-score').textContent = Number.isFinite(result.score) ? result.score : '–';
  const onDevice = source === 'on_device';
  $('badge').className = `badge ${onDevice ? 'device' : 'cloud'}`;
  $('badge').textContent = onDevice
    ? `🔒 Ran on this device (Gemini Nano) · ${ms} ms · your draft never left the browser`
    : `☁️ Ran in the cloud (Gemini via Firebase AI Logic) · ${ms} ms`;
  $('results').hidden = false;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function run(e) {
  e.preventDefault();
  const input = {
    marketplace: $('marketplace').value,
    language: $('language').value,
    title: $('title').value.trim(),
    bullets: $('bullets').value.trim(),
    notes: $('notes').value.trim(),
  };
  if (!input.title) { $('title').focus(); return; }
  const mode = cloudEnabled ? $('mode').value : InferenceMode.ONLY_ON_DEVICE;
  $('go').disabled = true;
  $('go').textContent = 'Optimising…';
  $('error').hidden = true;
  const started = performance.now();
  try {
    const model = getModel(mode);
    const res = await model.generateContent(buildPrompt(input));
    const ms = Math.round(performance.now() - started);
    const raw = res.response.text().replace(/^```json|```$/g, '').trim();
    const result = JSON.parse(raw);
    result.issues = [...localChecks(`${input.title}\n${input.bullets}`), ...(result.issues || [])];
    const source = res.response.inferenceSource || (mode === InferenceMode.ONLY_IN_CLOUD ? 'in_cloud' : 'on_device');
    render(result, source, ms);
    if (user) {
      await saveRun(user.uid, { input, result, source, ms });
      refreshHistory();
    }
  } catch (err) {
    console.error(err);
    const issues = localChecks(`${input.title}
${input.bullets}`);
    $('error').textContent = cloudEnabled
      ? `Could not optimise: ${err.message}. If on-device AI is unavailable, choose "Prefer cloud".`
      : `On-device AI is not available in this browser and cloud AI is temporarily disabled. Offline policy checks: ${issues.length ? issues.join('; ') : 'no problems found'}.`;
    $('error').hidden = false;
  } finally {
    $('go').disabled = false;
    $('go').textContent = 'Optimise listing';
  }
}

async function refreshHistory() {
  if (!user) return;
  try {
    const runs = await loadHistory(user.uid);
    $('history').innerHTML = runs.map((r) => `<li><strong>${escapeHtml(r.input.title.slice(0, 60))}</strong>
      <span class="muted">${r.source === 'on_device' ? '🔒 device' : '☁️ cloud'} · score ${r.result.score ?? '–'}</span></li>`).join('')
      || '<li class="muted">No runs yet</li>';
  } catch (e) { console.warn('history', e); }
}

function loadSample() {
  $('marketplace').value = 'Amazon.es';
  $('title').value = 'maleta cabina 55x40x20 rigida 4 ruedas BEST suitcase cheap';
  $('bullets').value = `ligera
ruedas 360
candado tsa
the best suitcase ever, 100% safe
colores varios`;
  $('notes').value = 'Brand: Unik. ABS+PC shell, 2.8 kg, 39 L, double 360° spinner wheels, integrated TSA lock, fits Ryanair/Iberia cabin size 55x40x20 cm, 5-year warranty.';
}

async function init() {
  $('form').addEventListener('submit', run);
  $('sample').addEventListener('click', loadSample);
  $('copy').addEventListener('click', () => {
    const text = `${$('out-title').textContent}\n\n${[...$('out-bullets').children].map((li) => `• ${li.textContent}`).join('\n')}\n\nSearch terms: ${$('out-terms').textContent}`;
    navigator.clipboard.writeText(text);
    $('copy').textContent = 'Copied ✓';
    setTimeout(() => { $('copy').textContent = 'Copy listing'; }, 1500);
  });
  const hasNano = typeof self.LanguageModel !== 'undefined';
  $('nano').textContent = hasNano
    ? 'Gemini Nano is available in this browser: listings are optimised privately on your device.'
    : 'Gemini Nano is not available in this browser, so listings are optimised in the cloud.';
  rules = await loadRules();
  $('rules').textContent = `Rules (Remote Config): title ≤ ${rules.titleMax} chars · bullets ≤ ${rules.bulletMax} chars`;
  try { user = await ensureUser(); refreshHistory(); } catch (e) { console.warn('auth', e); }
}

init();

// Cloud AI kill-switch (production build without App Check attestation): lock the mode selector.
if (!cloudEnabled) {
  const sel = $('mode');
  if (sel) {
    [...sel.options].forEach((o) => { if (o.value.includes('cloud')) o.disabled = true; });
    sel.value = InferenceMode.ONLY_ON_DEVICE;
  }
}
