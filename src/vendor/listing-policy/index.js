// @gitwithkamran/listing-policy: the single policy engine for Listing Doctor (web, Jira, API, MCP, Python skill).
// Pure ESM, zero dependencies, runs in browsers, Node and Forge. The Python skill is a port verified against
// test/vectors.json (generated from this file by scripts/make-vectors.mjs).
import { RULES, PROMO_PHRASES, CLAIM_TERMS, COMPAT_PHRASES, THIRD_PARTY_BRANDS, FUNCTION_WORDS, AMAZON_TITLE_SOURCE, AMAZON_POLICY_CHANGE_SOURCE,
  AMAZON_BULLETS_SOURCE, BULLET_SPECIAL_CHARS, BULLET_PLACEHOLDERS, BULLET_PLACEHOLDERS_INLINE, BULLET_PROHIBITED_CLAIMS, BULLET_GUARANTEE_PHRASES,
  BULLET_ABBREVIATIONS, PLATFORM_TITLE_LIMITS, AMAZON_DOMAINS, AMAZON_MARKETPLACE_IDS } from './rules.js';

export const VERSION = '1.2.0';
export { RULES, AMAZON_TITLE_SOURCE, AMAZON_POLICY_CHANGE_SOURCE, AMAZON_BULLETS_SOURCE };
export const DISCLAIMER = 'Automated checks against the listed rules only. Not an official marketplace compliance certification.';
export const DISCLAIMER_ES = 'Comprobaciones automáticas frente a las reglas indicadas. No es una certificación oficial de cumplimiento del marketplace.';
export const KNOWN_MARKETPLACES = ['amazon', 'shopify', 'ebay', 'etsy'];

/** NFKC, case-folded, accents removed: "Envío GRATIS" -> "envio gratis". */
export function fold(s) {
  return String(s ?? '').normalize('NFKC').normalize('NFD').replace(/\p{M}+/gu, '').toLocaleLowerCase('und');
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const RX_CACHE = new Map(); // compiled once per (term, flags); lastIndex reset on every hand-out (single-threaded, loops never nest one term)
const wordRx = (t, flags = 'u') => {
  const k = `${flags}\u0001${t}`; let r = RX_CACHE.get(k);
  if (!r) { r = new RegExp(`(?<![\\p{L}\\p{N}])${esc(fold(t))}(?![\\p{L}\\p{N}])`, flags); RX_CACHE.set(k, r); }
  r.lastIndex = 0; return r;
};
const findTerm = (foldedText, term) => { const m = wordRx(term).exec(foldedText); return m ? m.index : -1; };
const langs = (language) => (language && language !== 'auto' ? [...new Set([language, 'en'])] : Object.keys(PROMO_PHRASES));
const len = (s) => [...String(s ?? '')].length;
const MASK = '';

// ---------- Marketplace identifiers
/**
 * normalizeMarketplace('Amazon.es') -> { marketplace: 'amazon', store: 'es', recognised: true }
 * Accepts names ("amazon", "eBay"), domains ("amazon.co.uk", "https://www.amazon.de/dp/..", "ebay.es", "x.myshopify.com"),
 * separators ("amazon_es", "AMAZON-UK", "amazon es") and SP-API marketplace IDs ("A1RKKUPIHCS9HS").
 * Unknown platforms keep their (lower-cased) name and recognised=false: they never receive Amazon conclusions.
 */
export function normalizeMarketplace(input) {
  const raw = String(input ?? '').trim();
  const id = AMAZON_MARKETPLACE_IDS[raw.toUpperCase()];
  if (id) return { marketplace: 'amazon', store: id, recognised: true, input: raw };
  const s = raw.toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/^(?:www|sellercentral|smile|m)\./, '');
  if (!s) return { marketplace: 'amazon', store: null, recognised: true, input: raw }; // default platform
  if (/\.myshopify\.com$/.test(s)) return { marketplace: 'shopify', store: null, recognised: true, input: raw };
  const m = s.match(/^(amazon|ebay|etsy|shopify)(?:[._\-\s]+(.+))?$/);
  if (!m) return { marketplace: s, store: null, recognised: false, input: raw };
  const [, mk, rest] = m;
  if (!rest) return { marketplace: mk, store: null, recognised: true, input: raw };
  const r = rest.replace(/[_\-\s]+/g, '.');
  if (mk === 'amazon') {
    const st = AMAZON_DOMAINS[r] ?? (r === 'gb' ? 'uk' : /^[a-z]{2}$/.test(r) && Object.values(AMAZON_DOMAINS).includes(r) ? r : null);
    return { marketplace: 'amazon', store: st, recognised: true, storeRecognised: Boolean(st), input: raw };
  }
  const last = r.split('.').pop();
  return { marketplace: mk, store: last === 'com' ? null : last, recognised: true, input: raw };
}
const normStore = (s) => { if (!s) return null; const v = String(s).trim().toLowerCase(); return v === 'gb' ? 'uk' : v; };

