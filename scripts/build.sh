#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
DIST="$ROOT/dist"

RAN_TESTS=" "
run_node_stage() {
  local stage="$1"
  shift
  printf '\n=== Pool Shed build: %s ===\n' "$stage"
  local test
  for test in "$@"; do
    RAN_TESTS="$RAN_TESTS$test "
    printf '→ %s\n' "$test"
    if ! node "$ROOT/scripts/$test"; then
      printf '\n✖ BUILD GATE FAILED [%s]: %s\n' "$stage" "$test" >&2
      exit 1
    fi
  done
  printf '✓ %s passed\n' "$stage"
}

run_node_stage "payment operations" test-payment-operations-v147.mjs

run_node_stage "workspace and sales safety" \
  test-egress-sync-v148.mjs \
  test-migration-014.mjs \
  test-migration-015.mjs \
  test-migration-016.mjs \
  test-delta-refresh-v149.mjs \
  test-record-saves-v149.mjs \
  test-migration-017.mjs \
  test-migration-018.mjs \
  test-migration-019.mjs \
  test-role-view-v150.mjs \
  test-migration-021.mjs \
  test-migration-022.mjs \
  test-migration-023.mjs \
  test-migration-024.mjs \
  test-finance-media-v151.mjs \
  test-migration-025.mjs \
  test-xero-ledger-push-v151.mjs \
  test-xero-handoff-ui-v151.mjs \
  test-migration-026.mjs \
  test-fleet-media-v152.mjs \
  test-fleet-ui-v152.mjs \
  test-migration-028.mjs \
  test-fleet-reminders-v153.mjs \
  test-migration-029.mjs \
  test-sales-invoicing-v154.mjs \
  test-frame-v155.mjs \
  test-orders-v156.mjs \
  test-customer-emails-v157.mjs \
  test-van-stock-v158.mjs \
  test-workspace-load-v158.mjs \
  test-customer-accounts-v159.mjs \
  test-core-stock-v160.mjs \
  test-profit-v161.mjs \
  test-locked-reads-v162.mjs \
  test-contracts-v163.mjs \
  test-monthly-pack-v164.mjs \
  test-web-shop-v165.mjs \
  test-navigation-v166.mjs \
  test-catalogue-paging-v167.mjs \
  test-speed-v168.mjs \
  test-look-pilot-v169.mjs \
  test-look-sales-v170.mjs \
  test-custom-items-v171.mjs \
  test-quote-editor-v172.mjs \
  test-quote-specs-v173.mjs \
  test-quote-customer-v174.mjs \
  test-quote-html-v175.mjs \
  test-look-all-v176.mjs \
  test-css-hygiene-v177.mjs \
  test-jump-to-v178.mjs \
  test-saved-views-v179.mjs \
  test-payment-reminders-v180.mjs \
  test-overhaul-foundations-v181.mjs \
  test-overhaul-lists-v182.mjs \
  test-overhaul-records-v183.mjs \
  test-overhaul-flows-v184.mjs \
  test-overhaul-wording-v185.mjs \
  test-quick-add-v186.mjs \
  test-customer-box-v187.mjs \
  test-favourites-v188.mjs \
  test-stock-flow-v189.mjs \
  test-fulfilment-tab-v190.mjs \
  test-premium-shell-v191.mjs \
  test-catalogue-list-v192.mjs \
  test-product-editor-v193.mjs \
  test-po-list-v194.mjs \
  test-po-receiving-v195.mjs \
  test-bundles-v196.mjs \
  test-stock-import-v197.mjs \
  test-product-data-v198.mjs \
  test-azzy-guide-v199.mjs \
  test-suppliers-v1100.mjs \
  test-fulfilment-flow-v1101.mjs \
  test-insights-credit-v1102.mjs \
  test-purchasing-plus-v1103.mjs \
  test-everyday-use-v1104.mjs \
  test-customers-plus-v1105.mjs \
  test-orders-plus-v1106.mjs \
  test-warehouse-plus-v1107.mjs \
  test-scan-and-rules-v1108.mjs \
  test-supplier-portal-v1109.mjs \
  test-supplier-links-v1110.mjs \
  test-market-prices-v1111.mjs \
  test-update-notice-v1112.mjs \
  test-market-tabs-v1113.mjs \
  test-order-summary-v1114.mjs \
  test-order-tidy-v1115.mjs \
  test-new-accounts-off-v1116.mjs \
  test-one-sign-in-v1119.mjs \
  test-action-tracker-v1122.mjs \
  test-to-order-v1123.mjs \
  test-status-override-v1124.mjs \
  test-line-discount-v1125.mjs \
  test-fast-start-v1126.mjs \
  test-live-check-v1127.mjs \
  test-error-reports-v1128.mjs \
  test-css-shrink-v1129.mjs \
  test-real-browser-wiring-v1130.mjs \
  test-no-unused-legacy-v1131.mjs \
  test-workspace-audit-v1451.mjs \
  test-commercial-audits-v146.mjs \
  test-audit-report-v1142.mjs \
  test-domestic-survey-v1143.mjs \
  test-audits-system-v1144.mjs \
  test-quote-looks-v1145.mjs \
  test-opening-screen-v1146.mjs \
  test-uninvoice-v1147.mjs \
  test-quote-experience-v1148.mjs \
  test-quote-editor-v1149.mjs \
  test-pool-sketch-v1150.mjs \
  test-layout-painting-v1151.mjs \
  test-pool-components-v1152.mjs \
  test-pool-life-v1153.mjs \
  test-hopper-v1154.mjs test-watercolour-life-v1155.mjs test-piano-removed-v1164.mjs test-natural-works-v1156.mjs test-investment-v1157.mjs test-extras-api-v1157.mjs test-design-scale-v1158.mjs test-life-motion-v1159.mjs test-life-finish-v1160.mjs test-garden-tools-v1161.mjs test-customer-insights-v1162.mjs test-welcome-cover-v1163.mjs test-audit-report-tidy-v1165.mjs test-change-requests-v1166.mjs test-bag-liner-template-v1167.mjs test-site-liner-v1168.mjs test-liner-design-v1169.mjs test-quote-delete-v1170.mjs test-pool-covers-v1171.mjs test-quote-ideas-v1172.mjs test-price-lists-v1173.mjs test-supplier-ranges-v1175.mjs test-merge-templates-v1176.mjs test-quote-audit-v1177.mjs test-standard-terms-v1178.mjs test-save-refusal-v1179.mjs test-slim-workspace-v1180.mjs \
  test-audit-device-recovery.mjs \
  test-quiet-shared-autosave-v1462.mjs \
  test-workspace-sync.mjs \
  test-fast-cold-start-v145.mjs \
  test-large-workspace-persistence-v1452.mjs \
  test-sales-order-safety-hotfix.mjs \
  test-sales-order-xero-copy-v145.mjs \
  test-sales-order-catalogue-chemical-v157.mjs \
  test-sales-order-quantity-layout-v158.mjs \
  test-sales-order-custom-price-apply-v159.mjs \
  test-sales-order-customer-discount-v160.mjs \
  test-product-import-shared-persistence-v161.mjs \
  test-shared-one-truth-v162.mjs \
  test-sales-order-line-delete-v147.mjs \
  test-sales-order-entry-cards-v147.mjs \
  test-sales-order-unification-v149.mjs \
  test-runtime-dead-code-v151.mjs \
  test-sales-order-vat-regression-v146.mjs \
  test-sales-order-subscriptions-v146.mjs

