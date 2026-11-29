// Listing Doctor policy rules (data). Every rule carries its provenance.
// class: "violation"   = breaks a rule stated in an OFFICIAL marketplace policy page we verified (source + date below)
//        "risk"        = likely to cause problems (legal/claims/trademark), not a verified marketplace rule
//        "optimization"= best-practice suggestion only
// We never claim official compliance certification: a clean result means "no issues found by these rules".

export const AMAZON_TITLE_SOURCE = {
  url: 'https://sellercentral.amazon.com/help/hub/reference/external/GYTR6SYGFA5E3EQC',
  url_es: 'https://sellercentral.amazon.es/help/hub/reference/external/GYTR6SYGFA5E3EQC',
  title: 'Amazon Seller Central: Product title requirements and guidelines',
  verified_date: '2026-11-29',
  scope: 'All product types except media, all Amazon stores except Saudi Arabia, Egypt, Türkiye and the UAE (per the page)',
  applies_to: 'Listing a product for the first time; existing non-compliant titles may be auto-corrected or not appear in search (per the page)',
  effective_date: '2026-07-27',
  effective_date_source: 'https://sellercentral.amazon.es/help/hub/reference/external/GQHQGBTD7XB7EECN',
  excluded_stores: ['sa', 'eg', 'tr', 'ae'],
  excluded_product_types: ['media'],
};
// Official announcement (read by Claude on 2026-11-29, Spain store page, English text):
// "Effective July 27, 2026 ... product titles from 200 characters to 75 characters, including spaces ... Item highlights ...
//  125 characters, including spaces. You will have 200 characters ... in total across both fields ... all product types,
//  except for media product types, in all stores, except for Egypt, Saudi Arabia, Turkiye, and the United Arab Emirates."
// Also reported by ChatGPT (independent review 10): Seller Forums thread 145b6d0f-... (not read by Claude).
export const AMAZON_POLICY_CHANGE_SOURCE = {
  url: 'https://sellercentral.amazon.es/help/hub/reference/external/GQHQGBTD7XB7EECN',
  title: 'Amazon Seller Central: Changes to program policies (Update to product detail page rules policy)',
  verified_date: '2026-11-29', effective_date: '2026-07-27',
  corroboration: 'https://sellercentral.amazon.com/seller-forums/discussions/t/145b6d0f-999c-4555-896c-c694bda2e470 (reported by ChatGPT; not read by Claude)',
};
// Official bullet-point page (read 2026-11-29). "Best practices" are recommendations; the "Prohibited content" table is
// enforceable ("may be removed or updated"). Character limits vary by product type, so they are NOT checked here.
export const AMAZON_BULLETS_SOURCE = {
  url: 'https://sellercentral.amazon.es/help/hub/reference/external/GX5L8BF8GLMML6CX?locale=es-es',
  title: 'Amazon Seller Central: Product bullet point requirements',
  verified_date: '2026-11-29',
  not_checked: ['character limits (vary by product type)', 'content belonging in dedicated fields (fabric, care, country of origin)', 'numbers one to nine written in full'],
};
// Prohibited bullet content, transcribed from the official table. [term, in_source]; Spanish entries are our translations (in_source=false).
export const BULLET_SPECIAL_CHARS = ['™', '®', '€', '…', '†', '‡', '¢', '£', '¥', '©', '±', '~'];
export const BULLET_PLACEHOLDERS = ['not applicable', 'na', 'n/a', 'not eligible', 'yet to decide', 'to be decided', 'tbd', 'copy pending'];
export const BULLET_PLACEHOLDERS_INLINE = ['not applicable', 'not eligible', 'yet to decide', 'to be decided', 'tbd', 'copy pending'];
export const BULLET_PROHIBITED_CLAIMS = {
  en: [['eco-friendly', true], ['environmentally friendly', true], ['ecologically friendly', true], ['anti-microbial', true], ['anti-bacterial', true],
    ['made from bamboo', true], ['contains bamboo', true], ['made from soy', true], ['contains soy', true]],
  es: [['ecológico', false], ['ecológica', false], ['respetuoso con el medio ambiente', false], ['antimicrobiano', false], ['antibacteriano', false],
    ['hecho de bambú', false], ['contiene bambú', false], ['hecho de soja', false], ['contiene soja', false]],
};
export const BULLET_GUARANTEE_PHRASES = {
  en: [['full refund', true], ['if not satisfied, send it back', true], ['unconditional guarantee', true]],
  es: [['reembolso completo', false], ['si no estás satisfecho', false], ['garantía incondicional', false]],
};
export const BULLET_ABBREVIATIONS = ['qty', 'pkg', 'w/', 'approx.'];
// Title limits for other platforms: commonly published figures, NOT verified by us -> reported only as labelled risks.
export const PLATFORM_TITLE_LIMITS = { ebay: 80, etsy: 140, shopify: 255 };