// ---------- Brand protection: own/authorised brand names are masked so their words are never read as claims/promo/third-party marks.
function brandList(ownBrand, brands) {
  return [...new Set([ownBrand, ...(Array.isArray(brands) ? brands : brands ? [brands] : [])].flat().filter(Boolean).map((b) => fold(b).trim()).filter(Boolean))]
    .sort((a, b) => b.length - a.length);
}
function maskFolded(text, brands) {
  let t = text;
  for (const b of brands) t = t.replace(wordRx(b, 'gu'), (m) => MASK.repeat(m.length));
  return t;
}

// Localised evidence text (customer-facing). Keys -> (vars) => text.
const EV = {
  en: { length: (v) => `${v.n} characters (max ${v.max})`, phrase: (v) => `"${v.t}"${v.q ? ' (quoted in the policy)' : ''}`, chars: (v) => `characters ${v.c}`,
    decor: (v) => `decorative use of ${v.c}`, repeat: (v) => `repeated words: ${v.w}`, brand: (v) => `"${v.t}" outside a compatibility statement`,
    bullets: (v) => `${v.n} bullet(s) (recommended: at least ${v.min})`, sentences: () => 'written as full sentences',
    bullet: (v) => `bullet ${v.i}: ${v.what}`, b_chars: (v) => `special characters ${v.c}`, b_emoji: () => 'emoji', b_placeholder: (v) => `placeholder text "${v.t}"`,
    b_asin: (v) => `ASIN ${v.t}`, b_claim: (v) => `prohibited claim "${v.t}"${v.q ? ' (quoted in the policy)' : ''}`, b_guarantee: (v) => `guarantee information "${v.t}"${v.q ? ' (quoted in the policy)' : ''}`,
    b_url: () => 'website link', b_email: () => 'e-mail address', b_phone: () => 'phone number', b_caps: (v) => `ALL CAPS "${v.t}"`, b_abbr: (v) => `abbreviation "${v.t}"`,
    b_dup: (v) => `repeats bullet ${v.j}`, b_lower: () => 'starts with a lower-case letter', b_endp: () => 'ends with punctuation', b_unit: (v) => `no space between number and unit "${v.t}"`,
    platform: (v) => `${v.n} characters (commonly published ${v.mk} limit ${v.max}; unverified)` },
  es: { length: (v) => `${v.n} caracteres (máximo ${v.max})`, phrase: (v) => `«${v.t}»${v.q ? ' (citado en la norma)' : ''}`, chars: (v) => `caracteres ${v.c}`,
    decor: (v) => `uso decorativo de ${v.c}`, repeat: (v) => `palabras repetidas: ${v.w}`, brand: (v) => `«${v.t}» fuera de una declaración de compatibilidad`,
    bullets: (v) => `${v.n} viñeta(s) (recomendado: al menos ${v.min})`, sentences: () => 'redactado como oraciones completas',
    bullet: (v) => `viñeta ${v.i}: ${v.what}`, b_chars: (v) => `caracteres especiales ${v.c}`, b_emoji: () => 'emoji', b_placeholder: (v) => `texto provisional «${v.t}»`,
    b_asin: (v) => `ASIN ${v.t}`, b_claim: (v) => `reclamo prohibido «${v.t}»${v.q ? ' (citado en la norma)' : ''}`, b_guarantee: (v) => `información de garantía «${v.t}»${v.q ? ' (citado en la norma)' : ''}`,
    b_url: () => 'enlace web', b_email: () => 'dirección de correo', b_phone: () => 'número de teléfono', b_caps: (v) => `MAYÚSCULAS «${v.t}»`, b_abbr: (v) => `abreviatura «${v.t}»`,
    b_dup: (v) => `repite la viñeta ${v.j}`, b_lower: () => 'empieza en minúscula', b_endp: () => 'termina con signo de puntuación', b_unit: (v) => `sin espacio entre número y unidad «${v.t}»`,
    platform: (v) => `${v.n} caracteres (límite publicado de ${v.mk}: ${v.max}; no verificado)` },
};
const ev = (lang, key, vars = {}) => (EV[lang] || EV.en)[key](vars);