run_node_stage "purchasing" \
  test-supplier-command-workspace-v115.mjs \
  test-supplier-option-b-v151.mjs \
  test-supplier-onboarding-v148.mjs \
  test-supplier-funding-v149.mjs \
  test-purchase-custom-lines-v150.mjs \
  test-custom-po-catalogue-isolation-v153.mjs \
  test-purchase-order-filters-v152.mjs \
  test-purchase-order-command-v190.mjs \
  test-purchase-order-visual-guard-v190.mjs \
  test-purchase-returns-v190.mjs \
  test-purchase-order-parity-v200.mjs

run_node_stage "projects" \
  test-project-extra-quotes-v146.mjs \
  test-project-performance-v146.mjs \
  test-project-extra-sql-v146.mjs \
  test-project-hire-v145.mjs \
  test-project-labour-v146.mjs \
  test-project-live-commercial-v147.mjs \
  test-project-reporting-v153.mjs \
  test-project-settings-clean-v148.mjs \
  test-project-control-v144.mjs \
  test-project-email-v144.mjs \
  test-project-workspace-v143.mjs \
  test-project-profit-v142.mjs \
  test-project-engine.mjs \
  test-project-360-engine-v110.mjs

run_node_stage "quotes" \
  test-quote-editor-flow-v1412.mjs \
  test-quote-layers-v1411.mjs \
  test-quote-layout-v141.mjs \
  test-quote-layout-workspace-v141.mjs \
  test-quote-signatures-v140.mjs \
  test-quote-signing-flow-v140.mjs \
  test-quote-signing-api-v140.mjs \
  test-quote-refined-v139.mjs \
  test-quote-command-v138.mjs \
  test-quote-design-parity-v137.mjs \
  test-supabase-fresh-v134.mjs \
  test-business-media-v134.mjs \
  test-quote-process-authority-v133.mjs \
  test-quote-builder-v132.mjs \
  test-quotes-project-purchasing-v131.mjs \
  test-quote-studio-v131.mjs \
  test-quote-portal-v131.mjs \
  test-quote-workflows-v131.mjs

