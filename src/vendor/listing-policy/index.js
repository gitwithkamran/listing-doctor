// @gitwithkamran/listing-policy: the single policy engine for Listing Doctor (web, Jira, API, MCP, skill).
// Pure ESM, zero dependencies, runs in browsers, Node and Forge.
import { RULES, PROMO_PHRASES, CLAIM_TERMS, COMPAT_PHRASES, THIRD_PARTY_BRANDS, FUNCTION_WORDS, AMAZON_TITLE_SOURCE } from './rules.js';

export const VERSION = '1.1.0';
export { RULES, AMAZON_TITLE_SOURCE };
export const DISCLAIMER = 'Automated checks against the listed rules only. Not an official marketplace compliance certification.';
export const DISCLAIMER_ES = 'Comprobaciones automáticas frente a las reglas indicadas. No es una certificación oficial de cumplimiento del marketplace.';
export const KNOWN_MARKETPLACES = ['amazon', 'shopify', 'ebay', 'etsy'];

/** NFKC, case-folded, accents removed: "Envío GRATIS" -> "envio gratis". */
export function fold(s) {
  return String(s ?? '').normalize('NFKC').normalize('NFD').replace(/\p{M}+/gu, '').toLocaleLowerCase('und');
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRx = (t, flags = 'u') => new RegExp(`(?<![\\p{L}\\p{N}])${esc(fold(t))}(?![\\p{L}\\p{N}])`, flags);
const findTerm = (foldedText, term) => { const m = wordRx(term).exec(foldedText); return m ? m.index : -1; };
const langs = (language) => (language && language !== 'auto' ? [...new Set([language, 'en'])] : Object.keys(PROMO_PHRASES));
const len = (s) => [...String(s ?? '')].length;

// Localised evidence text (customer-facing). Keys -> (vars) => text.
const EV = {
  en: { length: (v) => `${v.n} characters (max ${v.max})`, phrase: (v) => `"${v.t}"${v.q ? ' (quoted in the policy)' : ''}`, chars: (v) => `characters ${v.c}`,
    decor: (v) => `decorative use of ${v.c}`, repeat: (v) => `repeated words: ${v.w}`, brand: (v) => `"${v.t}" outside a compatibility statement`,
    bullets: (v) => `${v.n} bullet(s)`, sentences: () => 'written as full sentences' },
  es: { length: (v) => `${v.n} caracteres (máximo ${v.max})`, phrase: (v) => `«${v.t}»${v.q ? ' (citado en la norma)' : ''}`, chars: (v) => `caracteres ${v.c}`,
    decor: (v) => `uso decorativo de ${v.c}`, repeat: (v) => `palabras repetidas: ${v.w}`, brand: (v) => `«${v.t}» fuera de una declaración de compatibilidad`,
    bullets: (v) => `${v.n} viñeta(s)`, sentences: () => 'redactado como oraciones completas' },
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

function runCheck(rule, ctx, outLang) {
  const c = rule.check; const out = []; const L = langs(ctx.language);
  const field = c.field === 'itemHighlights' ? ctx.itemHighlights : ctx.title;
  const fieldF = fold(field);
  const allF = fold(`${ctx.title}\n${ctx.itemHighlights}\n${ctx.bullets.join('\n')}`);
  switch (c.type) {
    case 'max_length': { const n = len(field); if (field && n > c.max) out.push(ev(outLang, 'length', { n, max: c.max })); break; }
    case 'promo_phrases': for (const l of L) for (const [p, q] of PROMO_PHRASES[l] || []) if (findTerm(fieldF, p) >= 0) out.push(ev(outLang, 'phrase', { t: p, q })); break;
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
    case 'word_repetition': {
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
        while ((m = rx.exec(allF))) { const a = m.index, b = a + m[0].length;
          if (!spans.some(([x, y]) => a >= x && b <= y)) { spans.push([a, b]); if (!out.some((o) => o === ev(outLang, 'phrase', { t }))) out.push(ev(outLang, 'phrase', { t })); } } }
      break;
    }
    case 'brand_mentions': {
      const spans = compatSpans(fieldF, L); const own = ctx.ownBrand ? fold(ctx.ownBrand) : null;
      for (const b of THIRD_PARTY_BRANDS) { const bf = fold(b); if (own && (own === bf || own.includes(bf))) continue;
        const rx = wordRx(b, 'gu'); let m;
        while ((m = rx.exec(fieldF))) { if (!spans.some(([s, e]) => m.index >= s && m.index < e)) { out.push(ev(outLang, 'brand', { t: b })); break; } } }
      break;
    }
    case 'min_bullets': if (ctx.bullets.length < c.min) out.push(ev(outLang, 'bullets', { n: ctx.bullets.length })); break;
    case 'sentence_style': { const t = String(field).trim(); if (t && (/[.!?]\s+\p{Lu}/u.test(t) || (/\.$/.test(t) && !/,/.test(t)))) out.push(ev(outLang, 'sentences')); break; }
    default: break;
  }
  return out;
}

/**
 * evaluate({ marketplace, store, productType, title, itemHighlights, bullets, language, ownBrand, reportLanguage })
 * - Amazon rules (class "violation") apply only for marketplace 'amazon', and NOT for excluded stores (SA, EG, TR, AE)
 *   or media product types: those cases return a note instead of conclusions.
 * - Unknown marketplaces get generic risks only, plus a note. Never a compliance conclusion.
 */
export function evaluate({ marketplace = 'amazon', store = null, productType = null, title = '', itemHighlights = '', bullets = [], language = 'auto', ownBrand = null, reportLanguage = null } = {}) {
  const mk = String(marketplace || '').toLowerCase();
  const outLang = reportLanguage || (language === 'es' ? 'es' : 'en');
  const ctx = { title: String(title ?? ''), itemHighlights: String(itemHighlights ?? ''), bullets: Array.isArray(bullets) ? bullets.map(String) : String(bullets).split('\n').filter(Boolean), language, ownBrand };
  const notes = [];
  let amazonApplies = mk === 'amazon';
  const st = store ? String(store).toLowerCase() : null;
  if (amazonApplies && st && AMAZON_TITLE_SOURCE.excluded_stores.includes(st)) { amazonApplies = false; notes.push(outLang === 'es' ? `La norma de títulos de Amazon no se aplica a la tienda ${st.toUpperCase()} (excepción oficial).` : `Amazon title rules do not apply to the ${st.toUpperCase()} store (official exception).`); }
  if (amazonApplies && productType && String(productType).toLowerCase() === 'media') { amazonApplies = false; notes.push(outLang === 'es' ? 'Productos de tipo media excluidos de la norma de títulos de Amazon (excepción oficial).' : 'Media product types are excluded from Amazon title rules (official exception).'); }
  if (amazonApplies) notes.push(outLang === 'es' ? 'Norma oficial para publicar un producto por primera vez; los títulos existentes que no cumplan pueden corregirse automáticamente o no aparecer en búsquedas. Fecha de entrada en vigor: no indicada en la página.' : 'Official rule for listing a product for the first time; existing non-compliant titles may be auto-corrected or not appear in search. Effective date: not stated on the page.');
  if (!KNOWN_MARKETPLACES.includes(mk)) notes.push(outLang === 'es' ? `Sin reglas verificadas para «${marketplace}»: solo se muestran riesgos generales, no conclusiones de cumplimiento.` : `No verified rules for "${marketplace}": only generic risks are shown, no compliance conclusions.`);
  else if (mk !== 'amazon') notes.push(outLang === 'es' ? `Aún no hay reglas oficiales verificadas para ${mk}: solo riesgos generales.` : `No verified official rules for ${mk} yet: generic risks only.`);
  const ran = new Set(); const findings = [];
  const specific = amazonApplies ? RULES.filter((r) => r.marketplaces.includes('amazon')) : [];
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
    optimizations: findings.filter((f) => f.class === 'optimization').length, titleChars: len(ctx.title), itemHighlightsChars: len(ctx.itemHighlights) };
  return { findings, summary, notes, amazonRulesApplied: amazonApplies, disclaimer: outLang === 'es' ? DISCLAIMER_ES : DISCLAIMER, engine: `listing-policy@${VERSION}` };
}