function compatSpans(foldedTitle, languages) {
  // A compatibility clause runs from the phrase to the next separator ( , ; | / ( ) " - " ) or the end.
  const spans = [];
  for (const l of languages) for (const p of COMPAT_PHRASES[l] || []) {
    const rx = wordRx(p, 'gu'); let m;
    while ((m = rx.exec(foldedTitle))) {
      const start = m.index + m[0].length; const stop = foldedTitle.slice(start).search(/[,;|/()]| - /);
      spans.push([start, stop < 0 ? foldedTitle.length : start + stop]);
    }
  }
  return spans;
}

const EMOJI = /[☀-➿⬀-⯿\u{1F000}-\u{1FAFF}]/u;
const URL_RX = /(?:https?:\/\/|www\.)\S+|(?<![\p{L}\p{N}@.])[a-z0-9-]+\.(?:com|es|net|org|de|fr|it|eu|co\.uk|shop|store)(?![\p{L}\p{N}])/iu;
const EMAIL_RX = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[a-z]{2,}/iu;
const PHONE_RX = /(?<![\p{L}\p{N},.])(?:\+\d{1,3}[\s.-]?)?\(?\d{2,4}\)?(?:[\s.-]\d{2,4}){2,4}(?![\p{L}\p{N},.])/gu;
const UNIT_GLUE_RX = /(?<![\p{L}\p{N}.,])\d+(?:[.,]\d+)?(?:ml|cl|cm|mm|kg|mah|gb|tb|l|g)(?![\p{L}\p{N}])/giu;