// Marketplace identifiers -> { marketplace, store }. Store codes are ISO-like ('uk' for amazon.co.uk).
export const AMAZON_DOMAINS = { 'com': 'us', 'ca': 'ca', 'com.mx': 'mx', 'com.br': 'br', 'co.uk': 'uk', 'de': 'de', 'fr': 'fr', 'it': 'it', 'es': 'es',
  'nl': 'nl', 'se': 'se', 'pl': 'pl', 'com.be': 'be', 'ie': 'ie', 'com.tr': 'tr', 'ae': 'ae', 'sa': 'sa', 'eg': 'eg', 'in': 'in', 'co.jp': 'jp',
  'com.au': 'au', 'sg': 'sg' };
// SP-API marketplace IDs (developer-docs.amazon.com/sp-api/docs/marketplace-ids).
export const AMAZON_MARKETPLACE_IDS = { ATVPDKIKX0DER: 'us', A2EUQ1WTGCTBG2: 'ca', A1AM78C64UM0Y8: 'mx', A2Q3Y263D00KWC: 'br', A1F83G8C2ARO7P: 'uk',
  A1PA6795UKMFR9: 'de', A13V1IB3VIYZZH: 'fr', APJ6JRA9NG5V4: 'it', A1RKKUPIHCS9HS: 'es', A1805IZSGTT6HS: 'nl', A2NODRKZP88ZB9: 'se', A1C3SOZRARQ6R3: 'pl',
  AMEN7PMS3EDWL: 'be', A28R8C7NBKEWEA: 'ie', A33AVAJ2PDY3EV: 'tr', A2VIGQ35RCS4UG: 'ae', A17E79C6D8DWNP: 'sa', ARBP9OOSHTCHU: 'eg', A21TJRUUN4KGV: 'in',
  A1VC38T7YXB528: 'jp', A39IBJ37TRP1C6: 'au', A19VAU5U5O7RUS: 'sg' };
export const ITEM_HIGHLIGHTS_SOURCE = { ...AMAZON_TITLE_SOURCE, title: 'Amazon Seller Central: Product title requirements (FAQ: item highlights)',
  note: 'Item highlights provide an additional 125 characters (200 in total with the title, per the policy-change announcement); write comma-separated phrases, not full sentences; available when the title meets the 75-character limit' };
