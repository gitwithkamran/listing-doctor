#!/usr/bin/env bash
# Pre-deploy gate for the #BuildHybridAI release. Prints no secret values. Exit 1 on any failure.
# Usage (from the web app folder): bash scripts/verify_release.sh
set -u
cd "$(dirname "$0")/.."
fail=0; ok(){ echo "PASS  $1"; }; bad(){ echo "FAIL  $1"; fail=1; }
PM="../../../PROJECT_MILLION/packages/listing-policy"

key=$(awk -F= '/^VITE_RECAPTCHA_SITE_KEY=/{v=$2; gsub(/["\r ]/,"",v); print v}' .env)
[[ "$key" =~ ^6L[0-9A-Za-z_-]{30,}$ ]] && ok "reCAPTCHA Enterprise site key present (format only)" || bad "reCAPTCHA site key missing or malformed"
grep -q '^VITE_RECAPTCHA_V3_SITE_KEY=.\+' .env && bad "a v3 key is also set: Enterprise must be the provider" || ok "no v3 key (Enterprise provider will be used)"

node "$PM/scripts/vendor.mjs" --check src >/dev/null 2>&1 && ok "vendored policy engine identical to listing-policy (drift check)" || bad "engine drift: run vendor.mjs"
(cd "$PM" && npm test --silent >/dev/null 2>&1) && ok "policy engine tests" || bad "policy engine tests"

rm -rf dist && node node_modules/vite/bin/vite.js build >/dev/null 2>&1 && ok "vite production build" || { bad "vite build"; exit 1; }
js=$(ls dist/assets/index-*.js)
[ -n "$key" ] && grep -q "$key" "$js" && ok "bundle uses the site key (public by design)" || bad "site key not in bundle"
# The Firebase SDK always contains code that READS self.FIREBASE_APPCHECK_DEBUG_TOKEN (comparison '=='); that is not a token.
# Fail on a real one: an assignment (single '=') or any UUID-shaped debug token anywhere in the bundle.
if grep -E -q 'FIREBASE_APPCHECK_DEBUG_TOKEN\s*=[^=]' "$js" || grep -E -qi '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}' "$js" || grep -q 'VITE_APPCHECK' "$js"; then
  bad "App Check debug token (assignment or UUID) present in production bundle"; else ok "no App Check debug token in bundle (SDK read-only check only)"; fi
grep -q "ReCaptchaEnterpriseProvider\|recaptcha-enterprise\|enterprise.js" "$js" && ok "Enterprise provider compiled in" || bad "Enterprise provider not found"
grep -q "max:75" "$js" && ok "75-character Amazon title limit in bundle" || bad "75-character limit missing"
grep -q "max:200" "$js" && bad "old 200-character limit still present" || ok "old 200-character limit gone"
grep -E -q "AIza[0-9A-Za-z_-]{35}" "$js" && echo "INFO  Firebase web API key present (public identifier, expected; restrict by referrer in Cloud console)"
git status --porcelain | grep -v '^?? video/' | grep -q . && bad "uncommitted changes (commit before deploy)" || ok "working tree clean"
[ $fail = 0 ] && echo "ALL GATES PASS: ready to deploy (App Check NOT yet enforced)" || echo "GATES FAILED: do not deploy"
exit $fail