function bulletProhibited(bullets, L, brands, outLang) {
  const out = []; const seen = new Map();
  bullets.forEach((raw, idx) => {
    const i = idx + 1; const b = String(raw); const bf = maskFolded(fold(b), brands); const what = [];
    const sc = [...new Set([...b].filter((ch) => BULLET_SPECIAL_CHARS.includes(ch)))];
    if (sc.length) what.push(ev(outLang, 'b_chars', { c: sc.join(' ') }));
    if ([...b].some((ch) => EMOJI.test(ch) && !BULLET_SPECIAL_CHARS.includes(ch))) what.push(ev(outLang, 'b_emoji'));
    const whole = bf.trim().replace(/[.\s]+$/, '');
    const ph = BULLET_PLACEHOLDERS.includes(whole) ? whole : BULLET_PLACEHOLDERS_INLINE.find((p) => findTerm(bf, p) >= 0);
    if (ph) what.push(ev(outLang, 'b_placeholder', { t: ph }));
    const asin = b.match(/(?<![\p{L}\p{N}])B0[A-Z0-9]{8}(?![\p{L}\p{N}])/u); if (asin) what.push(ev(outLang, 'b_asin', { t: asin[0] }));
    for (const l of L) for (const [t, q] of BULLET_PROHIBITED_CLAIMS[l] || []) if (findTerm(bf, t) >= 0) what.push(ev(outLang, 'b_claim', { t, q }));
    for (const l of L) for (const [t, q] of BULLET_GUARANTEE_PHRASES[l] || []) if (findTerm(bf, t) >= 0) what.push(ev(outLang, 'b_guarantee', { t, q }));
    if (EMAIL_RX.test(b)) what.push(ev(outLang, 'b_email'));
    else if (URL_RX.test(b)) what.push(ev(outLang, 'b_url'));
    for (const m of b.matchAll(PHONE_RX)) { const d = m[0].replace(/\D/g, '').length; if (d >= 9 && d <= 13) { what.push(ev(outLang, 'b_phone')); break; } }
    const words = b.split(/\s+/).map((w) => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''));
    for (let k = 0; k + 1 < words.length; k++) {
      const caps = (w) => w.length >= 4 && /^\p{Lu}+$/u.test(w);
      if (caps(words[k]) && caps(words[k + 1]) && !brands.some((br) => fold(`${words[k]} ${words[k + 1]}`).includes(br) || br.includes(fold(words[k])))) {
        what.push(ev(outLang, 'b_caps', { t: `${words[k]} ${words[k + 1]}` })); break;
      }
    }
    for (const a of BULLET_ABBREVIATIONS) if (findTerm(bf, a) >= 0) what.push(ev(outLang, 'b_abbr', { t: a }));
    const key = fold(b).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    if (key && seen.has(key)) what.push(ev(outLang, 'b_dup', { j: seen.get(key) })); else if (key) seen.set(key, i);
    for (const w of [...new Set(what)]) out.push(ev(outLang, 'bullet', { i, what: w }));
  });
  return out;
}

function bulletStyle(bullets, outLang) {
  const out = [];
  bullets.forEach((raw, idx) => {
    const i = idx + 1; const b = String(raw).trim(); if (!b) return;
    const first = b.match(/\p{L}/u)?.[0];
    if (first && first !== first.toUpperCase() && /^[^\p{L}\p{N}]*\p{Ll}/u.test(b)) out.push(ev(outLang, 'bullet', { i, what: ev(outLang, 'b_lower') }));
    if (/[.!?;:]$/.test(b) && !/\.\.\.$/.test(b)) out.push(ev(outLang, 'bullet', { i, what: ev(outLang, 'b_endp') }));
    const g = b.match(UNIT_GLUE_RX); if (g) out.push(ev(outLang, 'bullet', { i, what: ev(outLang, 'b_unit', { t: g[0] }) }));
  });
  return out;
}