const UCPD = { url: 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32005L0029', title: 'EU Unfair Commercial Practices Directive 2005/29/EC (misleading claims)', verified_date: '2026-11-29' };
const TRADEMARK = { url: 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32017R1001', title: 'EU Trade Mark Regulation 2017/1001 (use of third-party marks)', verified_date: '2026-11-29' };
const AMAZON = ['amazon'];
const ALL_LANGS = ['en', 'es', 'fr', 'de', 'it'];

// Promotional phrases. The CATEGORY is prohibited by Amazon (verified); `in_source` marks phrases quoted on the page itself.
export const PROMO_PHRASES = {
  en: [['free shipping', true], ['100% quality guaranteed', true], ['sale', false], ['discount', false], ['best seller', false], ['bestseller', false], ['hot item', false], ['limited offer', false], ['cheap', false], ['cheapest', false]],
  es: [['envío gratis', true], ['calidad 100% garantizada', true], ['oferta', false], ['ofertas', false], ['descuento', false], ['rebajas', false], ['más vendido', false], ['envío gratuito', false], ['barato', false], ['barata', false]],
  fr: [['livraison gratuite', false], ['promo', false], ['soldes', false], ['meilleure vente', false], ['pas cher', false]],
  de: [['kostenloser versand', false], ['angebot', false], ['rabatt', false], ['bestseller', false], ['billig', false]],
  it: [['spedizione gratuita', false], ['offerta', false], ['sconto', false], ['più venduto', false], ['economico', false]],
};
// Unprovable / superlative / guarantee / health-eco claims -> RISK (UCPD), not a quoted Amazon rule.
export const CLAIM_TERMS = {
  en: ['best', '#1', 'number one', 'guaranteed', 'guarantee', 'cure', 'cures', 'eco-friendly', 'eco friendly', '100% safe', 'non-toxic', 'antibacterial', 'antimicrobial', 'fda approved', 'top rated'],
  es: ['mejor', 'el mejor', 'la mejor', 'mejores', 'nº1', 'número 1', 'garantizado', 'garantizada', 'garantizados', 'garantizadas', '100% seguro', '100% segura', 'ecológico', 'ecológica', 'antibacteriano', 'cura'],
  fr: ['meilleur', 'meilleure', 'numéro 1', 'garanti', 'garantie', '100% sûr', 'écologique', 'antibactérien'],
  de: ['beste', 'bester', 'bestes', 'nummer 1', 'garantiert', '100% sicher', 'umweltfreundlich', 'antibakteriell'],
  it: ['migliore', 'il migliore', 'numero 1', 'garantito', 'garantita', '100% sicuro', 'ecologico', 'antibatterico'],
};
export const COMPAT_PHRASES = {
  en: ['compatible with', 'fits', 'for use with', 'replacement for'],
  es: ['compatible con', 'apto para', 'repuesto para'],
  fr: ['compatible avec', 'adapté à', 'pour'],
  de: ['kompatibel mit', 'passend für', 'geeignet für'],
  it: ['compatibile con', 'adatto a', 'ricambio per'],
};
export const THIRD_PARTY_BRANDS = ['ryanair', 'vueling', 'easyjet', 'iberia', 'air europa', 'lufthansa', 'british airways', 'wizz air', 'volotea',
  'samsonite', 'american tourister', 'eastpak', 'apple', 'iphone', 'ipad', 'samsung', 'galaxy', 'nike', 'adidas', 'ikea', 'lego', 'sony', 'playstation',
  'nintendo', 'xbox', 'disney', 'marvel', 'dyson', 'bosch', 'philips', 'thermomix'];
// Words Amazon allows to repeat (prepositions, articles, conjunctions), per language.
export const FUNCTION_WORDS = {
  en: 'a an the and or but for of in on at to with by from as x'.split(' '),
  es: 'el la los las un una unos unas y o u e de del al en con para por sin a x'.split(' '),
  fr: 'le la les un une des et ou de du au aux en avec pour par sans à x'.split(' '),
  de: 'der die das ein eine einen und oder für mit von zu im in auf aus bei x'.split(' '),
  it: 'il lo la i gli le un una e o di del della in con per da su a x'.split(' '),
};

export const RULES = [
  { id: 'AMZ-TITLE-LEN-75', marketplaces: AMAZON, languages: ALL_LANGS, jurisdiction: 'all Amazon stores (see scope)', class: 'violation', severity: 'high',
    check: { type: 'max_length', field: 'title', max: 75 }, source: AMAZON_TITLE_SOURCE, exceptions: ['media product types', 'stores: SA, EG, TR, AE'],
    suggestion: { en: 'Shorten the title to 75 characters or fewer; move extra details to Item highlights/bullets.', es: 'Acorta el título a 75 caracteres o menos; pasa el resto a viñetas o «Item highlights».' } },
  { id: 'AMZ-TITLE-PROMO', marketplaces: AMAZON, languages: ALL_LANGS, jurisdiction: 'all Amazon stores (see scope)', class: 'violation', severity: 'high',
    check: { type: 'promo_phrases', field: 'title' }, source: AMAZON_TITLE_SOURCE, exceptions: [],
    suggestion: { en: 'Remove promotional phrases from the title.', es: 'Quita frases promocionales del título.' } },
  { id: 'AMZ-TITLE-CHARS', marketplaces: AMAZON, languages: ALL_LANGS, jurisdiction: 'all Amazon stores (see scope)', class: 'violation', severity: 'medium',
    check: { type: 'forbidden_chars', field: 'title', chars: ['!', '$', '?', '_', '{', '}', '^', '¬', '¦'] }, source: AMAZON_TITLE_SOURCE, exceptions: [],
    suggestion: { en: 'Remove the special characters ! $ ? _ { } ^ ¬ ¦ from the title.', es: 'Quita del título los caracteres ! $ ? _ { } ^ ¬ ¦.' } },
  { id: 'AMZ-TITLE-DECOR', marketplaces: AMAZON, languages: ALL_LANGS, jurisdiction: 'all Amazon stores (see scope)', class: 'risk', severity: 'low',
    check: { type: 'decorative_chars', field: 'title', chars: ['~', '#', '<', '>', '*'] }, source: AMAZON_TITLE_SOURCE,
    exceptions: ['identifiers like "Style #4301"', 'measurements like "<10 lb"'],
    suggestion: { en: 'Use ~ # < > * only in identifiers or measurements, never as decoration.', es: 'Usa ~ # < > * solo en identificadores o medidas, nunca como adorno.' } },
  { id: 'AMZ-TITLE-REPEAT', marketplaces: AMAZON, languages: ALL_LANGS, jurisdiction: 'all Amazon stores (see scope)', class: 'violation', severity: 'medium',
    check: { type: 'word_repetition', field: 'title', max: 2 }, source: AMAZON_TITLE_SOURCE, exceptions: ['prepositions, articles and conjunctions'],
    suggestion: { en: 'Use each word at most twice in the title (brand names included).', es: 'Usa cada palabra como máximo dos veces en el título (marcas incluidas).' } },
  { id: 'AMZ-IH-LEN-125', marketplaces: AMAZON, languages: ALL_LANGS, jurisdiction: 'all Amazon stores (see scope)', class: 'violation', severity: 'medium',
    check: { type: 'max_length', field: 'itemHighlights', max: 125 }, source: ITEM_HIGHLIGHTS_SOURCE, exceptions: ['media product types', 'stores: SA, EG, TR, AE'],
    suggestion: { en: 'Keep Item highlights to 125 characters or fewer.', es: 'Mantén los «Item highlights» en 125 caracteres o menos.' } },
  { id: 'AMZ-IH-PHRASES', marketplaces: AMAZON, languages: ALL_LANGS, jurisdiction: 'all Amazon stores (see scope)', class: 'optimization', severity: 'low',
    check: { type: 'sentence_style', field: 'itemHighlights' }, source: ITEM_HIGHLIGHTS_SOURCE, exceptions: [],
    suggestion: { en: 'Write Item highlights as short comma-separated phrases, not full sentences.', es: 'Escribe los «Item highlights» como frases cortas separadas por comas, no como oraciones completas.' } },
  { id: 'GEN-CLAIMS', marketplaces: ['*'], languages: ALL_LANGS, jurisdiction: 'EU', class: 'risk', severity: 'medium',
    check: { type: 'claims', field: 'all' }, source: UCPD, exceptions: ['claims you can prove with certification or evidence'],
    suggestion: { en: 'Remove superlatives/guarantees/health or eco claims unless you can prove them.', es: 'Quita superlativos, garantías o reclamos de salud/eco salvo que puedas demostrarlos.' } },
  { id: 'GEN-PROMO', marketplaces: ['*'], languages: ALL_LANGS, jurisdiction: 'marketplace practice', class: 'risk', severity: 'low',
    check: { type: 'promo_phrases', field: 'title' }, source: null, exceptions: [],
    suggestion: { en: 'Avoid promotional phrases in titles; most marketplaces disallow or downrank them.', es: 'Evita frases promocionales en el título.' } },
  { id: 'GEN-TRADEMARK', marketplaces: ['*'], languages: ALL_LANGS, jurisdiction: 'EU', class: 'risk', severity: 'high',
    check: { type: 'brand_mentions', field: 'title' }, source: TRADEMARK, exceptions: ['your own brand (pass ownBrand)', 'a genuine compatibility statement directly naming the compatible product'],
    suggestion: { en: 'Remove third-party brand names unless they state genuine compatibility ("compatible with iPhone 15").', es: 'Quita marcas de terceros salvo una compatibilidad real («compatible con iPhone 15»).' } },
  { id: 'AMZ-BULLET-PROHIBITED', marketplaces: AMAZON, languages: ALL_LANGS, jurisdiction: 'Amazon stores (official bullet page)', class: 'violation', severity: 'medium',
    check: { type: 'bullet_prohibited', field: 'bullets' }, source: AMAZON_BULLETS_SOURCE, exceptions: ['names, model numbers and measurements may use digits'],
    suggestion: { en: 'Remove prohibited bullet content (special characters, emojis, placeholders, ASINs, eco/antibacterial claims, guarantees, links or contact details, ALL CAPS, abbreviations, repeated bullets).',
      es: 'Quita el contenido prohibido de las viñetas (caracteres especiales, emojis, textos provisionales, ASIN, reclamos eco/antibacterianos, garantías, enlaces o datos de contacto, MAYÚSCULAS, abreviaturas, viñetas repetidas).' } },
  { id: 'AMZ-BULLET-COUNT-3', marketplaces: AMAZON, languages: ALL_LANGS, jurisdiction: 'Amazon best practice (official guideline, not a hard rule)', class: 'optimization', severity: 'low',
    check: { type: 'min_bullets', field: 'bullets', min: 3 }, source: AMAZON_BULLETS_SOURCE, exceptions: [],
    suggestion: { en: 'Amazon recommends at least three bullet points.', es: 'Amazon recomienda al menos tres viñetas.' } },
  { id: 'AMZ-BULLET-STYLE', marketplaces: AMAZON, languages: ALL_LANGS, jurisdiction: 'Amazon best practice (official guideline, not a hard rule)', class: 'optimization', severity: 'low',
    check: { type: 'bullet_style', field: 'bullets' }, source: AMAZON_BULLETS_SOURCE, exceptions: [],
    suggestion: { en: 'Start each bullet with a capital letter, no end punctuation, and a space between number and unit ("60 ml").',
      es: 'Empieza cada viñeta con mayúscula, sin punto final, y deja un espacio entre número y unidad («60 ml»).' } },
  { id: 'GEN-PLATFORM-TITLE-LEN', marketplaces: ['ebay', 'etsy', 'shopify'], languages: ALL_LANGS, jurisdiction: 'commonly published platform limit (NOT verified by us)', class: 'risk', severity: 'low',
    check: { type: 'platform_title_len', field: 'title' }, source: null, exceptions: ['limits vary by category and change; confirm in your seller account'],
    suggestion: { en: 'Shorten the title to the platform limit; confirm the current limit in your seller account.', es: 'Acorta el título al límite de la plataforma; confirma el límite actual en tu cuenta de vendedor.' } },
];