// ---------- Facts: numbers+units, measurements, model codes and capitalised tokens that must survive a rewrite
export function extractFacts(text) {
  const t = String(text ?? '').normalize('NFKC');
  const facts = new Set();
  for (const m of t.matchAll(/(?<![#º°\d])\d+(?:[.,]\d+)?\s?(?:x\s?\d+(?:[.,]\d+)?\s?){0,2}(?:cm|mm|m|kg|g|l|ml|w|v|mah|gb|tb|in|inch|pulgadas|"|%)?(?![\p{L}])/giu)) facts.add(fold(m[0].replace(/\s+/g, '')));
  for (const m of t.matchAll(/\b[A-Z]{1,5}-?\d{2,6}[A-Z]?\b/g)) facts.add(fold(m[0]));
  return [...facts].filter((f) => f.length > 0);
}
/** Which facts of the original are missing from the proposed title + highlights. */
export function lostFacts(original, proposedTitle, proposedHighlights = '') {
  // Whitespace-insensitive, but a decimal must stay intact: "15,6" is lost if the text only has "15, 6".
  const have = fold(`${proposedTitle} ${proposedHighlights}`).replace(/(\d),\s+(\d)/g, '$1, $2').replace(/\s+/g, ' ');
  const haveTight = have.replace(/(?<!,) /g, '');
  return extractFacts(original).filter((f) => !haveTight.includes(f.replace(/\s+/g, '')));
}

/**
 * Deterministic title migration for Amazon's 75-character rule (a DRAFT for human review, never auto-published):
 * removes promotional phrases, unsupported claims, forbidden characters and third-party brands outside compatibility
 * clauses, then keeps the leading comma-separated segments that fit in 75 chars; the rest becomes an Item highlights
 * draft (<= 125 chars). Reports facts that could not be kept.
 */
export function migrateTitle(title, { language = 'auto', maxTitle = 75, maxHighlights = 125, ownBrand = null } = {}) {
  const L = langs(language); let t = String(title ?? '').normalize('NFKC');
  const removed = [];
  const strip = (term) => { const rx = new RegExp(`(?<![\\p{L}\\p{N}])${esc(term)}(?![\\p{L}\\p{N}])`, 'giu'); if (rx.test(t)) { removed.push(term); t = t.replace(rx, ' '); } };
  // Longest phrases first, so "la mejor" goes before "mejor" (no dangling articles like "LA Sartén").
  const terms = [...new Set([...L.flatMap((l) => (PROMO_PHRASES[l] || []).map(([p]) => p)), ...L.flatMap((l) => CLAIM_TERMS[l] || [])])].sort((a, b) => b.length - a.length);
  for (const term of terms) strip(term);
  const spans = compatSpans(fold(t), L);
  for (const b of THIRD_PARTY_BRANDS) {
    const own = ownBrand && fold(ownBrand).includes(fold(b)); if (own) continue;
    const m = wordRx(b, 'u').exec(fold(t));
    if (m && !spans.some(([s, e]) => m.index >= s && m.index < e)) strip(b);
  }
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