function runCheck(rule, ctx, outLang) {
  const c = rule.check; const out = []; const L = langs(ctx.language);
  const field = c.field === 'itemHighlights' ? ctx.itemHighlights : ctx.title;
  const fieldF = fold(field);
  const fieldM = maskFolded(fieldF, ctx.brands);
  const allM = maskFolded(fold(`${ctx.title}\n${ctx.itemHighlights}\n${ctx.bullets.join('\n')}`), ctx.brands);
  switch (c.type) {
    case 'max_length': { const n = len(field); if (field && n > c.max) out.push(ev(outLang, 'length', { n, max: c.max })); break; }
    case 'platform_title_len': { const max = PLATFORM_TITLE_LIMITS[ctx.marketplace]; const n = len(field); if (max && n > max) out.push(ev(outLang, 'platform', { n, max, mk: ctx.marketplace })); break; }
    case 'promo_phrases': for (const l of L) for (const [p, q] of PROMO_PHRASES[l] || []) if (findTerm(fieldM, p) >= 0) out.push(ev(outLang, 'phrase', { t: p, q })); break;
    case 'forbidden_chars': { const hit = [...new Set([...String(field)].filter((ch) => c.chars.includes(ch)))]; if (hit.length) out.push(ev(outLang, 'chars', { c: hit.join(' ') })); break; }
    case 'decorative_chars': {
      const t = String(field); const bad = [];
      for (const ch of c.chars) { const rx = new RegExp(esc(ch), 'g'); let m;
        while ((m = rx.exec(t))) { const next = t.slice(m.index + 1, m.index + 2);
          const ok = (ch === '#' && /\d/.test(next)) || ((ch === '<' || ch === '>') && /[\d ]/.test(next) && /\d/.test(t.slice(m.index + 1, m.index + 4)));
          if (!ok) bad.push(ch); } }
      if (bad.length) out.push(ev(outLang, 'decor', { c: [...new Set(bad)].join(' ') }));
      break;
    }
    case 'word_repetition': { // brand names count too (the policy says so), so this uses the unmasked text
      const stop = new Set(L.flatMap((l) => FUNCTION_WORDS[l] || []).map(fold)); const counts = new Map();
      for (const w of fieldF.match(/[\p{L}\p{N}]+/gu) || []) { if (stop.has(w) || /^\d+$/.test(w)) continue; counts.set(w, (counts.get(w) || 0) + 1); }
      const rep = [...counts].filter(([, n]) => n > c.max).map(([w, n]) => `${w}×${n}`);
      if (rep.length) out.push(ev(outLang, 'repeat', { w: rep.join(', ') }));
      break;
    }
    case 'claims': {
      // Longest phrases first; a shorter term inside an already-reported span ("mejor" in "la mejor") is not reported again.
      const terms = [...new Set(L.flatMap((l) => CLAIM_TERMS[l] || []))].sort((a, b) => b.length - a.length); const spans = [];
      for (const t of terms) { const rx = wordRx(t, 'gu'); let m;
        while ((m = rx.exec(allM))) { const a = m.index, b = a + m[0].length;
          if (!spans.some(([x, y]) => a >= x && b <= y)) { spans.push([a, b]); const e = ev(outLang, 'phrase', { t }); if (!out.includes(e)) out.push(e); } } }
      break;
    }
    case 'brand_mentions': {
      const spans = compatSpans(fieldM, L);
      for (const b of THIRD_PARTY_BRANDS) { const rx = wordRx(b, 'gu'); let m;
        while ((m = rx.exec(fieldM))) { if (!spans.some(([s, e]) => m.index >= s && m.index < e)) { out.push(ev(outLang, 'brand', { t: b })); break; } } }
      break;
    }
    case 'min_bullets': if (ctx.bulletsProvided && ctx.bullets.length < c.min) out.push(ev(outLang, 'bullets', { n: ctx.bullets.length, min: c.min })); break;
    case 'bullet_prohibited': out.push(...bulletProhibited(ctx.bullets, L, ctx.brands, outLang)); break;
    case 'bullet_style': out.push(...bulletStyle(ctx.bullets, outLang)); break;
    case 'sentence_style': { const t = String(field).trim(); if (t && (/[.!?]\s+\p{Lu}/u.test(t) || (/\.$/.test(t) && !/,/.test(t)))) out.push(ev(outLang, 'sentences')); break; }
    default: break;
  }
  return out;
}

/**
 * evaluate({ marketplace, store, productType, title, itemHighlights, bullets, language, ownBrand, brands, reportLanguage })
 * - marketplace accepts names, domains and SP-API IDs (see normalizeMarketplace); an explicit `store` wins over the domain.
 * - Amazon rules apply only to Amazon, and NOT to excluded stores (SA, EG, TR, AE) or media product types: notes instead.
 * - Unknown marketplaces get generic risks only, plus a note. Never a compliance conclusion.
 * - ownBrand / brands (authorised brand names) are never read as claims, promotions or third-party trademarks.
 * - Bullet rules run only when `bullets` is supplied (omitted bullets are "not checked", not "zero bullets").
 */
