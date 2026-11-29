// @gitwithkamran/listing-policy: the single policy engine for Listing Doctor (web, Jira, API, MCP, skill).
// Pure ESM, zero dependencies, runs in browsers, Node and Forge.
import { RULES, PROMO_PHRASES, CLAIM_TERMS, COMPAT_PHRASES, THIRD_PARTY_BRANDS, FUNCTION_WORDS } from './rules.js';

export const VERSION = '1.0.0';
export { RULES };
export const DISCLAIMER = 'Automated checks against the listed rules only. Not an official marketplace compliance certification.';

/** NFKC, case-folded, accents removed: "Envío GRATIS" -> "envio gratis". */
export function fold(s) {
  return String(s ?? '').normalize('NFKC').normalize('NFD').replace(/\p{M}+/gu, '').toLocaleLowerCase('und');
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Whole-term match on folded text; a term may contain spaces, digits, '#', '%'.
function findTerm(foldedText, term) {
  const t = fold(term);
  const rx = new RegExp(`(?<![\\p{L}\\p{N}])${esc(t)}(?![\\p{L}\\p{N}])`, 'u');
  const m = rx.exec(foldedText);
  return m ? m.index : -1;
}
const langs = (language) => (language && language !== 'auto' ? [language, 'en'] : Object.keys(PROMO_PHRASES));
const msg = (rule, lang) => rule.suggestion[lang] || rule.suggestion.en;

function compatSpans(foldedTitle, languages) {
  // A compatibility clause runs from the phrase to the next separator ( , ; | / ( ) " - " ) or the end.
  const spans = [];
  for (const l of languages) for (const p of COMPAT_PHRASES[l] || []) {
    const rx = new RegExp(`(?<![\\p{L}\\p{N}])${esc(fold(p))}(?![\\p{L}\\p{N}])`, 'gu');
    let m;
    while ((m = rx.exec(foldedTitle))) {
      const start = m.index + m[0].length;
      const rest = foldedTitle.slice(start);
      const stop = rest.search(/[,;|/()]| - /);
      spans.push([start, stop < 0 ? foldedTitle.length : start + stop]);
    }
  }
  return spans;
}

function runCheck(rule, ctx) {
  const c = rule.check; const out = [];
  const L = langs(ctx.language);
  const titleF = fold(ctx.title);
  const allF = fold(`${ctx.title}\n${ctx.bullets.join('\n')}`);
  switch (c.type) {
    case 'max_length': {
      const n = [...String(ctx.title)].length;
      if (n > c.max) out.push({ evidence: `${n} characters (max ${c.max})` });
      break;
    }
    case 'promo_phrases': {
      for (const l of L) for (const [p, inSource] of PROMO_PHRASES[l] || []) {
        if (findTerm(titleF, p) >= 0) out.push({ evidence: `"${p}"${inSource ? ' (quoted in the policy)' : ''}`, term: p });
      }
      break;
    }
    case 'forbidden_chars': {
      const hit = [...new Set([...String(ctx.title)].filter((ch) => c.chars.includes(ch)))];
      if (hit.length) out.push({ evidence: `characters ${hit.join(' ')}` });
      break;
    }
    case 'decorative_chars': {
      // Allowed in identifiers (#4301, No.#) or measurements (<10, >5); flag other uses, and runs like << >> **.
      const t = String(ctx.title);
      const bad = [];
      for (const ch of c.chars) {
        const rx = new RegExp(esc(ch), 'g'); let m;
        while ((m = rx.exec(t))) {
          const next = t.slice(m.index + 1, m.index + 2);
          const idOrMeasure = (ch === '#' && /\d/.test(next)) || ((ch === '<' || ch === '>') && /[\d ]/.test(next) && /\d/.test(t.slice(m.index + 1, m.index + 4)));
          if (!idOrMeasure) bad.push(ch);
        }
      }
      if (bad.length) out.push({ evidence: `decorative use of ${[...new Set(bad)].join(' ')}` });
      break;
    }
    case 'word_repetition': {
      const stop = new Set(L.flatMap((l) => FUNCTION_WORDS[l] || []).map(fold));
      const counts = new Map();
      for (const w of titleF.match(/[\p{L}\p{N}]+/gu) || []) {
        if (stop.has(w) || /^\d+$/.test(w)) continue;
        counts.set(w, (counts.get(w) || 0) + 1);
      }
      const rep = [...counts].filter(([, n]) => n > c.max).map(([w, n]) => `${w}×${n}`);
      if (rep.length) out.push({ evidence: rep.join(', ') });
      break;
    }
    case 'claims': {
      const seen = new Set();
      for (const l of L) for (const t of CLAIM_TERMS[l] || []) {
        if (!seen.has(fold(t)) && findTerm(allF, t) >= 0) { seen.add(fold(t)); out.push({ evidence: `"${t}"`, term: t }); }
      }
      break;
    }
    case 'brand_mentions': {
      const spans = compatSpans(titleF, L);
      const own = ctx.ownBrand ? fold(ctx.ownBrand) : null;
      for (const b of THIRD_PARTY_BRANDS) {
        const bf = fold(b);
        if (own && (own === bf || own.includes(bf))) continue;
        const rx = new RegExp(`(?<![\\p{L}\\p{N}])${esc(bf)}(?![\\p{L}\\p{N}])`, 'gu'); let m;
        while ((m = rx.exec(titleF))) {
          const inCompat = spans.some(([s, e]) => m.index >= s && m.index < e);
          if (!inCompat) { out.push({ evidence: `"${b}" outside a compatibility statement`, term: b }); break; }
        }
      }
      break;
    }
    case 'min_bullets': {
      if (ctx.bullets.length < c.min) out.push({ evidence: `${ctx.bullets.length} bullet(s)` });
      break;
    }
    default: break;
  }
  return out;
}

/**
 * evaluate({ marketplace, title, bullets, language, ownBrand }) -> { findings, summary, disclaimer, engine }
 * - Amazon-specific verified rules (class "violation") apply only when marketplace === 'amazon'.
 * - Generic risks/optimisations apply everywhere; a generic rule is skipped if a marketplace rule of the same
 *   check type already ran (no duplicate promo findings on Amazon).
 */
export function evaluate({ marketplace = 'amazon', title = '', bullets = [], language = 'auto', ownBrand = null } = {}) {
  const mk = String(marketplace).toLowerCase();
  const ctx = { title: String(title), bullets: Array.isArray(bullets) ? bullets.map(String) : String(bullets).split('\n').filter(Boolean), language, ownBrand };
  const ran = new Set(); const findings = [];
  const applicable = RULES.filter((r) => r.marketplaces.includes(mk)).concat(RULES.filter((r) => r.marketplaces.includes('*')));
  for (const rule of applicable) {
    if (rule.marketplaces.includes('*') && ran.has(rule.check.type)) continue;
    ran.add(rule.check.type);
    for (const hit of runCheck(rule, ctx)) {
      findings.push({ rule_id: rule.id, class: rule.class, severity: rule.severity, evidence: hit.evidence,
        suggestion: msg(rule, language === 'auto' ? 'en' : language), source_url: rule.source?.url || null,
        verified_date: rule.source?.verified_date || null });
    }
  }
  const order = { violation: 0, risk: 1, optimization: 2 };
  findings.sort((a, b) => order[a.class] - order[b.class]);
  const summary = { violations: findings.filter((f) => f.class === 'violation').length, risks: findings.filter((f) => f.class === 'risk').length,
    optimizations: findings.filter((f) => f.class === 'optimization').length };
  return { findings, summary, disclaimer: DISCLAIMER, engine: `listing-policy@${VERSION}` };
}