run_node_stage "authentication and backend compatibility" \
  test-login-command-v122.mjs \
  test-login-release-v122.mjs \
  test-origin-policy-v146.mjs \
  test-supabase-key-compat-v146.mjs \
  test-server-auth-hardening-v146.mjs \
  test-workspace-recovery-v155.mjs \
  test-safe-shared-workspace-v156.mjs

run_node_stage "Azzy" \
  test-deployment-lock-v1271.mjs \
  test-azzy-origin-policy.mjs \
  test-azzy-workspace-access-v151.mjs \
  test-azzy-resilience-v151.mjs \
  test-azzy-jarvis-final.mjs \
  test-azzy-poolshed-ready-final.mjs \
  test-azzy-brain-gateway.mjs \
  test-azzy-durable-memory.mjs

run_node_stage "responsive and accessibility" \
  test-responsive-release-v128.mjs \
  test-accessibility-shell-v1451.mjs \
  test-shell-polish-v146.mjs

printf '\n=== Pool Shed build: CSS ===\n'
node "$ROOT/scripts/build-css.mjs"
test -f "$ROOT/public/production-readiness-engine.js"

printf '\n=== Pool Shed build: assemble dist ===\n'
rm -rf "$DIST"
mkdir -p "$DIST"
cp -R "$ROOT/public/." "$DIST/"

SUPABASE_URL_VALUE="${SUPABASE_URL:-}"
SUPABASE_KEY_VALUE="${SUPABASE_PUBLISHABLE_KEY:-${SUPABASE_ANON_KEY:-}}"

python3 - "$DIST/config.js" "$SUPABASE_URL_VALUE" "$SUPABASE_KEY_VALUE" "${SECURE_WORKSPACE_WRITES:-false}" <<'PY'
import json,sys
path,url,key,secure=sys.argv[1:]
with open(path,'w',encoding='utf-8') as f:
    f.write('window.POOL_SHED_CONFIG = '+json.dumps({'supabaseUrl':url,'supabasePublishableKey':key,'secureWorkspaceWrites':secure.lower()=='true'})+';\n')
PY

# v1.129: ship the style sheet without comments and extra spacing (about 100 KB less). The readable copy stays in public/.
# Must run before the cache fingerprint below, so the fingerprint covers what is actually served.
node "$ROOT/scripts/minify-css.mjs" "$DIST/assets/css/app.css"

# v1.126: the offline cache keeps code until the cache name changes, so stamp it with a fingerprint of everything served
# (config.js included, so new Supabase settings reach devices too).
# Any change to any file, even without a version bump, gives devices a new cache and they fetch the new files.
node "$ROOT/scripts/stamp-cache.mjs" "$DIST"

# v1.117: the database tests run every database change in a throwaway PostgreSQL. They need the dev tools
# (npm install), which Vercel's build skips, so there they are skipped loudly; on the release Mac they must pass.
if [ -d "$ROOT/node_modules/@electric-sql/pglite" ]; then
  run_node_stage "database" \
    test-all-migrations-database-v1117.mjs \
    test-workspace-database.mjs \
    test-accounting-database.mjs \
    test-project-database.mjs
elif [ -n "${VERCEL:-}" ]; then
  printf '\n=== Pool Shed build: database ===\n! skipped on Vercel (dev tools not installed); they run on the release Mac\n'
else
  printf '\n✖ BUILD GATE FAILED [database]: dev tools missing. Run: npm install --no-save --ignore-scripts\n' >&2
  exit 1
fi

# v1.120: every other test in scripts/ runs too, so a new test can never be left out of the build by mistake.
# (The database tests above need the dev tools; the five browser tests (.cjs) need a real browser: npm run test:browser.)
REST=()
for path in "$ROOT"/scripts/test-*.mjs; do
  test=$(basename "$path")
  case "$RAN_TESTS" in *" $test "*) continue;; esac
  if [ ! -d "$ROOT/node_modules/@electric-sql/pglite" ] && grep -q "from '@electric-sql/pglite" "$path"; then continue; fi
  REST+=("$test")
done
if [ ${#REST[@]} -gt 0 ]; then run_node_stage "all other tests" "${REST[@]}"; fi

printf '\n=== Pool Shed build: runtime validation ===\n'
if ! node "$ROOT/scripts/validate-runtime.mjs" "$DIST"; then
  printf '\n✖ BUILD GATE FAILED [runtime validation]: validate-runtime.mjs\n' >&2
  exit 1
fi
printf '\n✓ Built and validated deployable application into %s\n' "$DIST"

# Deployment retrigger 2026-09-30 for Supplier Option B production release