export function evaluate({ marketplace = 'amazon', store = null, productType = null, title = '', itemHighlights = '', bullets, language = 'auto', ownBrand = null, brands = null, reportLanguage = null } = {}) {
  const nm = normalizeMarketplace(marketplace);
  const mk = nm.marketplace;
  const outLang = reportLanguage || (language === 'es' ? 'es' : 'en');
  const es = outLang === 'es';
  const bulletsProvided = bullets !== undefined && bullets !== null;
  const bl = !bulletsProvided ? [] : (Array.isArray(bullets) ? bullets.map(String) : String(bullets).split('\n')).map((b) => b.trim()).filter(Boolean);
  const ctx = { title: String(title ?? ''), itemHighlights: String(itemHighlights ?? ''), bullets: bl, bulletsProvided, language, marketplace: mk, brands: brandList(ownBrand, brands) };
  const notes = [];
  const explicitStore = normStore(store);
  const st = explicitStore || nm.store;
  if (explicitStore && nm.store && explicitStore !== nm.store) notes.push(es ? `La tienda indicada (${explicitStore.toUpperCase()}) no coincide con «${nm.input}»; se usa ${explicitStore.toUpperCase()}.` : `The store given (${explicitStore.toUpperCase()}) differs from "${nm.input}"; using ${explicitStore.toUpperCase()}.`);
  let amazonApplies = mk === 'amazon';
  if (amazonApplies && st && AMAZON_TITLE_SOURCE.excluded_stores.includes(st)) { amazonApplies = false; notes.push(es ? `La norma de títulos de Amazon no se aplica a la tienda ${st.toUpperCase()} (excepción oficial).` : `Amazon title rules do not apply to the ${st.toUpperCase()} store (official exception).`); }
  if (amazonApplies && productType && String(productType).toLowerCase() === 'media') { amazonApplies = false; notes.push(es ? 'Productos de tipo media excluidos de la norma de títulos de Amazon (excepción oficial).' : 'Media product types are excluded from Amazon title rules (official exception).'); }
  if (mk === 'amazon' && nm.storeRecognised === false) notes.push(es ? `Tienda de Amazon no reconocida en «${nm.input}»: se aplican las reglas generales de Amazon.` : `Amazon store not recognised in "${nm.input}": general Amazon rules applied.`);
  if (amazonApplies) notes.push(es ? 'Norma oficial de Amazon en vigor desde el 27 de julio de 2026 (título 75 caracteres, «Item highlights» 125; 200 en total). Los títulos existentes que no cumplan pueden corregirse automáticamente o no aparecer en búsquedas.' : 'Official Amazon policy effective 27 July 2026 (title 75 characters, Item highlights 125; 200 in total). Existing non-compliant titles may be auto-corrected or not appear in search.');
  if (amazonApplies && bulletsProvided) notes.push(es ? 'El límite de caracteres de las viñetas depende del tipo de producto y no se comprueba.' : 'Bullet character limits vary by product type and are not checked.');
  if (!nm.recognised) notes.push(es ? `Sin reglas verificadas para «${marketplace}»: solo se muestran riesgos generales, no conclusiones de cumplimiento.` : `No verified rules for "${marketplace}": only generic risks are shown, no compliance conclusions.`);
  else if (mk !== 'amazon') notes.push(es ? `Aún no hay reglas oficiales verificadas para ${mk}: solo riesgos generales y límites publicados sin verificar.` : `No verified official rules for ${mk} yet: generic risks and unverified published limits only.`);
  const ran = new Set(); const findings = [];
  const specific = RULES.filter((r) => !r.marketplaces.includes('*') && nm.recognised && r.marketplaces.includes(mk) && (mk !== 'amazon' || amazonApplies));
  for (const rule of [...specific, ...RULES.filter((r) => r.marketplaces.includes('*'))]) {
    const key = `${rule.check.type}:${rule.check.field || ''}`;
    if (rule.marketplaces.includes('*') && ran.has(key)) continue;
    ran.add(key);
    for (const e of runCheck(rule, ctx, outLang)) findings.push({ rule_id: rule.id, class: rule.class, severity: rule.severity, field: rule.check.field || 'all', evidence: e,
      suggestion: rule.suggestion[outLang] || rule.suggestion.en, source_url: rule.source?.url || null, verified_date: rule.source?.verified_date || null });
  }
  const order = { violation: 0, risk: 1, optimization: 2 };
  findings.sort((a, b) => order[a.class] - order[b.class]);
  const summary = { violations: findings.filter((f) => f.class === 'violation').length, risks: findings.filter((f) => f.class === 'risk').length,
    optimizations: findings.filter((f) => f.class === 'optimization').length, titleChars: len(ctx.title), itemHighlightsChars: len(ctx.itemHighlights), bullets: bl.length };
  return { findings, summary, notes, marketplace: mk, store: st, amazonRulesApplied: amazonApplies, disclaimer: es ? DISCLAIMER_ES : DISCLAIMER, engine: `listing-policy@${VERSION}` };
}

// ---------- Facts: structured quantities, measurements, dimensions and model identifiers that must survive a rewrite.
const UNITS = { cm: 'cm', mm: 'mm', m: 'm', km: 'km', kg: 'kg', g: 'g', mg: 'mg', l: 'l', lt: 'l', litro: 'l', litros: 'l', liter: 'l', liters: 'l', litre: 'l', litres: 'l',
  ml: 'ml', cl: 'cl', w: 'w', kw: 'kw', v: 'v', mah: 'mah', gb: 'gb', tb: 'tb', mb: 'mb', hz: 'hz', in: 'in', inch: 'in', inches: 'in', pulgada: 'in', pulgadas: 'in',
  '"': 'in', '%': '%', oz: 'oz', lb: 'lb', lbs: 'lb', pcs: 'pcs', piezas: 'pcs', uds: 'pcs', unidades: 'pcs' };
const UNIT_ALT = Object.keys(UNITS).sort((a, b) => b.length - a.length).map(esc).join('|');
const NUM = '\\d+(?:[.,]\\d+)?';
const QTY_RX = new RegExp(`(?<![\\p{L}\\p{N}#º°ª.,])(${NUM})(?:\\s?[x×]\\s?(${NUM}))?(?:\\s?[x×]\\s?(${NUM}))?(?:\\s?(${UNIT_ALT}))?(?![\\p{L}\\p{N}])`, 'giu');
const ID_RX = /(?<![\p{L}\p{N}])(?=[\p{L}\p{N}-]*\p{L})(?=[\p{L}\p{N}-]*\d)[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*(?![\p{L}\p{N}])/gu;
const canonNum = (s) => s.replace(',', '.');

/** extractFacts('Maleta 55x40x20 cm 2,8 kg K45') -> [{kind:'dimensions', key:'55x40x20cm', text:'55x40x20 cm'}, {kind:'measurement', key:'2.8kg', ...}, {kind:'model', key:'k45', ...}] */
export function extractFacts(text) {
  const t = String(text ?? '').normalize('NFKC');
  const out = []; const keys = new Set(); const spans = [];
  for (const m of t.matchAll(QTY_RX)) {
    const nums = [m[1], m[2], m[3]].filter(Boolean).map(canonNum); const unit = m[4] ? UNITS[m[4].toLowerCase()] : '';
    const kind = nums.length > 1 ? 'dimensions' : unit ? 'measurement' : 'number';
    const key = nums.join('x') + unit; spans.push([m.index, m.index + m[0].length]);
    if (!keys.has(key)) { keys.add(key); out.push({ kind, key, text: m[0].trim() }); }
  }
  for (const m of t.matchAll(ID_RX)) {
    if (spans.some(([a, b]) => m.index >= a && m.index < b)) continue;
    const tok = m[0];
    if (/^\d+(?:[ºª°oa]|st|nd|rd|th|er|e|eme|ème)$/iu.test(tok)) continue; // ordinals (NFKC turns º into o): "1º", "2nd", "3e"
    if (new RegExp(`^(?:${NUM})(?:[x×]${NUM}){0,2}(?:${UNIT_ALT})$`, 'iu').test(tok)) continue;
    const key = `id:${fold(tok)}`;
    if (!keys.has(key)) { keys.add(key); out.push({ kind: 'model', key, text: tok }); }
  }
  return out;
}
/** Facts of the original whose structured value is absent from the proposed title + highlights (returns the original text of each). */
export function lostFacts(original, proposedTitle, proposedHighlights = '') {
  const have = new Set(extractFacts(`${proposedTitle} \n ${proposedHighlights}`).map((f) => f.key));
  return extractFacts(original).filter((f) => !have.has(f.key)).map((f) => f.text);
}

/**
 * Deterministic title migration for Amazon's 75-character rule (a DRAFT for human review, never auto-published):
 * removes promotional phrases, unsupported claims, forbidden characters and third-party brands outside compatibility
 * clauses (never the seller's own/authorised brands), then keeps the leading comma-separated segments that fit in 75
 * chars; the rest becomes an Item highlights draft (<= 125 chars). Reports facts that could not be kept.
 */
export function migrateTitle(title, { language = 'auto', maxTitle = 75, maxHighlights = 125, ownBrand = null, brands = null } = {}) {
  const L = langs(language); let t = String(title ?? '').normalize('NFKC');
  const removed = [];
  // Protect own/authorised brands: swap them for private-use tokens, restore after stripping.
  const protectedBrands = [ownBrand, ...(Array.isArray(brands) ? brands : brands ? [brands] : [])].filter(Boolean).map((b) => String(b).normalize('NFKC'))
    .sort((a, b) => b.length - a.length);
  const vault = [];
  for (const b of protectedBrands) t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${esc(b)}(?![\\p{L}\\p{N}])`, 'giu'), (m) => { vault.push(m); return `${vault.length - 1}`; });
  const strip = (term) => { const rx = new RegExp(`(?<![\\p{L}\\p{N}])${esc(term)}(?![\\p{L}\\p{N}])`, 'giu'); if (rx.test(t)) { removed.push(term); t = t.replace(rx, ' '); } };
  // Longest phrases first, so "la mejor" goes before "mejor" (no dangling articles like "LA Sartén").
  const terms = [...new Set([...L.flatMap((l) => (PROMO_PHRASES[l] || []).map(([p]) => p)), ...L.flatMap((l) => CLAIM_TERMS[l] || [])])].sort((a, b) => b.length - a.length);
  for (const term of terms) strip(term);
  const spans = compatSpans(fold(t), L);
  for (const b of THIRD_PARTY_BRANDS) {
    const m = wordRx(b, 'u').exec(fold(t));
    if (m && !spans.some(([s, e]) => m.index >= s && m.index < e)) strip(b);
  }
  t = t.replace(/(\d+)/g, (_, i) => vault[Number(i)]);
  t = t.replace(/[!$?_{}^¬¦]/g, ' ').replace(/\s+([,;])/g, '$1').replace(/([,;])\s*([,;])+/g, '$1').replace(/\s{2,}/g, ' ').replace(/^[\s,;-]+|[\s,;-]+$/g, '').trim();
  // Split on separators but never inside decimals like "15,6" (comma between digits).
  const parts = t.split(/\s*(?:,(?=\s)|(?<!\d),|;|\|)\s*|\s+-\s+/).filter(Boolean);
  let proposed = ''; const rest = [];
  for (const p of parts) { const cand = proposed ? `${proposed}, ${p}` : p; if (len(cand) <= maxTitle) proposed = cand; else rest.push(p); }
  if (!proposed) { proposed = [...t].slice(0, maxTitle).join('').replace(/\s+\S*$/, ''); }
  let highlights = '';
  for (const p of rest) { const cand = highlights ? `${highlights}, ${p}` : p; if (len(cand) <= maxHighlights) highlights = cand; }
  return { original: String(title), proposedTitle: proposed, proposedItemHighlights: highlights, removed: [...new Set(removed)],
    lostFacts: lostFacts(title, proposed, highlights), titleChars: len(proposed), highlightsChars: len(highlights), needsHumanReview: true };
}

// ---------- CSV export helpers shared by every consumer (formula-injection safe).
/** Neutralises spreadsheet formulas: cells starting with = + - @ TAB CR (after optional whitespace) get a leading apostrophe. */
export function csvSafe(v) { const s = String(v ?? ''); return /^\s*[=+\-@]|^[\t\r]/.test(s) ? `'${s}` : s; }
/** RFC 4180 cell, always formula-safe. */
export function csvCell(v) { const s = csvSafe(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }
