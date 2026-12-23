# Pool Shed release log

Status words: Working · Repaired · New · Tested locally · Deployed · Verified in production · Blocked · Outstanding.

---

## Phase 0 · Protect live data · started 19 Nov 2026

| # | Step | Status | Evidence |
|---|---|---|---|
| 0.1 | Local copy under git; baseline committed and tagged `v1.47.6-baseline` | **Done** | 860 files, commit `a96f48f` |
| 0.2 | Backups folder and secrets file excluded from git | **Done** | `.gitignore`: `backups/`, `.env.*.local` |
| 0.3 | Backup, fingerprint, compare and verify tools | **New · Tested locally** | `scripts/phase0/`; mock Supabase test (paging, revision limit, nested files, zero writes, tamper detection) |
| 0.4 | Existing build-gate tests on baseline | **Tested locally** | 83/83 pass |
| 0.5 | Full `pg_dump` of live database | **Done** | 120 MB custom-format dump + 495 KB schema SQL; 105 tables of data (58 public, auth, storage, realtime, vault); no errors |
| 0.6 | JSON export + live fingerprint | **Done** | 62 tables, 4 auth users, newest 5 revisions + index of all 314 |
| 0.7 | Storage file backup | **Done** | 4 buckets; 36 files, 90.7 MB (all in customer-media) |
| 0.8 | Backup integrity check, off-site copies ×2 | Integrity **PASS** (100 files); off-site copies **Outstanding** · owner | `backups/2026-11-19_22-39-32-production` (290 MB) |
| 0.9 | Restore drill into staging, fingerprint PASS | **Done · PASS** | Separate staging project (held only an empty Pool Shed schema, 0 rows, before the drill). Restored `auth.users` and the `public` schema from the pg_dump: 0 errors, 105 s. Snapshot fingerprint identical (`6b8eb341…`); all 58 public tables have identical row counts. Live unchanged (last save 20:56:45). |
| 0.10 | Compare with GitHub `main` and the v1.47.7 work (`d6a4d29`) | **Blocked** · repository URL and access needed | — |
| 0.11 | Vercel env var names inventory (names only) | **Outstanding** · needs owner | Vercel → Settings → Environment Variables |

### Live fingerprint

The full figures (record counts, money totals, fingerprint hash, project references) are kept **only** in the private backup folder: `backups/2026-11-19_22-39-32-production/LIVE-FINGERPRINT-PRIVATE.md` (git-ignored). This repository is public, so business figures stay out of it.

| Measure | Value |
|---|---|
| Snapshot updated_at | 2026-11-19 20:56:45 UTC |
| Snapshot size | 7.9 MB as text (868 KB compressed in Postgres); 48 sections |
| Duplicate record IDs | none |
| Revisions table | 314 rows, 210 MB (oldest 27 Sep 2026) |
| Whole database | 229 MB of 500 MB free-plan limit |

Staging follow-ups before Phase 1 testing: the `public` reset removed staging's storage policies and the `ps_on_auth_user_created` trigger on `auth.users`. Re-apply them from `pool-shed-schema.sql` before running the app against staging. Staging storage files are not yet copied.

Note: the older per-entity tables (`customers`, `products`, `sales_orders`, `stock_movements`, …) exist but are **empty**. All live business data is in the snapshot.

---

## Phase 1 · v1.48.0 egress fix · branch `phase-1-egress` · 19 Nov 2026

| # | Change | Status | Evidence |
|---|---|---|---|
| 1.1 | Sync checks only `updated_at` every 8 s while visible; full download only when another user saved; skipped while editing/saving | **New · Tested locally** | `scripts/test-egress-sync-v148.mjs`: idle hour = 450 stamp checks, 0 full downloads (was 720) |
| 1.2 | Realtime subscription on `workspace_snapshots` removed | **New · Tested locally** | Live publication was empty, so no behaviour is lost |
| 1.3 | Quote engagement refresh pauses while hidden | **New · Tested locally** | — |
| 1.4 | Logo 420 KB → 50 KB; design labs undeployed; `vercel.json` duplicate key removed | **New · Tested locally** | — |
| 1.5 | Version 1.48.0, new service-worker cache name | **New** | — |
| 1.6 | Build gate | **Tested locally** | 84/84 pass; CSS build and runtime validation pass |
| 1.7 | Staging repaired (login trigger, storage policies) | **Done** | staging only |
| 1.8 | Browser test on staging (owner's Chrome, measured with pg_stat_statements on staging) | **Tested on staging · PASS** | Idle 2 min: 10 stamp checks, 0 full downloads. Background tab: 0 requests. Simulated other-user save: tab synced on focus. That run exposed two bugs, fixed in `b4ca345`. Final run, about 2 h 40 min open: **1,213 stamp checks, 1 full download (initial load), 0 saves**, no new notifications. The old code would have made ~1,940 full downloads (~0.95 GB compressed). |
| 1.8a | Daily duplicate stock-count reminders forcing a full save | **Repaired · Tested on staging** | 45 duplicates in live data; key no longer includes the day |
| 1.8b | Simultaneous refresh triggers downloading 2–3 times | **Repaired · Tested on staging** | single in-flight lock |
| 1.8c | Committed `dist/` folder on GitHub is stale (older than `public/`); Vercel rebuilds it on deploy, so it is unused | **Outstanding** · remove from git in Phase 2 | found 20 Nov 2026 |
| 1.9 | Deploy to production and measure Supabase egress for 48 h | **Deployed 20 Nov 2026** · 48 h measurement **Outstanding** | PR #46 merged (`5453909`); live serves cache `pool-shed-v1.48.0-egress-r2`, 50 KB logo and the new sync code. Baseline at 08:20 UTC (stats since 19 Nov 16:26): 835 full-snapshot downloads and 11 stamp checks. Check again on 22 Nov: full downloads should grow only when someone saves; the stamp checks take over. |

Measured on live data (read-only): one old check = 7.07 MB (0.49 MB gzip); one new check = 51 bytes. The 11.51 GB overage ≈ 34 tab-hours of the old poll.

---

## Phase 2 · Database safety and size · branch `phase-2-db-safety` · 20 Nov 2026

| # | Change | Status | Evidence |
|---|---|---|---|
| 2.1 | Migration `014` replaces the never-applied `013`: keeps its safety rules (active-staff check, refuse to erase an established list, revisions index), **without** turning realtime back on | **New · Tested on staging** | `scripts/phase2/test-014-staging.sql`, run as a real staff account, every case rolled back: normal save, new customer and reordered receipts accepted; erase all customers, changed or removed receipt, duplicate receipt id, negative stock refused; stale save returns a conflict for the app to merge |
| 2.2 | Goods-in history check by hash instead of comparing every entry with every other (F5) | **New · Tested on staging** | 5,000 entries: old check 26.6 s (saves would time out), new 0.08 s. Today's data: 0.24 s. Normal save 0.85 s |
| 2.3 | Revision retention (F2): keep the newest 20, everything from 7 days, one a day to 90 days, one a month after; runs on the first save of each day | **New · Tested on staging** | Staging: 315 → 40 copies (oldest still 27 Sep); database 225 MB → **49 MB** after `VACUUM FULL`. One-off first run 11.6 s + 7.5 s vacuum, so on live it runs by hand at a quiet time |
| 2.4 | Rollback | **Ready** | `database/014-rollback.sql`, captured from live before any change |
| 2.5 | Hide costs and margins from Engineer accounts (F3) | **Deferred to Phase 3**, by decision | Live has 4 users, all Admin; nobody is exposed today. Stripping fields from one shared document is risky: an engineer's save would write the stripped copy back and could erase costs. Per-table security in Phase 3 does it properly. Until then: **do not give Engineer accounts to anyone who must not see costs** |
| 2.6 | `dist/` no longer tracked in git (121 stale files) | **Done** | `scripts/build.sh` deletes and rebuilds it; Vercel builds on deploy |
| 2.7 | Build-gate guard for 014 (no realtime, both save paths validated, prune staff-proof) | **New · Tested locally** | `scripts/test-migration-014.mjs` |
| 2.8 | Apply 014 to live, run the first clean-up, measure | **Deployed · Verified in production** 20 Nov 2026, 09:15 UTC | Pre-checks: live functions identical to the rollback capture; every pruned copy predates 12 Nov, so all are in the 19 Nov pg_dump. Applied with no errors; 4 Admin memberships unchanged; realtime still off. Clean-up: 315 → 40 copies (oldest 27 Sep) in 23.9 s, `VACUUM FULL` 8.8 s. **Database 230 MB → 51 MB.** Snapshot identical before and after (same md5 and counts). Rolled-back test save as a real admin: 0.99 s, accepted; rolled-back wipe of all products: refused by the safety lock. Daily retention now runs on the first save of each day. |
| 2.9 | Continuity check: every record from the 19 Nov backup still present on live | **PASS** 20 Nov 2026 | New `scripts/phase0/continuity-check.mjs` (allows new records and edits, fails on any missing record; tested against a copy with one customer removed). Live vs 19 Nov backup: 27 sections, 0 missing, including all customers, products, sales and purchase orders, receipts and audit history |

---

## Phase 3.1 · Per-record shadow store · migration `015` · 20 Nov 2026

| # | Change | Status | Evidence |
|---|---|---|---|
| 3.1a | `ps_records` (each record stored exactly as written), `ps_settings`, per-record `ps_record_history`, `ps_record_sync_issues`; service role only | **New · Tested on staging** | Backfill: 14,443 records + 9 settings in 2.9 s; `ps_records_verify` ok on all 48 sections (same records, content and order) |
| 3.1b | Trigger mirrors every save from every path, writing only changed records | **New · Tested on staging** | `scripts/phase3/test-015-staging.sql`, rolled back: edit, delete, add, reorder, setting change, id-less stock and supplier edits, Quote Studio path. History correct (one row per real change; none for reorders), versions increment, verify ok after each |
| 3.1c | A broken mirror never blocks a save | **Tested on staging** | Record table hidden mid-test: save succeeded, problem logged |
| 3.1d | Cost per save | **Measured** | Mirror step alone: ~0.2 s with nothing changed, ~0.25 s for a customer edit, ~0.45 s for a product edit (saves run in the background) |
| 3.1e | Server functions read single records | **Moved** to 3.2 (project tools) and Phase 7 (Azzy) | See PHASE-3-PLAN.md §3.1 |
| 3.1f | Build-gate guard | **New · Tested locally** | `scripts/test-migration-015.mjs` |
| 3.1g | Apply to live | **Deployed · Verified in production** 20 Nov 2026, 10:10 UTC | Private before-copy taken; continuity check PASS. Applied with no errors in 3.2 s: 14,438 records + settings mirrored; `ps_records_verify` ok on all 48 sections; snapshot byte-identical (same md5); staff cannot read the new tables; 0 sync issues. Rolled-back test saves as an admin: about 1.4–1.6 s with the mirror against 0.7 s without (first cold run 5.6 s). Saves run in the background; the per-save cost falls in 3.3, when saves become per-record. |
| 3.1h | **Mirror trigger switched off on live** (owner approved), 20 Nov 2026 ~11:35 UTC | **Paused** | Staging test showed saves timing out (8 s limit). Live app saves were already 5.8–7.9 s on the database (pg_stat_statements, 5 saves) because every save uploads and re-parses the whole 7.4 MB workspace; the mirror adds ~0.8 s. No live saves happened while it was on (none since 08:18), so nothing was lost. `alter table workspace_snapshots enable trigger zz_ps_records_mirror` turns it back on; a full re-mirror is needed first. Root fix: per-record saves (3.3). |

---

## v1.49.0 · Phase 3.2 + 3.3 · changes-only refresh and per-record saves · branch `phase-3-2-delta-refresh` · 20 Nov 2026

| # | Change | Status | Evidence |
|---|---|---|---|
| 3.2a | `016`: change feed `ps_records_changes` (permission-checked, kill switch `delta_refresh`, full-download fallback) | **New · Tested on staging** | `scripts/phase3/test-016-delta-staging.mjs`: 11 kinds of real save rebuilt with the app's own code, all **identical** to the server; 0.3–85 KB instead of 7.4 MB |
| 3.2b | `016`: saved revision stamp kept (bug on live since before Phase 0: a user's second quick save was rejected as "Another user saved first" and triggered a 7 MB download) | **Repaired · Tested on staging** | returned stamp = stored stamp; back-to-back saves accepted; stale saves still refused |
| 3.3a | `017`: `ps_workspace_save_changes` applies only changed records; per-record clash detection; same permission, lock and safety rules as the full save; kill switch `record_saves` | **New · Tested on staging** | `scripts/phase3/test-017-record-saves-staging.mjs`: 2.3 KB sent instead of 7.4 MB; two tabs editing different records from the same old copy both kept; same record reported as a clash and nothing overwritten; record copy verified |
| 3.3b | Whole-workspace safety copies at most every 10 minutes (per-record history covers every change in between) | **New · Tested on staging** | — |
| 3.3c | App: exact server copy kept; changed records worked out with an order-independent comparison; full save and full download remain as fallbacks | **New · Tested locally and in a real browser** | `test-delta-refresh-v149`, `test-record-saves-v149`, guards `test-migration-016/017`; build gate passes |
| 3.3d | Real browser on staging (owner's Chrome) | **Tested on staging · PASS** | Database timing: per-record saves avg 0.55 s (a full save of the same data: 8.0 s, timed out). Second tab picked up the change via the feed in 15 ms. Owner's two-window test: worked |
| 3.3e | Deploy | **Database deployed · verified** 20 Nov 2026 ~11:58 UTC; app **deployed** via PR #49 (`c9b4cd8`): live serves cache `pool-shed-v1.49.0-delta-r1`; build and Vercel checks green; post-deploy: record copy exact, 0 sync issues, both switches on, data unchanged. First real saves still to be reviewed | Private before-copy; continuity check PASS; 016+017 applied with no errors; record copy exact; mirror switched back on; rolled-back live tests: per-record save 1.2 s (incl. safety copy), feed 1.5 KB, old-app full save 1.9 s with mirror on, 0 sync issues; data fingerprint unchanged (`abb0e2aa…` snapshot md5) |

---

## Phase 3.4 · role-based visibility · branch `phase-3-followups`

| # | Change | Status | Evidence |
|---|---|---|---|
| 3.4a | `018`: staff cannot change their own role, permissions, active status or sign-in email (any signed-in user could previously make themselves Admin) | **Deployed · Verified in production** 20 Nov 2026 | Staging and live (rolled back): a temporary Engineer was refused promotion to Admin and could still edit their own details; admins unaffected; live profiles unchanged (4, all Admin, all active) |
| 3.4b | `019`: role-filtered load (`ps_workspace_load`) and change feed; restricted saves restore every hidden field from storage; hidden records/sections refused; full save refused for restricted roles; the app's 8 roles accepted by the database (it only accepted 6, so Accounts/Sales/Purchasing/Management could not be saved) | **New · Tested on staging** | `scripts/phase3/test-019-roles-staging.mjs` (rolled back): Admin, Accounts, Sales, Warehouse, Engineer, checked with an independent scan of everything returned (load and feed). No forbidden field reached a restricted role; every save left hidden fields unchanged. Found and fixed during testing: notification read markers embedding cost wording; an ambiguous function overload. Restricted load about 2 s (Admin 0.35 s) after performance work (was 10 s) |
| 3.4c | App v1.50.0: loads through `ps_workspace_load`; works out changes on the permitted view; restricted roles never full-save; Azzy reads as the user (not the service key) with finance documents for finance roles only; project AI review and Quote Studio staff actions require a cost-seeing role; job form "Assigned engineers" | **New · Tested locally and in a real browser** | Build gate passes (new `test-role-view-v150`, `test-migration-019`; project AI refuses Engineer/Warehouse). Owner's Chrome on staging as a temporary Engineer: 1 assigned job, 3 linked orders, no quotes, no real costs; the server sent no hidden fields (the margins and "Draft" seen in memory are app defaults); direct read refused; a job note saved and hidden margins (20, not the default 25) and payments were byte-identical afterwards |
| 3.4d | `020`: staff can no longer read the raw workspace directly (stamp only) | **Tested on staging** · apply to live only after every tab runs v1.50 | A v1.49 tab could not load on staging once 020 was applied, which confirms the ordering |
| 3.4e | Deploy | **019 deployed · verified on live** 20 Nov 2026 ~15:35 UTC; app v1.50 **deployed** via PR #50 (`6345f44`; live cache `pool-shed-v1.50.0-roles-r1`, checks green; post-deploy: data unchanged, record copy exact, 0 sync issues); 020 **after** all tabs run v1.50 | Private before-copy; continuity PASS; 019 applied without errors (10 functions, one `ps_redact_item`, roles widened); rolled-back live checks: Admin sees everything and saves normally; temporary Engineer received 0 forbidden field names (1 job, 3 orders, 0 quotes), its save worked and hidden data (project margins, order payments and line costs, product costs) was unchanged; record copy ok; data fingerprint unchanged |

---

## Phase 3.5 · record store as source of truth

| # | Change | Status | Evidence |
|---|---|---|---|
| 3.5a | `021`: `ps_workspace_document` (whole workspace from records) and a check function | **New · Tested on staging**; live proven **read-only** (function not yet on live) | Staging: identical, 48 sections, rebuild 1.6–1.9 s. Live read-only query: identical, 48 sections, 1.5 s |
| 3.5c | Stop rewriting the document per save; cached document; nightly archive | **Planned for ~4 Dec 2026** (two clean weeks after 3.3) · owner go-ahead | design in PHASE-3-PLAN.md |

---

## Operations O1/O2 · purchases, payment runs and the Pool Shed ledger · branch `ops-o1-purchasing-ledger`

| # | Change | Status | Evidence |
|---|---|---|---|
| O1a | `022` ledger foundation: balanced, permanent postings; reversals; closed months; finance roles only | **New · Tested on staging** | `scripts/ops/test-022-ledger-staging.sql` (rolled back): all rules hold; trial balance 0.00 |
| O1b | `023` record purchases and payment runs with controls (pro-forma paid up front; on-account due on terms; unique supplier invoice; job or category; VAT check; copy before payment; approval by a different person at or above £1,000; runs approved by a different person) | **New · Tested on staging** | `scripts/ops/test-023-purchases-staging.sql` (rolled back): every control holds; the books balance |
| O1c | `024` private finance file storage (supplier invoices and receipts, finance roles only) and the screen lists | **New · Tested on staging** | `test-finance-media-v151` (Sales, Warehouse, Engineer and Office refused; Admin and Accounts allowed) |
| O1d | v1.51.0 screens: Accounting → **Record a Purchase**, **Payment Runs** | **New · Tested in a real browser on staging** | Pro-forma purchase paid at purchase; on-account due on Net 30; duplicate refused; copy-missing hold; run created, approved by a second admin, marked paid; bill £0 owed; payment list correct. Uploads need the Vercel API (not available in the local preview), so they are tested by the role test and get a final check on the Vercel preview |
| O1e | Xero hand-off **ready, not linked** (owner decision): `025` outbox with exact Xero payloads and problem checks; account-code and VAT mapping; opening balances import (never sent back to Xero); sender `server/xero-ledger-push.js` behind three locks (server live mode, Xero connection, `xero_push` switch, all closed) | **New · Tested on staging and with a fake Xero** | `scripts/ops/test-025-xero-outbox-staging.sql` (rolled back): held with reasons; ready after codes and contacts; payments wait for bills; opening balances not queued; trial balance 0.00. `test-xero-ledger-push-v151`: nothing sent while off or unlinked; bills before payments; retries never duplicate. `test-xero-handoff-ui-v151`: Aged Payables CSV read correctly; unknown suppliers listed, never guessed. Real browser on staging: Xero Sync shows "Not linked"; confirming an account code cleared that problem. Go-live steps: `docs/XERO-GO-LIVE.md` |

Note: staging now holds a few posted test documents (PINV-000001/2, SPAY-000001/2, RUN-000001). By design they cannot be deleted; they are labelled "(UI test)".
| O1f | **Database released to live** 20 Nov 2026 (021–025), Xero **not linked** | **Deployed · verified on live** | Private data and schema backup; continuity PASS. 021–025 applied without errors; `xero_push` off; `finance-media` private. Ledger, purchase and Xero tests run on live and rolled back: every rule and control held, trial balance 0.00. Afterwards: 0 ledger documents, 0 runs, empty outbox; data unchanged. App v1.51 **deployed** via PR #51 (`0d57276`; live cache `pool-shed-v1.51.0-ledger-r1`, checks green). Live upload check: a test PDF uploaded to private finance storage, opened through a signed link, then archived; no ledger entry created; `xero_push` still off |

---

## Vans & Fleet · v1.52.0 · branch `fleet-vans`

| # | Change | Status | Evidence |
|---|---|---|---|
| F1 | `026` van register, compliance (MOT, tax, insurance, service, breakdown), van supplies, monthly report, damage, sign-off | **New · Tested on staging** | `scripts/ops/test-026-fleet-staging.sql` (rolled back): plate formatting and duplicate refused; due states; engineers see only their van (no policy number) and cannot add vans; report needs mileage (never backwards), every check answered, notes on problems, damage photos, supplies counted, signature; locked after submit; send back needs a reason; sign-off by a different person; damage closed with a note |
| F2 | `027` private van photo and document storage; per-van permission using the user's own sign-in; read-only supplies list | **New · Tested** | `test-fleet-media-v152` (engineers: own-van photos and signatures only; managers: documents and removal) |
| F3 | v1.52.0 screens: Vans & Fleet menu; van register with compliance colours and UK-style plate; add and edit van with supplies list and documents; engineer's monthly report (OK / Problem checks, damage with photos, supplies count, signature pad); manager review, sign-off or send back; print / save as PDF | **New · Tested in a real browser on staging** | Added PB21 VAN through the form (plate formatted; tax overdue and MOT due soon shown). Report filled at speed: 18 checks, 1 problem with note, mileage, supplies all saved. Two bugs found and fixed: mileage cleared on redraw; quick edits overwriting each other's save. Signing and submitting use the upload service (Vercel only), so they are proven by the database tests and get a live check after release |
| F4 | Release to live | **Database deployed · verified on live** 20 Nov 2026 (026, 027); app **deployed** via PR #52 (`38def03`; live cache `pool-shed-v1.52.0-fleet-r1`, checks green). Live upload check: a signature and a damage photo uploaded to private fleet storage, opened through signed links, then archived; no van or report created. Note: an already-open tab shows the new section after one normal reload, as with every app update | Schema backup first. Fleet tests run on live and rolled back: every rule held; afterwards 0 vans, 0 reports, profiles unchanged. Same check: today's first real staff save (17:14) was a per-record save (2.3 s against 7.1 s for the old full saves); record copy exact; 0 sync issues; continuity PASS |

---

## Van report reminders · v1.53.0 · branch `fleet-reminders`

| # | Change | Status | Evidence |
|---|---|---|---|
| F5 | `028` reminder schedule (engineers on the 1st, then every 3 days while outstanding, and straight away when a report is sent back; Admin and Management on the 8th, 15th and 22nd), a log so nobody is emailed twice in a day, switch `fleet_email_reminders` (**off**), van list carries the review comment | **New · Tested on staging** | `scripts/ops/test-028-reminders-staging.sql` (rolled back): day 1 yes, day 2 no, day 4 yes, day 8 adds managers, no repeat the same day, sent-back report reminded at once, none once submitted. `test-migration-028` guard |
| F6 | Daily email check (Vercel cron 07:00 UTC → `/api/workspace-health?fleet-reminders=1`, needs `CRON_SECRET`); sends only when the switch is on and `RESEND_API_KEY` and `QUOTE_FROM_EMAIL` are set | **New · Tested with fake email** | `test-fleet-reminders-v153`: nothing sent while off or unconfigured; correct wording for due, sent back and the manager digest; each email logged |
| F8 | **Database released to live** 20 Nov 2026 (028); email switch **off** | **Deployed · verified on live** | Schema backup first; data unchanged (same fingerprint before and after). `scripts/ops/test-028-reminders-live.sql` with a temporary van, rolled back: day 1 yes, day 2 no, day 4 yes, day 8 adds 4 managers, no repeat after sending, sent-back report reminded at once, none once submitted. Afterwards 0 vans, 0 reports, empty log |
| F7 | v1.53.0 in-app reminder: banner under the top bar and a count on Vans & Fleet in the menu (engineers: their van; managers: waiting for sign-off and not started); "Hide for today"; refreshes every 10 minutes | **New · Tested in a real browser** | `test-fleet-reminders-v153` (engineer sees only their own van; sent-back comment and "Update report"; clears when signed off; manager counts). Browser check in the app shell: Admin banner "1 van has no November report yet"; engineer banner with the sent-back comment; red count 2 on Vans & Fleet; "Hide for today" hides the banner and keeps the count. Styling fixed after the check (banner lined up with the cards; "Hide for today" a small link) |

---

## Operations O3 · sales invoicing in the Pool Shed ledger · v1.54.0 · branch `ops-o3-invoicing`

Owner decisions 21 Nov 2026: invoice numbers carry on from INV-2049; a sale is ready to invoice once delivered (orders) or a stage is reached (projects), with deposit invoices allowed up front; due on receipt unless the customer has terms; PDF emailed from Pool Shed, switched off until approved.

| # | Change | Status | Evidence |
|---|---|---|---|
| O3a | `029` invoicing in the ledger: ready-to-invoice queue (delivered, not delivered, project stages, invoiced before the ledger); final, deposit and stage invoices; credit notes with a reason; customer payments applied to invoices, money on account, apply and refund; aged debtors; invoice details (VAT number, bank) with checks; email log; opening customer balances from Xero; switch `invoice_emails` **off** | **New · Tested on staging** | Order prices worked out by the database match the app's own pricing code on all 29 orders, VAT included (0 differences). `scripts/ops/test-029-invoicing-staging.sql` (rolled back): Sales refused; changed total refused; INV-2049 = order total, due on receipt; second invoice refused; invoiced-before-ledger refused; not delivered refused; deposit then final deducts it (980 − 294 = 686); over the order and over the project contract refused; credit needs a reason and cannot exceed the invoice; over-applied payment refused; extra kept on account and refunded; posted invoice cannot be edited; bad VAT number refused; books balance (difference 0.00). `test-migration-029` guard |
| O3b | Invoice and credit note PDF (A4, no new library) and email with the PDF attached (`/api/media?action=invoice-pdf` / `invoice-email`, using the person's own sign-in) | **New · Tested** | `test-sales-invoicing-v154`: valid PDF (structure, £ sign, negative deductions, multi-page numbering, credit note layout); email refused while off, with details missing, without email set up or with a bad address; when allowed the PDF is attached, replies go to the office address, and the send is recorded with the person's own sign-in |
| O3c | v1.54.0 screens: Accounting → Invoice Ready, Customer Invoices, Payments & Allocations, Credit Control (aged debtors), Credits & Returns. The order's Invoice button opens Invoice Ready, and for ledger-invoiced orders its payment button opens Payments & Allocations (numbers and payments only go through the ledger); ledger payments are copied onto the order so its balance is right | **New · Tested in a real browser on staging** | Signed in as Admin in Chrome: queue matched the database test (5 ready, 1 not delivered, 2 projects, 11 before the ledger). Reviewed SO-2051 (lines and £853.68 match the order) and posted **INV-2049**: the order became Invoiced with that number and saved for the team; ready list 5 → 4. £500 bank payment recorded and applied automatically (RCPT-000001), then £100 by card (RCPT-000002), which was copied onto the order. Credit Control: £253.68 not yet due. The order's Invoice button opened Invoice Ready with the review for SO-2064 (not posted). PDF and email need the server (Vercel only): proven by the tests and checked live after release. Staging now holds INV-2049 and RCPT-000001/2 from this check (posted documents cannot be deleted) |
| O3d | **Database released to live** 21 Nov 2026 (029); invoice emails **off** | **Deployed · verified on live** | Schema backup first; data unchanged (same fingerprint before and after). Order prices from the database match the app's own pricing on all 29 live orders. `test-029` run on live and rolled back: every rule held, books balanced; afterwards 0 ledger documents, next number still INV-2049, all profiles unchanged, invoice details empty |
| O3e | App released | **Deployed · verified on live** 21 Nov 2026 via PR #54 (`e6c7753`; live cache `pool-shed-v1.54.0-invoicing-r1`, Vercel check green) | Live site serves `sales-invoicing-workspace.js?v=1.54.0`; invoice PDF and email refuse requests without a valid sign-in (401); ledger still empty, next number INV-2049; emails off. The PDF itself is checked live on the first real invoice |

---

## Blueprint step 1 · grouped menu, Home queues, status bars · v1.55.0 · branch `frame-statuses`

Owner approved the blueprint 21 Nov 2026 (eight areas; Pool Audits under My Work; engineers get van reports and van stock only; sales orders improved not replaced; fulfilment emails with tick boxes; complete stock control with reorder thresholds). Blueprint source: `docs/blueprint/index.html`.

| # | Change | Status | Evidence |
|---|---|---|---|
| B1a | Menu grouped into Home & My Work, Customers, Sales, Projects, Purchasing, Stock, Team & Vans, Accounts, Reports, Settings; every page kept under its area; sections not yet assigned appear under More; "Classic menu" switch per person | **New · Tested in a real browser on staging** | `test-frame-v155`: every section at most once, areas follow permissions, folded areas open on click. Browser: ten areas, Team & Vans badge kept, Stock opens Products with Inventory, Warehouse and Fulfilment beneath; classic menu shows the old 17 sections and switches back |
| B1b | Home work queues by role (ready to invoice, invoices overdue, bills this week, orders and POs waiting too long, orders needing review, to pick, deliveries overdue, van reports); empty ones listed as all clear | **New · Tested in a real browser on staging** | Staging: 4 ready to invoice, 8 sales orders waiting too long, 5 need review, 1 van report; the "waiting too long" tile opened Sales Orders filtered to those 8 |
| B1c | Status bars on the sales order and purchase order lists (your statuses, colours and order, counts, click to filter, "Waiting too long"); purchase statuses get reminders; older PO screens use your chosen colours | **New · Tested in a real browser on staging** | Sales: All 10, Needs Review 5, Part Received 1, Invoice Ready 4, Waiting too long 8; chosen chip fills in its colour, dropdown kept in step. Purchase: Draft - Review 26 (all live POs are still drafts). Settings → Statuses shows reminders for both. Build gate passes |
| B1d | App release | **Deployed · verified on live** 21 Nov 2026 via PR #55 (`e74c390`; live cache `pool-shed-v1.55.0-frame-r1`, Vercel check green) | Live site serves `back-office-frame.js?v=1.55.0`; no database change; workspace data unchanged (same fingerprint). Already-open tabs show the new menu after one normal reload |

---

## Blueprint step 2 · sales orders improved · v1.56.0 · branch `sales-orders-v156`

| # | Change | Status | Evidence |
|---|---|---|---|
| B2a | Order page flow bar: rail (Ordered, Allocated, Picked & packed, Delivered, Invoiced, Paid) worked out from the order; one next-step button reusing the existing actions (allocate, pick/pack/ship, mark a service order done, invoice, payment); money summary (total, invoiced, paid, balance, margin); old Invoice button steps back | **New · Tested in a real browser on staging** | `test-orders-v156` (each step and button, delivered orders skip earlier steps, on hold). Staging SO-2064 (delivered, one unit never allocated): bar went straight to "Invoice £65.94" |
| B2b | Invoice and payment in place on the order (pop-up from the Accounts invoicing screens; finance roles only; only delivered orders can be invoiced) | **New · Tested in a real browser on staging** | Posted **INV-2050** for SO-2064 from the order page; order became Invoiced with that number; "Record payment £65.94" then took a card payment (RCPT-000003) for the right customer; bar showed "Complete: delivered, invoiced and paid", balance £0.00. An undelivered order gave a clear message instead. Staging keeps these documents |
| B2c | Copy order (same customer, items and agreed prices; nothing allocated, picked or invoiced; starts in Needs Review) and Quick add of the most often sold items while an order is being built | **New · Tested in a real browser on staging** | Copied SO-2064 to SO-2065 (1 line, 0 allocated); one tap on Quick add added a line and updated the total; products with the same name show their code. Build gate passes |
| B2d | App release | **Deployed · verified on live** 21 Nov 2026 via PR #56 (`4eb168f`; live cache `pool-shed-v1.56.0-orders-r1`, Vercel check green) | Live site serves `sales-order-flow.js?v=1.56.0`; no database change; workspace data unchanged (same fingerprint); ledger still empty. Already-open tabs update after one normal reload |

---

## Blueprint step 3 · fulfilment customer emails · v1.57.0 · branch `fulfilment-emails`

| # | Change | Status | Evidence |
|---|---|---|---|
| B3a | `030` switch `customer_emails` (**off**), send log, `ps_customer_email_context` (recipient = the order's customer email; steps Pick, Pack, Ship, Part Ship, Collection only; Engineers refused) and `ps_customer_email_sent` | **New · Tested on staging** | `scripts/ops/test-030-customer-emails.sql` (rolled back): recipient found on the record; non-fulfilment step refused; unknown order refused; engineer refused for both |
| B3b | Server: wording from Settings rules (defaults for part shipment and collection), tracking link for main UK carriers, send through `/api/media?action=customer-email` with the person's own sign-in; preview action | **New · Tested with fake services** | `test-customer-emails-v157`: links and wording; preview shows the record's email; refused while off, without email set up, or with no customer email; when sent, goes only to the record's email (never the one the screen sends), replies to the office, logged with the person's own sign-in; Invoice step refused |
| B3c | "Email the customer?" card at each fulfilment step from any screen or batch, tick per order (default from Settings), preview, choice noted on the order | **New · Tested in a real browser on staging** | Two steps queued together: SO-2064 full shipment "has shipped · DPD …", SO-2051 "is packed", both ticked from Settings; off-switch warning shown; "Don't send" recorded "Not sent (staff chose not to)" on each order. Found and fixed: a shipment covering the whole order was called a part shipment. Build gate passes. Live send checked after the owner switches emails on |
| B3d | **Database released to live** 21 Nov 2026 (030); customer emails **off** | **Deployed · verified on live** | Schema backup first; data unchanged (same fingerprint). `test-030` run on live and rolled back: recipient found on the record, non-fulfilment step refused, unknown order refused, engineer refused; afterwards profiles unchanged (all Admin), email log empty |
| B3e | App release | **Deployed · verified on live** 21 Nov 2026 via PR #57 (`1a745c1`; live cache `pool-shed-v1.57.0-fulfilment-r1`, Vercel check green) | Live site serves `customer-emails.js?v=1.57.0`; the email action refuses requests without sign-in (401); data unchanged; email log empty; switch off |

---

## Blueprint step 4 · van stock (Team & Vans) · v1.58.0 · branch `team-vans`

| # | Change | Status | Evidence |
|---|---|---|---|
| B4a | `031` van linked to its stock location; `ps_van_stock` (own van or managers; quantities and minimums, never costs); counts stored until the office applies or discards them; one count waiting at a time; whole numbers; no self-approval of differences; van list carries the location | **New · Tested on staging** | `scripts/ops/test-031-van-stock.sql` (rolled back), 13 checks: set-up, one location per van, engineer cannot see another van or review counts, part units refused, count sent with its difference, second count refused while one waits, office sees it, applied by another person, decided once, own count with differences refused, discard allowed. Found and fixed: a `note` name clash in the decide function |
| B4b | v1.58.0 screens on Vans & Fleet: engineer "My van stock" and phone count (+/-, starts at expected); office van stock table (items, value, shortfalls, last count), set up van stock, minimums from the supplies list, counts to check (differences only) with apply/discard, top-up list creating warehouse-to-van transfers | **New · Tested in a real browser on staging** | `test-van-stock-v158`. Browser (after staging recovered): PB21 VAN set up with its own location; a minimum of 1 showed "1 short" and the top-up list; "Create top-up transfers" moved 1 from the warehouse (van "Full"); another user counted 0 with a note; the office saw only that difference, applied it: van stock 0, "Van Count Down" movement with the note, stock take recorded, van "1 short" again; an earlier matching count discarded |
| B4c | Workspace start-up: each device keeps the exact server copy; opening asks only for changes since (change feed) when the person's access is unchanged, else the full load as before; one full load at a time (callers share it); retries 2 s, 4 s instead of 0.3 s | **New · Tested in a real browser on staging** | Found while checking B4b: a cold full load took 12–25 s on staging against the 8 s database limit, and start-up retries piled up (live is the same database size; warm load 1.1 s). After: reload ready in 0.6 s with two small requests (access check and change feed, ~65 ms each) and no full download ("device copy, unchanged"); after another user changed SO-2065 on staging, reload took 0.7 s and showed the change ("device copy plus changes"). `test-workspace-load-v158`; older start-up test updated for the renamed function |
| B4d | Restock rules (van and location minimums) keyed by product + location in the app and the database (`031`), so they save one record at a time; the re-key is reported through the change feed | **Fixed · Tested on staging** | Found while checking B4b: rules had no key in the app, so any rule forced a full 7.9 MB save, which timed out on staging. After: a rule change saved per record in about 1 s with no warnings. Re-key lesson: changing records without pointing the current revision at the change left an open device out of step; the migration now updates the revision mapping (live has no rules, so nothing to re-key there) |
| B4e | **Database released to live** 21 Nov 2026 (031) | **Deployed · verified on live** | Schema backup first; data unchanged (same fingerprint); live had no restock rules, so nothing re-keyed. `test-031` on live, rolled back: all 13 checks held; afterwards 0 vans, 0 counts, profiles unchanged. Change feed answers on live (0.25 s) |
| B4f | App release | **Deployed · verified on live** 21 Nov 2026 via PR #58 (`64f624d`; live cache `pool-shed-v1.58.0-vanstock-r1`, Vercel check green) | Live site serves `van-stock.js?v=1.58.0` and the new start-up (device copy plus change feed, restock rule keys); data unchanged. Each person's first open does one full load to create their device copy |

---

## Blueprint step 5 · customer account and Accounts home · v1.59.0 · branch `customer-accounts`

| # | Change | Status | Evidence |
|---|---|---|---|
| B5a | `032` `ps_customer_account`: balance, ageing, every invoice, credit, payment and refund, and a statement for any period (opening balance, running balance, closing) from the trade debtors lines of posted documents; finance roles only | **New · Tested on staging** | Trinity Primary School (staging): INV-2049 £853.68 less £500 and £100 = £253.68, statement and balance agree; a later period opens at £253.68 |
| B5b | Statement PDF (shared PDF assembly with invoices) through `/api/media?action=statement-pdf` with the person's own sign-in | **New · Tested** | `test-customer-accounts-v159`; sample viewed (columns spaced after a first overlap); invoice PDF tests unchanged |
| B5c | Customer page "Account" tab (finance roles only): balance, overdue, terms, credit limit, on account, documents with status and PDFs, statement with period, Record a payment | **New · Tested in a real browser on staging** | Trinity: tiles £253.68 / £0.00 / Due on receipt / £0.00; INV-2049 "£253.68 to pay"; statement running balance to £253.68; "Record a payment" opened with Trinity chosen. Added an "Applied" label for used payments after the check |
| B5d | Accounts home (money in, money out, the books, from the ledger; each figure opens its page) and the 18 tabs grouped the same way; earlier order-based overview kept folded; header "Record Payment" goes to the ledger page | **New · Tested in a real browser on staging** | Staging: 3 ready to invoice £3,158, 1 unpaid £254, ledger balanced, 4 documents for Xero (not linked); "unpaid invoices" opened Customer Invoices. Build gate passes |
| B5e | **Database released to live** 21 Nov 2026 (032, read-only functions) | **Deployed · verified on live** | Schema backup first; data unchanged. On live (rolled back): Admin gets an empty, correct account (balance 0, no documents, terms Due on receipt); Sales refused; profiles unchanged (all Admin) |
| B5f | App release | **Deployed · verified on live** 21 Nov 2026 via PR #59 (`4e0ff6d`; live cache `pool-shed-v1.59.0-accounts-r1`, Vercel check green) | Live site serves `customer-account.js` and `accounts-home.js` at v1.59.0; the statement PDF refuses requests without sign-in (401); data unchanged |

---

## Standard terms: room for the full contract, read as a document · v1.178.0 · deployed

Owner (19 Dec 2026): add the standard terms from the company website to Quote Studio settings. The website contract runs to about 53,000 characters, but the settings box kept only the first 20,000, so everything after the early clauses would have been lost the moment it was saved. The terms text itself is the owner's and is not in this repository; the owner pastes it into Quote Studio settings.

| # | Change | Status | Evidence |
|---|---|---|---|
| ST1 | "Your standard terms" in Quote Studio settings now keeps up to 100,000 characters, so a full contract is saved whole (it was cut at 20,000). | **Fixed · Tested** | `test-standard-terms-browser-v1178` types a 60,000-character sample into the real settings form, saves, and finds all of it on a new quote and the customer page; `test-standard-terms-v1178` |
| ST2 | On the customer page, long terms read as a document: numbered clause headings ("5. Terms of Payment"), "APPENDIX", "Part A - …" and "Exclusions" show as headings; every other line keeps its own line breaks. The text is escaped and nothing is added or removed. Staff editing the page still edit plain text. | **New · Tested** | Same test, plus the real contract checked locally (not committed): 33 headings, all correct |
| ST3 | App release | **Deployed · verified on live** 21 Dec 2026 via PR #190 (`68f4364`; live cache `pool-shed-v1.178.0-standard-terms`, 505 files, build and live checks green) | |

---

## Quote Studio audit: clearer checks, standard terms, price every choice · v1.177.0 · deployed

Owner (19 Dec 2026): "do a full audit on the system to make sure its [tidy] and the system can work and [perform] much better, just make sure not to remove the data already in it, and take your time through the quoting studio and templates". What was measured: the built app with live-sized invented data (6,800 products, 2,500 customers) draws every screen in under 0.7 s with no console errors; the customer page loads in about 1.3 s, with pictures below the fold loaded only as needed; all 241 template pictures exist; repeat visits load from the device. So this release is about Quote Studio and the templates. No data is changed or removed: the three live quotes were run through the new code locally, read-only, and all open and check as before. The v1.176 "deployed" notes are folded into this branch.

| # | Change | Status | Evidence |
|---|---|---|---|
| QA1 | Quote checks are readable. A fresh New pool build gave 91 warnings, one per unpriced option, and the editor showed only the first 8, which hid the heat pump size check. Unpriced choices now get one line per group ("Pool construction: 3 choices have no price yet (…)"), after the checks that matter more. A new build now gives 20 lines. | **New · Tested** | `test-quote-audit-v1177` |
| QA2 | Every template's "Our terms in plain words" page held "Add your terms here…", which customers would have seen. Quote Studio settings now has "Your standard terms": written once, they fill that page on every new quote made from a template (a page already written is never replaced). Until then, staff get a warning at the top of the checks and the customer page leaves the placeholder out. | **New · Tested** | Engine test; merged quotes get it once |
| QA3 | Removed the "Customer is not linked to a Xero contact" warning that appeared on every quote. Since v1.71 the deposit invoice is raised in Pool Shed and needs no Xero contact, so the warning was out of date. Xero itself is unchanged. | **Fixed · Tested** | Engine test |
| QA4 | Price every choice: one table on Pricing & payments lists every choice in every group (by part, then group), with sell price ex VAT and your cost, saved in one go. Groups that need prices open; colour and "included" groups stay folded. Each group says which choice it belongs to (for example "with Roldeck automatic slatted cover"). Cover choices priced from the pool size take their rate here. Saving changes only the figures typed, is recorded on the quote, and Undo reverses it. | **New · Tested** | `test-price-all-browser-v1177`: £1,200 + cost £700 on the chosen item, £350 on an extra, total £1,200, Undo back to £0 |
| QA5 | Honest wording before anything is priced. "Margin is fine", "Target achieved" and a red "Below target" no longer show on a £0 quote; it says "No prices yet". The section picker groups a merged quote's groups under each part, and says "1 choice" rather than "1 choices". | **Fixed · Tested** | Browser test |
| QA6 | Customer page readability: small coloured labels on light sections, the "Your choice" mark in comparisons, the investment notes and the picture toggles now read at 4.5:1 or better. Measured on three proposals; no missing picture descriptions, unnamed buttons or unlabelled fields. | **Fixed · Tested** | Contrast probe; tokens only, text at least 12px |
| QA7 | App release | **Deployed · verified on live** 19 Dec 2026 via PR #189 (`b994789`; live cache `pool-shed-v1.177.0-quote-audit`, 505 files) | GitHub and Vercel checks green; live engine, workspace, portal and app CSS carry the v1.177 changes |

---

## One quote from several templates · v1.176.0 · deployed

Owner (19 Dec 2026): "we should be able to select [multiple] templates and it merges due customers might want a liner and slats etc and can we go through and make sure its the user [friendly] and professional for the customer to select and looks top end". The v1.175 "deployed" notes are folded into this branch.

| # | Change | Status | Evidence |
|---|---|---|---|
| MT1 | New quote: under "Start from", staff can tick more templates ("Add more to this quote"). The quote is made from all of them as one proposal. Copying a past quote and merging templates can't be done together. | **New · Tested** | `test-merge-templates-v1176`; browser check: Bag liner + Automatic pool cover made one quote with 28 groups in 2 parts |
| MT2 | Merging rules: a group that is in both templates (for example the pool cover in a new build and in the cover template) appears once, with the options from both, and a one-choice group keeps one choice. Every other group keeps its template's name as its part, and each part's groups stay together. Pages that only make sense once (welcome, letter, about, layout, terms, investment, signing) are not doubled. Questions and pictures are pooled without repeats. Explanation pages keep their place before or after the choices. | **New · Tested** | Engine test: no group twice in New pool build + cover; ids unique; catalogue items still link |
| MT3 | The cover page and the letter say what the proposal covers ("Everything for your pool, in one proposal"; "This proposal covers bag liner replacement and automatic pool cover…"). No supplier names. | **New · Tested** | Engine test |
| MT4 | Customer page: each part opens with a dark header showing "Part 1 of 2", the part's name, how many choices are left, and a card for each of its groups. A card shows what is chosen (ticked) or "To choose" / "Optional", and links to that group. A proposal with one part looks exactly as before. | **New · Tested** | Screenshots at desktop and phone width with sample data; tokens only, text at least 12px |
| MT5 | App release | **Deployed · verified on live** 19 Dec 2026 via PR #188 (`80285f4`; live cache `pool-shed-v1.176.0-merge-templates`, 505 files) | GitHub and Vercel checks green; live engine, portal, workspace and portal CSS carry the v1.176 changes |

---

## Real equipment in the New pool build: Certikin, Golden Coast and Lighthouse Pools · v1.175.0 · deployed

Owner (18 Dec 2026): "go through, certikin, lighthouse pools, goldencoast heat pumps for swimming pools and add them on the templates". Sources: the Certikin products already in the Product Hub (by supplier code), Golden Coast's public heating pages (shop.goldenc.com) and Lighthouse Pools' public product pages (lighthousepools.co.uk). Cover prices stay per customer (owner, same day), and no prices are in the repository: Certikin choices take the catalogue price when a quote is made. Supplier names stay in staff-only fields; customers see the maker and range. The v1.174 "deployed" notes are folded into this branch.

| # | Change | Status | Evidence |
|---|---|---|---|
| SR1 | Heating is now a choice of how (heat pump, electric heater, gas boiler, none), and each opens its own heater choice, hidden otherwise. Its cards say "Priced below" ("No charge" for no heating), the same rule as the liner type choice; a price typed on one shows and is charged like any other, so the customer's list always adds up | **New · Tested** | `test-supplier-ranges-v1175`; the server hides the same groups; `test-investment-browser-v1157` caught an earlier "Included" label that hid a typed price, fixed before release |
| SR2 | Eight inverter heat pumps with comparison rows: I-PAC PRO (all year), I-PAC and V-PAC (Certikin); Fairland X20 and InverX with WiFi (Golden Coast); Polytropic Master Inverter and Ottimo, and the HeatForm inverter (Lighthouse Pools) | **New · Tested** | Source test; each draws a heat pump in the 3D pool |
| SR3 | Electric heaters (Elecro touch screen from the catalogue; Pahlen titanium or Incoloy from Golden Coast) and gas heating (new boiler or your existing one, through a heat exchanger) | **New · Tested** | Source test |
| SR4 | New "Water care and energy upgrades": variable-speed pumps (Aquaspeed ECO-V; HF Ultimate), H.R UV-C, Elecro Quantum, Aquacrystal and Bayrol salt chlorinators, Bayrol automatic pH and chlorine dosing, Waterco MultiCyclone | **New · Tested** | Source test |
| SR5 | Real lights (two white mini LEDs or two PU9 colour LEDs from the catalogue; PAL TREO with app control), Bayrol Pool Manager automation, the HeatForm Velocity swim jet, Dolphin Liberty 400 and Wybot S2 cordless cleaners; the insulated panel pool names HeatForm panels | **New · Tested** | Source test; none of the new titles is drawn as lights |
| SR6 | A template choice with a catalogue code links to that Product Hub item when a quote is made (the named supplier first; deleted items skipped): product, catalogue price, cost and supplier code, so the accepted quote's sales order and purchase orders carry the real item; the customer still sees the template's wording | **New · Tested** | Engine test with sample products and invented prices; the audit records how many were linked |
| SR7 | Quote checks remind staff to pick the right size or version of anything that has more than one (heat pumps, heaters, UV, salt, lights), with the pool's water volume | **New · Tested** | Engine test: 10 x 4 m, 1 to 2 m deep = 60 m³ |
| SR8 | App release | **Deployed · verified on live** 19 Dec 2026 via PR #187 (`5661948`; live cache `pool-shed-v1.175.0-supplier-ranges`, 505 files) | GitHub and Vercel checks green; live template, engine and portal files carry the v1.175 changes |

---

## More slatted covers: Aquadeck, and HeatForm's Tidal and Wave as one maker · v1.174.0 · deployed

Owner (18 Dec 2026), with the Aquadeck brochure and the HeatForm HF Tidal and Wave leaflets: "wave and hf are the same company so maybe merge their information add this to the pool slat template". HF Tidal (in-pool) and Wave (freestanding) are both HeatForm, so they are one maker with one set of slats; the leaflets name Lighthouse Pools as the only supplier, which stays in staff-only ordering fields. The v1.173 "deployed" notes are folded into this branch.

| # | Change | Status | Evidence |
|---|---|---|---|
| SC1 | The cover choice (Automatic pool cover and New pool build) adds an Aquadeck and a HeatForm automatic slatted cover next to Coverstar and Roldeck; choosing one shows only its own colours, fittings, extras and what is included | **New · Tested** | `test-pool-covers-v1171` (v1.174 part) and its browser test |
| SC2 | Aquadeck: 10 slat colours (8 polycarbonate, 2 PVC); eight fittings (top mount, The Edge, corner cover, niche, wall, floor, lounger, underwater terrace); The Edge in black, silver or umber grey; a safety handle, Edge lighting and an annual service; 5 year warranty on equipment and slats | **New · Tested** | Source and browser tests |
| SC3 | HeatForm: 8 slats (PVC, solar, aluminium look, see-through); Tidal Simple, Bench, Beach, Classic and Cave, and the Wave or Wave Solar with four end stand colours; end stand lighting and an annual service; 3 year system warranty, made in Britain | **New · Tested** | Source and browser tests |
| SC4 | The 3D pool draws each new fitting like the nearest one (in-pool bench, wall panel, under the floor, freestanding with solar panel), in the chosen slat and housing colours | **New · Tested** | Browser test |
| SC5 | Checks for customers and staff: the Wave up to 12 x 6 m, The Edge up to 15 x 6 m, Aquadeck slats up to 7 m wide, lighting chosen without The Edge or the Wave; where no straps are offered, plain safety advice instead of "add straps" | **New · Tested** | Source and browser tests |
| SC6 | Each maker has its own comparison row; the brochure pages, gallery and questions describe all four makers | **New · Tested** | Source test |
| SC7 | Pictures from the makers' brochures, cropped clear of words, re-encoded with no metadata, each under 260 KB | **New · Tested** | Picture checks in `test-pool-covers-v1171` |
| SC8 | App release | **Deployed · verified on live** 18 Dec 2026 via PR #186 (`a59ee48`; live cache `pool-shed-v1.174.0-slatted-covers`, 505 files) | Build gate and production-style build green; quote browser suites green; check-live matched; all 46 new cover pictures load on live; signed-out request refused (401); GitHub and Vercel checks green |

---

## Supplier price lists: upload the supplier's matrix, apply it to products, POs, orders and quotes · v1.173.0 · deployed

Owner (17 Dec 2026), with Certikin's 2026 account matrix: "this is the matrix from certikin for cost prices how can we price and how can i add this in to make sure it aligns and automatically get added to PO,SO and the quote system". Owner's choice: sell at the supplier's RRP. The matrix itself (cost prices) is never in the repository: it is uploaded in the app and kept with the workspace data. Tests use a made-up workbook in the same layout. The v1.172 "deployed" notes are folded into this branch.

| # | Change | Status | Evidence |
|---|---|---|---|
| SP1 | Excel reader in the browser (.xlsx): values and formula text, nothing uploaded anywhere | **New · Tested** | `test-price-lists-v1173` (stored and packed parts); real browser upload |
| SP2 | Reads the supplier's matrix: the account sheet's discount letters; coded rows (code, letter, item, RRP); liner styles to their per-m² codes with the small-liner surcharge; winter covers (1 ft larger all round); Walu covers from their size table; cost = RRP less the letter's discount, never copied from the sheet's ready-made sizes, which are checked | **New · Tested** | Source test; the supplier matrix read locally, not committed (size tables that use the wrong rate are found) |
| SP3 | Product Hub › Price Lists: upload, then Changes / To check / Not in the catalogue / Up to date; old and new RRP and cost, margin, per m², what changes; a lower RRP or a name that disagrees is pointed out and left unticked; Apply asks first; Undo puts everything back; Remove a draft | **New · Tested** | Real browser, 22 checks |
| SP4 | Apply sets product cost and RRP, the supplier's price on the product (used by purchase orders), the discount letter and per-m² sizing; can add items not in the catalogue as products with a supplier price | **New · Tested** | Source test and real browser |
| SP5 | Discount letters editable: every item with that letter is worked out again, Apply updates the catalogue | **New · Tested** | Source test and real browser |
| SP6 | Quotes: a per-m² product is priced "From the price list": the m² for this pool with the supplier's rounding, sold at the RRP (or your own rate per m²), cost from the list, quantity in m² so the sales order and purchase order count m²; small-liner surcharge and a missing pool size in Quote checks; accepted quotes never repriced | **New · Tested** | Source test (order lines: m², cost, supplier code) and real browser (Design editor) |
| SP7 | Draft purchase orders point out lines whose cost is not the supplier's current price, with "Use the current prices" | **New · Tested** | Source test and real browser |
| SP8 | "Fix the names": "m¬2" becomes "m²" in product names, after asking | **New · Tested** | Source test and real browser |
| SP9 | Only roles that can see supplier costs see Price Lists; only those who can edit products can upload or apply | **New · Tested** | Real browser |
| SP10 | Fix: on the customer's pool painting, a Roldeck slat colour such as "Light grey" or "White and light blue" no longer turns colour-changing lights into white ones (since v1.171) | **Fixed · Tested** | `test-pool-sketch-browser-v1150` (now picks the Roldeck cover; 39 checks) |
| SP11 | App release | **Deployed · verified on live** 18 Dec 2026 via PR #185 (`123a3b6`; live cache `pool-shed-v1.173.0-price-lists`, GitHub build and Vercel green) | check-live: all 459 files match; the three new files load; signed-out API refused (401) |

---

## Quotes that close: prices by pool size, nudges, lost reasons, a report, compare and more · v1.172.0 · deployed

Owner (17 Dec 2026), after v1.171 was merged: "merged now implement the ideas and is there any more". Built from docs/QUOTE-SYSTEM-IDEAS.md; the ideas that need server work are left for a later release, and the doc now lists more ideas. The v1.171 "deployed" notes are folded into this branch.

| # | Change | Status | Evidence |
|---|---|---|---|
| QC1 | Price by the pool size: a choice can be priced per m² of water, per metre round, per metre of length or width, plus a fixed part. The price follows the pool's measurements and the customer sees "Priced for your pool: 40 m² of water"; the rate stays with staff; accepted quotes are never repriced. The cover starters price the two automatic covers per m² (rates start empty) | **New · Tested** | `test-quote-ideas-v1172`; real browser: the Design editor box, the price field and the summary update as you type |
| QC2 | Quote checks warn staff about cover choices that don't go together (the same checks the customer sees) | **New · Tested** | Source test: a slatted cover without straps, Easy Cover over 12 x 6 m |
| QC3 | Mark as lost, with a reason and a team note (Quote steps menu or the quote header); Reopen puts it back as it was | **New · Tested** | Source test and real browser |
| QC4 | New Report tab: win rate, value sent, won and still open, days from sending to signing, by template, by person, why quotes were lost, and what customers choose on won quotes, for 30 days, 90 days, a year or all time | **New · Tested** | Source test (counts and values) and real browser |
| QC5 | Needs a nudge (Engagement): open quotes that need a call today, most urgent first, with why and what the customer looked at in plain words; "Extend 14 days" on quotes about to run out. In-app only, no emails | **New · Tested** | Source test and real browser |
| QC6 | Start a new quote from a past quote: the New quote form lists past quotes (won first) under the templates; the copy is a fresh draft for the chosen customer | **New · Tested** | Source test and real browser |
| QC7 | Customer page: Compare side by side (floating, Coverstar or Roldeck covers in the cover and pool build starters; bag liner or site lining in the liner choice starter) with prices and their choice marked; scrolls inside its box on a phone | **New · Tested** | Real browser, desktop and phone |
| QC8 | Customer page: "Send me samples" on colour groups opens a question with the colour filled in | **New · Tested** | Real browser |
| QC9 | Customer page: "What could a cover save you?" calculator under a safety or slatted cover: up to 70% of heating, and the payback on the cover as chosen, with the "up to" figures explained | **New · Tested** | Real browser |
| QC10 | Customer page: a delivery note under a group title ("Made to measure for your pool, after we measure it." on covers and liners) and "Prices held until …" on the bar with the total in the last week | **New · Tested** | Real browser |
| QC11 | App release | **Deployed · verified on live** 17 Dec 2026 via PR #184 (`fb31f9f`; live cache `pool-shed-v1.172.0-quotes-that-close`, GitHub build and Vercel green) | check-live: all 455 files match; signed-out API refused (401) |

---

## Automatic pool covers: Coverstar and Roldeck, on a 3D pool · v1.171.0 · deployed

Owner (17 Dec 2026), with the Coverstar 2023 and Roldeck 2026 brochures: "also set up these on the quote for options too and make sure its the best way possible and after go through the quote system … give me a list of ideas to improve and add to it". Owner's choice: show the maker names to customers. No database change.

| # | Change | Status | Evidence |
|---|---|---|---|
| PC1 | New starter "Automatic pool cover" (welcome, letter, inspiration, why a cover, fabric or slats, options, fitting timeline, good to know, questions, documents, terms, investment, signing) | **New · Tested** | `test-pool-covers-v1171`; real browser |
| PC2 | The cover choice shows only its own groups: Coverstar (10 fabric colours, 4 fittings, finish over the roller, 8 decking colours with a decking lid, extras, what is included) or Roldeck (13 slats, 6 fittings, housing colour, extras, what is included); only the chosen cover is priced; the server hides the same groups | **New · Tested** | Source test: totals and the server's hidden sections; real browser: groups swap both ways |
| PC3 | New pool build: the generic cover becomes the floating cover plus both automatic covers, with their groups hidden until one is chosen | **New · Tested** | `test-quote-experience-v1148` (updated) and real browser: 11 groups shown with the floating cover |
| PC4 | 3D cover on the pool: fabric with webbing, or solid, see-through and solar slats; closed, half open or open; leading edge, guides, roller, housings, consoles, solar panel, pit lid (aluminium, trays or decking in its colour), bench, cave or floor panels in the chosen colour, or the waterline slot; fits phones | **New · Tested** | Real browser: 30 checks, screenshots at desktop and phone size |
| PC5 | Points out choices that don't go together, without blocking: a slatted cover without safety straps; Easy Cover over 12 x 6 m or with PVC blue or clear slats; under-coping guides on a shaped pool; a lid that doesn't suit the fitting | **New · Tested** | Real browser: each note appears and clears |
| PC6 | Maker names for customers; staff-only ordering codes on every choice; Certikin never named | **New · Tested** | Source test scans all starters; real browser: page text and the published copy |
| PC7 | 57 pictures: maker brochure photos and swatches (cropped clear of logos and words; none of the photos credited to other pool companies), plus our own fitting diagrams and colour chips; no camera, location or editing data | **New · Tested** | Source test: every file used, none missing, no Exif, XMP or Photoshop data |
| PC8 | Quote Studio "Show this section" can use the cover choice as well as the liner choice | **New · Tested** | Source test |
| PC9 | Quote system review and ideas: docs/QUOTE-SYSTEM-IDEAS.md | **New** | Compared with Qwilr, PandaDoc, Proposify, Better Proposals, Salesforce CPQ, ServiceTitan, Jobber, Buildertrend, Houzz Pro and Pool Studio |
| PC10 | The v1.170 delete-quote source test now runs in every build | **Fixed** | `scripts/build.sh` |
| PC11 | App release | **Deployed · verified on live** 17 Dec 2026 via PR #183 (`c1bf293`; live cache `pool-shed-v1.171.0-pool-covers`, GitHub build and Vercel green) | check-live: all 455 files match; signed-out API refused (401); cover pictures on live identical to the build |

## Delete a quote made by mistake · v1.170.0 · deployed

Owner (17 Dec 2026): "need to be able to delete full quotes if ive made a mistake". No database change: the customer link's "withdrawn" status already exists.

| # | Change | Status | Evidence |
|---|---|---|---|
| QD1 | Delete on each quote row, in the quote header and last in the Design view's Quote steps menu; a confirm dialog with an optional reason | **New · Tested** | Real browser: list, header and Design menu; Cancel keeps the quote |
| QD2 | Deleted quotes leave every page and wait 30 days in Deleted quotes (kept with the quote settings, which roles without quotes never see), with Restore and Delete for good; cleared on their own after 30 days | **New · Tested** | Source test: listQuotes, restore, purge, 30-day clear; real browser: restore and delete for good |
| QD3 | A sent quote's customer link is switched off on the server first (new staff action `withdraw`: write access, same site, audited); refused offline and if the customer has accepted | **New · Tested** | Source test: offline and server refusal keep the quote; restored quote comes back as a draft |
| QD4 | Accepted, won or converted quotes can't be deleted, with the reason shown | **New · Tested** | Source test and real browser: no Delete on the row, disabled in the header and menu |
| QD5 | Quote numbers are never reused, after a delete or a delete for good | **New · Tested** | Source test: next numbers skip deleted ones; real browser: Q-…-0005 after deleting 0001 and 0002 |
| QD6 | App release | **Deployed · verified on live** 17 Dec 2026 via PR #181 (`ec404ed`; live cache `pool-shed-v1.170.0-quote-delete`, GitHub build and Vercel green) | check-live: all 398 files match; signed-out API refused (401); the new withdraw action refuses signed-out (401), other sites (403) and GET (405) |

## Liner quotes, design first: a 3D pool, real lined pools and no brand names · v1.169.0 · deployed

Owner (17 Dec 2026): "the liner choices doesn't make sense and i cant have Certikin brand name on it as we could order it elsewhere, but it's the same product … i would like the example what the liner would look like much much better and also the example images doesnt make sense as it isnt liner focused". Owner chose: design first; plain names for customers with the maker's code kept for staff; real lined pools as the pictures. Photos come from the makers' catalogues in the owner's library, cropped clear of logos and text; no customer details or prices are in the templates.

| # | Change | Status | Evidence |
|---|---|---|---|
| LD1 | Design first in all three liner starters: one finish, then waterline border, walls and (site) steps; no style or range step | **New · Tested** | Source tests v1.167, v1.168 and v1.169; real browser: bag, site and choice |
| LD2 | Plain descriptive names for customers; no maker or range names in any customer text or in the customer's copy of the quote | **New · Tested** | Source test scans every customer field; real browser: page text and published copy |
| LD3 | Staff-only Ordering fields (supplier or maker, their design name or code) on every option in Quote Studio, filled for every finish, border and feature wall; carried to order lines, never to the customer | **New · Tested** | Real browser: Quote Studio shows the maker's design name for a bag design; source test: customer snapshot has no supplier fields |
| LD4 | 3D pool preview (flat faces placed in 3D): seamless finish at scale on floor, walls and steps, waterline border, coping, paving, lawn, water with sky reflection and soft floor light; with or without water; fits phones | **New · Tested** | Real browser: faces, textures, water toggle and focus, phone fit |
| LD5 | "A real pool" view: photo of a finished pool in that look for 30 site finishes and the 7 plain bag colours | **New · Tested** | Real browser: photo loads with its caption |
| LD6 | Look filters on long swatch lists; walls and steps tucked behind one button while "Same as your finish" | **New · Tested** | Real browser: 5 mosaics plus the chosen one; 1 then 26 walls; 1 then 9 steps |
| LD7 | Site lining priced per level (Standard, Premium, Luxury): badge on every finish; only the chosen finish's supply group is shown, priced and accepted; dearer walls or steps pointed out | **New · Tested** | Source test: server shows one level; real browser: £8,040 / £10,440 / £14,040 sample totals |
| LD8 | 38 liner photos (real lined pools, steps, before and after), web-sized with no camera data; textured anti-slip and three designer swatches redrawn flat; maker's sticker removed from one bag swatch; logo photos no longer used but kept for older quotes | **New · Tested** | Source tests: sizes, no metadata, every photo used |
| LD9 | Older quotes (v1.167 style step, v1.168 range step) still work, drawn on the 3D pool | **New · Tested** | Real browser: range filter and range note on an older-style quote |
| LD10 | App release | **Deployed · verified on live** 17 Dec 2026 via PR #180 (`3d14bbe`; live cache `pool-shed-v1.169.0-liner-design`, GitHub build and Vercel green) | check-live: all 398 files match; signed-out API refused (401); all 51 new or redrawn liner pictures identical on live |

## Site lining, and bag liner or site lining · v1.168.0 · deployed

Owner (17 Dec 2026): "can we make a template for site lining only too as this is different and all included with install … and then make a template with both bag and site liner if the customer wants to make the choice but make the best quote templates and professional". Swatches and photos come from the Certikin Infinite On-Site Lining brochure in the owner's library; no customer details or prices are in the templates.

| # | Change | Status | Evidence |
|---|---|---|---|
| SL1 | Built-in starter "Site lining": cover, letter, gallery, what site lining is, choices, timeline, good to know, questions, documents, terms, investment, signing; every price starts at nothing | **New · Tested** | Source test; real browser: made from Quote Studio |
| SL2 | Package: Preparing your pool (priced), six membrane ranges, Supply and installation included in the price, finishing touches | **New · Tested** | Real browser: total is preparation and the membrane only |
| SL3 | Floor, walls, waterline border and steps from 66 real swatches plus 3 installer photos, web-sized with no camera data, 3.9 MB in all | **New · Tested** | Source test: every file used, sizes, no metadata; real browser: all load |
| SL4 | Only the chosen range's designs show, with "Show designs from every range" for the rest | **New · Tested** | Real browser: 16 Aquasense designs, then all 66, then only the 8 Plain 2000 colours |
| SL5 | Steps in the pool-corner drawing; a design from another range and plain steps on a floor that isn't anti-slip are pointed out, never blocked | **New · Tested** | Real browser: both notes shown, cleared by Relief steps and by changing range |
| SL6 | Built-in starter "Bag liner or site lining": the customer chooses one and sees and pays for only that package, switching freely before signing | **New · Tested** | Real browser: packages, drawing and price swap both ways; choice saved |
| SL7 | Sections shown only with one choice (`when`): Quote Studio totals, the proposal and the server's accepted lines leave out the package not chosen, locked groups included; Quote Studio's section settings offer "Show this section" | **New · Tested** | Source test: server prices bag and site correctly; existing quote tests pass |
| SL8 | App release | **Deployed · verified on live** 17 Dec 2026 via PR #178 (`a190a25`; live cache `pool-shed-v1.168.0-liner-templates`, GitHub build and Vercel green) | check-live: all 360 files match; signed-out API refused (401); all 69 site lining pictures identical on live |

## Bag liner quotes: choose the colours, see them on the pool · v1.167.0 · deployed

Owner (16 Dec 2026): "make a template for a bag liner quote … the price can be changed but I want it to be visual and the customer be able to choose colour etc … look on First Direct Pools website on how they sell it online but I want more professional finish for the brochure … use the images etc and if you find a better quality online use that". The brochure and the sample quote were read for structure only; no customer details or prices are in the template.

| # | Change | Status | Evidence |
|---|---|---|---|
| BL1 | Built-in starter "Bag liner replacement": cover, letter, gallery, liner page, choices, timeline, good to know, questions, documents, terms, investment, signing; every price starts at nothing | **New · Tested** | Source test; real browser: made from Quote Studio |
| BL2 | Package: Preparing your pool and Installation included as priced packages, five liner styles, three optional finishing touches | **New · Tested** | Source test; real browser: total counts preparation, style and installation only |
| BL3 | Floor, walls and tile band chosen from 38 real swatches and photos (Certikin 2025 brochure; Unsplash licence photos), web-sized with no camera data, 3.9 MB in all | **New · Tested** | Source test: every file used, sizes, no metadata; real browser: all load |
| BL4 | Live pool-corner drawing beside each colour group, with water or empty; picks shown and saved straight away | **New · Tested** | Real browser: floor, walls, contemporary wall and band each change the drawing |
| BL5 | Choices that don't suit the style are pointed out, never blocked | **New · Tested** | Real browser: patterned floor on Plain with tile band, cleared by changing style |
| BL6 | "Colour swatches" layout for any section in Quote Studio; phones show three swatches a row under the drawing | **New · Tested** | Real browser at 390 px |
| BL7 | App release | **Deployed · verified on live** 17 Dec 2026 via PR #177 (`7d2516a`; live cache `pool-shed-v1.167.0-bag-liner`, GitHub build and Vercel green) | Live quote files and the proposal page identical to the merge; all 38 bag liner pictures load |

## Changes and extras, before the price and during the build · v1.166.0 · deployed

Owner (15 Dec 2026): "what happened to the new music for quote section?" and "I would like a request extra section to be before the price breakdown and they be able to use it after if needed while we are going through the building … to request a change or extra to the job and then it will be processed with a follow up quote and pricing as the scope of the project would have changed". Findings: the music is working (Secluded River Pool plays on the customer proposal and the staff customer preview; it is held back inside Quote Studio's page editor on purpose; the choice is Background music under the proposal's presentation; the v1.164 Piano music choice was removed as asked). The extras flow from v1.157 already did the asking, the follow-up quote and approval, but sat at the very end of the proposal, spoke only of extras, and had no way to say a request was a change.

| # | Change | Status | Evidence |
|---|---|---|---|
| CR1 | Changes & extras sits just before the price breakdown (at the end only if there is no price page); menu lists it before Investment | **Changed · Tested** | Real browser: section directly before the price |
| CR2 | Customer chooses Something extra or A change; switching keeps what they typed; the request keeps which it is | **New · Tested** | Real browser: sent as a change; source test |
| CR3 | Server stores only "change" or "extra"; the office message starts "Change:" for a change | **New · Tested** | Source test |
| CR4 | Wording: a change or an extra alters the scope, so it is priced as a follow-up quote linked to the proposal; nothing changes until approved; open during the build | **Changed · Tested** | Source test |
| CR5 | Quote Studio tags each request Change or Extra; heading "Customer changes and extras" | **New · Tested** | Source test |
| CR6 | App release | **Deployed 16 Dec 2026** | PR 175 merged 16 Dec 2026; live serves `pool-shed-v1.166.0-change-requests`; check-live: all 253 files match; GitHub build and live checks and Vercel passed |

## Audit reports: clean logo, upright photos, clear traffic lights · v1.165.0 · deployed

Owner (14 Dec 2026): the logo "looks weird with the black bit in the middle not being removed", the report "looks different and not uniformed", "make it easy to read but professional", "seems confusion on all the traffic light sections that are red". Findings from the downloaded 35-page report: the logo's three gaps between POOL and BROS were solid black; photos not edited in the app went into the PDF raw, and the PDF library ignores the phone's "this way up" tag, so portrait photos printed on their side (and made a 58 MB file); paragraphs were measured for line breaks before their font size was set, so after small table text they ran off the right edge; the traffic lights had four different sets of words; and with the inspector's Amber rating the cover still said "Most serious area sets it" and the guide said one red check makes the site red, while 7 of 8 areas showed red. The real report rebuilt with this code is 27 pages and 9 MB.

| # | Change | Status | Evidence |
|---|---|---|---|
| AR1 | Logo: the three middle gaps are see-through; letter holes and the white edge kept (both logo sizes, 960 × 584 and 360 × 219, still transparent PNG) | **Fixed · Tested** | Source test: image size and transparency; checked on white, pink and dark |
| AR2 | Every report photo is redrawn (up to 1600 px, white behind it), so phone photos are upright and the PDF is far smaller | **Fixed · Tested** | Real browser: a sideways-tagged phone photo prints upright |
| AR3 | Paragraphs are measured at the size they print and kept inside the margin | **Fixed · Tested** | Source test |
| AR4 | One set of words for the lights everywhere: Red · Priority action, Amber · Planned improvement, Green · Acceptable at visit, Grey · Not inspected or not applicable | **Changed · Tested** | Source test |
| AR5 | Inspector-set rating explained: cover "Set by the inspector", summary "Set by the inspector" with the full reason, scorecard note, plain rule in the guide; red checks stay red and every one is listed as a priority action | **Changed · Tested** | Source test; real report |
| AR6 | Key recommendations moved into the executive summary; cover names the site once, says "Green in full, amber half", and a completed report is no longer called a draft | **Changed · Tested** | Source test |
| AR7 | Photo appendix: six photos to a page at one size, captions only where written; action register without the repeated "No reassessment evidence recorded"; sign-off names the inspector | **Changed · Tested** | Real browser |
| AR8 | App release | **Deployed 14 Dec 2026** | PR 173 merged 14 Dec 2026; live serves `pool-shed-v1.165.0-audit-report`; check-live: all 253 files match, including both logo files; GitHub build and live checks and Vercel passed |

## One music: Secluded River Pool, a clear music button, the old piano removed · v1.164.0 · deployed

Owner (13 Dec 2026): "I have now the new music on there so can we please remove the old one" (screenshot of the painting's Play music button). Findings: two kinds of music were on the proposal, the v1.158 background song on the bar and the v1.156 piano under the painting, with code making the song step aside while the piano played.

| # | Change | Status | Evidence |
|---|---|---|---|
| OM1 | Painting's Play music button, its three tunes and the piano made in the browser removed | **Removed · Tested** | Source test: no piano code left |
| OM2 | Quote Studio's Piano music choice removed; saved quotes with a tune draw the same painting | **Removed · Tested** | Source test: identical painting |
| OM3 | Background song no longer steps aside for the piano; it stays the one music button on the page | **Tested** | Real browser |
| OM4 | Owner then asked: "change the song to this one and make sure the button for music off is clear". Background song is now Secluded River Pool (tags with the account name and song link removed); Rolling Downs file removed; saved quotes with music on play the new song | **New · Tested** | Source and real-browser tests |
| OM5 | Music button says what it does: "Turn music off" / "Turn music on", speaker with waves or crossed out, quieter look when off; phones show "Mute" / "Unmute" | **New · Tested** | Real browser, desktop and phone |
| OM6 | App release | **Deployed 14 Dec 2026** | PR 171 merged 14 Dec 2026; live serves `pool-shed-v1.164.0-one-music`; check-live: all 253 files match; Secluded River Pool song, painting life, customer page, portal CSS, Quote Studio and engine files identical to the build; the old Rolling Downs file is gone from live (404); GitHub build and live checks and Vercel passed |

## Welcome cover sized to the screen · v1.163.0 · deployed

Owner (12 Dec 2026): "welcome banner is too big, how can I make this usable". Findings: the proposal's welcome cover was a fixed 665 px tall with a headline up to 68 px, so on a 1366 × 768 laptop it filled the screen on its own, left empty space above the headline and the project bar covered the project details.

| # | Change | Status | Evidence |
|---|---|---|---|
| WC1 | Cover about half a laptop screen (52% of the height, 340–520 px), headline 34–54 px, less padding; next section shows below | **New · Tested** | Real browser: 399 px of 768 |
| WC2 | Project details clear of the project bar; phones sized to the words with a 32 px headline | **New · Tested** | Real browser: laptop, big screen and phone |
| WC3 | App release | **Deployed 12 Dec 2026** | PR 170 merged 12 Dec 2026; live now serves v1.164.0, which includes it; check-live: all files match |

## What the customer did · v1.162.0 · deployed

Owner (12 Dec 2026) asked for the next improvement. Findings: the proposal already sent a heartbeat every 15 seconds, section views, opens and closes, but Quote Studio showed only totals and a long timeline, mostly heartbeats. Nothing said where the customer's time went, how their visits went, or what to do next.

| # | Change | Status | Evidence |
|---|---|---|---|
| CI1 | The proposal says which part is on screen with each heartbeat, and notes music turned off/on and the painting's buttons (once a minute each); staff previews still send nothing; only the part and the kind of moment are sent | **New · Tested** | Real browser, customer link with the API faked |
| CI2 | Server accepts the two new kinds of event (music, painting); no database change (event type is free text) | **New · Tested** | Source test |
| CI3 | Quote Studio adds up time per part, each visit and its length, and the moments, each event once however often it refreshes | **New · Tested** | Real browser: refreshed twice, counted once |
| CI4 | Engagement tab: suggested follow-up, where they spent their time, visits with gaps, what stood out, music across all proposals; heartbeats left out of the timeline | **New · Tested** | Real browser, 23 checks |
| CI5 | App release | **Deployed 12 Dec 2026** | PR 169 merged 12 Dec 2026; live now serves v1.164.0, which includes it; check-live: all files match |

## Garden plan tools · v1.161.0 · deployed

Owner (12 Dec 2026) chose "Garden plan tools" from the suggestions. Findings: with the garden resizable and scalable (v1.158), placing things accurately was the slow part: no way to check a distance on the plan, items dropped only to the nearest 10 cm with nothing to line them up, and repeated items had to be sized one by one.

| # | Change | Status | Evidence |
|---|---|---|---|
| GT1 | Measure: drag across the plan to read metres; ends snap to edges and centres; Shift for straight lines; diagonals show across and down; stays until cleared; Escape finishes; never saved into the quote, never moves anything | **New · Tested** | Real browser: the pool measures exactly its length |
| GT2 | Guides: dragging an item or the pool shows a guide line and lines it up exactly with garden edges, the pool and paving, and other items' edges and centres; reach is 10 screen pixels at any zoom; Alt places freely | **New · Tested** | Real browser: an item dropped 7 cm off lands exactly on the pool edge |
| GT3 | Same size as: match a selected item to another, or make every item of its kind the same size; recorded in the audit trail; Undo | **New · Tested** | Real browser, 17 checks |
| GT4 | App release | **Deployed 12 Dec 2026** | PR 168 merged 12 Dec 2026; live now serves v1.164.0, which includes it; check-live: all files match |

## Finishing the movement in the painting · v1.160.0 · deployed

Owner (12 Dec 2026): "Finish the movement". Findings after v1.159: people slowed before stopping but their legs kept striding at full pace until the pose cut to standing, so feet slid; pose blends dipped to half see-through at the midpoint; the swimmer's wake was a fixed shape stuck to the body; the water had no movement of its own; the dog swerved tightly round bed ends; every route was written out twice (figure and shadow).

| # | Change | Status | Evidence |
|---|---|---|---|
| MF1 | Feet settle: coming to a stop the stride fades into standing over the last, slowest moments (and out again as they set off); other pose changes stay quick | **New · Tested** | Pose hand-overs measured from the animation |
| MF2 | A new pose comes in fully before the old one goes, so a figure is never see-through | **New · Tested** | Summed pose opacity never below 1 |
| MF3 | A wake: two soft arcs follow each swimmer, widening and fading behind, only while swimming | **New · Tested** | Chrome frame |
| MF4 | Living water: ribbons of sunlight glint and drift across the pool, kept inside the water; indoor and natural pools too | **New · Tested** | — |
| MF5 | The dog swings a little wider round beds (fewer quick turns) and never steps on the water | **Tested** | 25 gardens checked |
| MF6 | Each route is written once and shared by figure, shadow and wake (keeps the busiest scene under 200 KB with the new wake and shimmer) | **Changed · Tested** | Busiest 197 KB |
| MF7 | App release | **Deployed 12 Dec 2026** | PR 167 merged 12 Dec 2026; live now serves v1.164.0, which includes it; check-live: all files match |

## Movement in the painting that flows · v1.159.0 · deployed

Owner (12 Dec 2026): "can you improve the moment of the animation more?" Findings: everyone in the painting moved along straight lines at one steady speed, so they snapped round every corner (up to 180° from one frame to the next), started and stopped dead, flipped round at the end of each swimming length, and changed pose with a hard cut. Measured frame by frame in Chrome on a sample family scene over 60 seconds: 125 quick turns before, under 50 after, and none flipping round while moving.

| # | Change | Status | Evidence |
|---|---|---|---|
| LM1 | Smooth curves: each route is simplified to its real corners and smoothed into one flowing curve (birds in wide sweeps); a U-turn swings round in a loop instead of flipping; routes still keep off beds, trees and buildings, easing evenly round them | **New · Tested** | Frame-by-frame playback in Node and Chrome |
| LM2 | Easing: anyone setting off from a standstill picks up speed and slows before stopping; jumps and flight keep their pace | **New · Tested** | — |
| LM3 | Turning on the spot: people and the dog arrive facing the way they came, wait, then turn to face where they go next, including where each loop starts again | **New · Tested** | — |
| LM4 | Poses blend over a fifth of a second instead of cutting; the jump crouches, rises fast, hangs and drops into the splash | **New · Tested** | Close-up frames of the jump |
| LM5 | Fixed on the way: the children set off from where they are sitting (they used to jump across and double back); swimmers keep every length | **Fixed · Tested** | — |
| LM6 | Scenes stay light (busiest 189 KB, limit 200 KB); every shape, natural and indoor pool checked for clean timing | **Checked** | 168 scenes swept |
| LM7 | App release | **Deployed 12 Dec 2026** | PR 166 merged 12 Dec 2026; live now serves v1.164.0, which includes it; check-live: all files match |

## Scale the garden and the whole design, and background music · v1.158.0 · deployed

Owner (12 Dec 2026): "need to be able to scale the garden space and the overall… I need to be able to scale the design". Findings: the garden plan could only be resized by typing a width and depth, which left everything at its old place, and there was no way to scale the design as a whole or to zoom in on it.

| # | Change | Status | Evidence |
|---|---|---|---|
| DS1 | Drag any edge or corner of the garden plan to resize it, to scale in metres. Everything stays where it really is: dragging the left or top edge shifts the measurements to match. Never smaller than the pool and its paving need, never over 120 m | **New · Tested** | Unit test; real browser drag |
| DS2 | Scale the whole design: the garden, where the pool sits and every item grow or shrink together, by a percentage, to a measured garden width, or with -10% / -5% / +5% / +10% buttons; it stops where the pool would no longer fit, and says so | **New · Tested** | 120% scales a 18 × 13 m garden to 21.6 × 15.6 m with every item in proportion |
| DS3 | The pool and its paving keep their quoted size unless "Scale the pool and its paving too" is ticked (length, width, shallow and slope lengths and the hopper scale with it); an accepted quote's pool size stays locked | **New · Tested** | — |
| DS4 | The paving width asked for is kept when a garden is scaled down tight, so it comes back when the garden grows again | **Tested** | — |
| DS5 | Zoom the garden plan (50% to 300%, and Fit) for big or detailed gardens; Undo brings back any resize or scale | **New · Tested** | Real browser |
| DS6 | Background music (owner, 12 Dec 2026: "use this song to play auto until pressed music off with a symbol on the freeze panel with the total on"): Rolling Downs, the owner's own track, plays quietly on a loop when the customer's proposal opens, until they press the music-note button on the bar with the total (on the signing page it sits at the top). Where a browser holds sound back, it starts at the first tap. Off is remembered on that device | **New · Tested** | Real browser: 19 checks, including a browser that holds sound back |
| DS7 | It pauses while the page is hidden and while a painting's piano tune plays, then carries on; never in the Quote Studio editor; each quote can turn it off (Quote details, Background music); music can never stop the proposal loading | **New · Tested** | — |
| DS8 | The song file has its tags removed (no account names in the public repository); audio streams from the network rather than the offline cache, so seeking works | **Checked** | — |
| DS9 | App release | **Deployed 12 Dec 2026** | PR 165 merged 12 Dec 2026; live now serves v1.164.0, which includes it; check-live: all files match |

## Project investment and extras, any time · v1.157.0 · deployed

Owner (12 Dec 2026): the "Your project investment" section "needs to match the style and improve it if you can". Findings: the rest of the proposal uses the cover's deep pool water with soft waves, teal labels and white rounded cards; the investment section was a flat dark panel with gold labels and loose figures, so it read as a different document at the moment that matters most.

| # | Change | Status | Evidence |
|---|---|---|---|
| IN1 | The section sits on the cover's pool water (the same background, light and waves, so it follows each quote's look) with teal labels like the rest of the proposal | **New · Tested** | Real browser: label colour matches the cover's; water present |
| IN2 | A white statement card, like the option cards: the total, valid-until date, and Before VAT, VAT and Total lines that add up | **New · Tested** | Before VAT + VAT = Total = the headline figure |
| IN3 | What is included: every chosen option by section, each section named once, with its price; when a section hides its prices the list shows names only, and hidden sections are left out | **New · Tested** | Line prices add up to the before-VAT figure; a hidden-price section shows no prices |
| IN4 | How you pay: numbered stages coloured to match a bar split in proportion, adding up to the total | **New · Tested** | Bar widths in proportion; stages sum to the total |
| IN5 | The way on: Review and sign, and Ask a question first, with a reminder that choices can still change before signing; after acceptance, a thank-you line instead | **New · Tested** | Review and sign opens signing; the question box opens |
| IN6 | Follows the customer's choices as they change; one column on a phone with nothing off the side; prints as a plain card without the water or buttons; text 12px and up; design colours only | **Tested** | Real browser: 20 checks (investment) and 28 checks (extras) |
| IN7 | Extras, any time (owner, 12 Dec 2026: "the customer can ask for extras at any point throughout the project, then it can follow up with a linked quote… everything recorded and quoted and the customer has the power"): a section on the customer's proposal, before and after signing, to ask for anything more, with ideas from the add-on choices they have not picked | **New · Tested** | Real browser: asked from a staff preview and from a signed proposal |
| IN8 | Every request is recorded on the proposal and in its activity, and listed for the customer with its progress (Asked, Being priced, Quote ready, Approved) or the outcome (added to the proposal, not possible with the reason, withdrawn, declined); a request not yet priced can be withdrawn | **New · Tested** | Server test against an in-memory database; requests carried onto a new version of an unsigned proposal |
| IN9 | Quote Studio Extras tab: every request, how many still need an answer, and a clear check when all are answered; Being priced, Add to this proposal (before signing), Not possible (with a reason the customer sees), and Quote this extra, which starts a quote carrying the request. Once the project exists it is a linked project extra, so approval updates the project once, as before | **New · Tested** | Real browser: the new quote carries the request and the project link |
| IN10 | The customer has the power: when the linked quote is sent their request shows Quote ready, and they open, review and sign it from their own proposal link; approved extras show beside the investment. A linked quote opens only from the proposal it answers, and has a way back to it | **New · Tested** | Server: another customer's link and an unlinked quote are refused; signing marks the request Approved |
| IN11 | No database change: requests use the existing proposal record and question messages; staff updates need a signed-in Admin or Operator | **Checked** | — |
| IN12 | App release | **Deployed 12 Dec 2026** | PR 164 merged; live serves `pool-shed-v1.157.0-investment-extras`; check-live: all 252 files match; customer page, Quote Studio, engine, Design view, plan and proposal files identical to the build; portal and app CSS identical to the built copies; the extras server action answers on live; GitHub build and live checks and Vercel passed |

## Piano music, How it works and night lights · v1.156.0 · deployed

Owner (12 Dec 2026): "maybe have nice piano music in it"; then make sure How it works on the pool layout works properly and shows the natural pool systems (skimmer, oxygenator, phosphate filter, UV, filters of layered mesh boards, as on a koi pond) as options; and the pool lights should glow the water at night without the light passing the coping. Findings: browsers block sound until the person presses something, so music must start from a button; recorded tracks bring licences and file storage, so the tunes are written for The Pool Shed and played by a piano made in the browser (Web Audio), which needs no files and adds about 9 KB.

| # | Change | Status | Evidence |
|---|---|---|---|
| PM1 | Three original piano tunes: Calm morning (flowing, D major), Summer afternoon (light and lilting, F major) and Quiet evening (a slow waltz in A minor); every note checked against its key and chord, and the second time round a soft second voice joins the tune | **New · Tested** | Notes in key, every bar full, a minute of each tune written into a test sound system |
| PM2 | A piano made in the browser: string harmonics that mellow as each note dies away, a little chorus, gentle left-to-right spread and the ring of a room; played softly and evened out, never loud | **New · Tested** | Rendered offline in Chrome: peaks about a quarter of full volume, no clipping |
| PM3 | Play music button under the painting, for the customer and in Quote Studio's preview. It never plays by itself; one painting plays at a time; it fades away when the painting scrolls off screen or the page is hidden, and comes back when it returns; Evening makes it mellower | **New · Tested** | Real browser: nothing plays on load; plays on press; second painting takes over and the first button resets; quiet off screen, back on screen, stops on Stop music; no errors |
| PM4 | Chosen per quote in Quote Studio under Life in the painting: No music, Calm morning, Summer afternoon or Quiet evening. Saved quotes offer Calm morning until changed | **New · Tested** | Odd saved values fall back; all other scene choices unchanged |
| PM5 | How it works follows the parts actually placed on the layout, on both swimming and natural pools, even with the part animations switched off: each step's pipes appear as it is told and stay, the parts in that step are ringed, long captions wrap inside their box, and the caption sits above the part so it stays in view. Pressing How it works always plays from step 1, even if the painting was paused (before, it froze on an empty frame). The intake names what is there: a skimmer alone is no longer called "skimmers and the main drain" | **Fixed · Tested** | Journey in the right order from the parts placed; only placed parts told; every timing valid; real browser: plays after a pause, one step showing |
| PM6 | Natural pool filtration, as options only, from how swimming ponds and koi ponds are filtered: skimmer and bottom drain, then a sieve or drum filter, the pump, a biofilter of layered mesh boards (coarse to fine, where good bacteria live), the phosphate filter, a UV clarifier after the filters, back to the swim zone or over a waterfall; plus an oxygenator (air pump and air stone), the airlift, the flush valve and the planted gravel. New parts: drum filter, biofilter (layered mesh boards), UV clarifier, oxygenator | **New · Tested** | Each has its own drawing for the button, plan and painting, and works in the painting (drum turns, UV glows, air bubbles) |
| PM7 | Cut-aways in How it works show what happens inside: the mesh boards catching dirt coarse to fine, water drawn down through the gravel to the pipes, the drum's fine mesh rinsed clean, the media holding phosphate, UV light stopping green water, and the air stone adding oxygen | **New · Tested** | Five cut-aways for a full kit, each labelled |
| PM8 | Quote Studio advises on natural pool filters: a small planted zone needs a biofilter and phosphate filter; a UV clarifier should run sparingly on a timer, as it also removes the tiny water life that keeps a natural pool clear; the chlorine or salt warning stays | **New · Tested** | — |
| PM9 | Pool lights at night: in Evening the water glows from each light, shining into the pool from its wall, and the glow is held inside the pool wall so the coping and paving stay dark; the daytime shimmer is kept in the water too; lights glow even with part animations switched off | **Fixed · Tested** | Glow clipped to the pool outline; no light glow outside the water; real browser: Evening shows the glow inside the pool |
| PM10 | App release | **Deployed 12 Dec 2026** | PR 163 merged; live served `pool-shed-v1.156.0-music-works-lights`; life, sketch, studio, plan and customer page files identical to main; GitHub build and live checks and Vercel passed |

## Watercolour life · v1.155.0 · deployed

Owner (12 Dec 2026): the animation "doesnt look like the style of the water colour and looks too much like a shape than a person", the birds and butterfly "dont look water colour style and scale of them look odd too", wants "more breeds of dogs too, like a beagle, corgi", movement "more life like but water colour", and "stright lines as a splash doesnt fit the water colour style". Findings: the figures were flat filled ellipses and circles with no pigment edge, glaze or pen line, so they did not match the painting; sizes were guessed per creature, so at a typical 10 m pool a swallow's wings spanned about 1.3 m (twice a person's shoulders), a butterfly about half a metre and a robin was as wide as a person; splashes and the crawl wake were straight white lines and plain circles; and there were five dogs. Reference: watercolour painters keep water soft (wet-in-wet with a few harder edges laid on later), show splashes as spatter and flicked drops, and show ripples as a few broken rings.

| # | Change | Status | Evidence |
|---|---|---|---|
| WL1 | Everything alive is drawn in centimetres at its real size against the pool's own scale; small creatures are drawn a little larger than life so they can be seen, never larger than a person (a swallow is now about a person's width, a butterfly about a third of it, a mallard its real 58 cm) | **New · Tested** | `test-watercolour-life-v1155`: size ratios measured from the painted layer |
| WL2 | Painted like the garden: loose hand-drawn shapes, a wash whose pigment pools darker at the edge, paper-white glazes where the light falls and a broken pen line just off the colour; no blur filters, so it stays smooth on a phone | **New · Tested** | edge, glaze and pen strokes present; no straight-line strokes anywhere |
| WL3 | People: shoulders, swimwear, hair (long, bun, crop, short, bald) and swim caps; arms swing and legs step like a real walk seen from above, the body sways, the head looks about while standing; front crawl with alternating arms, a breathing turn and kick foam; breaststroke with a sweep, a frog kick and a ring from each stroke; each person throws a long soft shadow showing the whole figure, always falling the same way as the painting's shadows | **New · Tested** | one shadow per person; body and head painted once and reused in every pose |
| WL4 | Splashes and ripples: the water darkens and blooms with white foam, drops flick out, and broken rings spread and soften, easing out like real water; also used for the swallow drinking, the frog landing and a swimmer stepping in | **New · Tested** | splashes contain foam, broken rings and drops, no lines |
| WL5 | 20 dog breeds, each at its real size and shape with its own coat, ears, tail and markings, trotting with diagonal legs together and a wagging tail: golden, black, chocolate and yellow labradors, labradoodle, cockapoo, springer spaniel, Cavalier, beagle, corgi, dachshund, French bulldog, pug, border collie, German shepherd, dalmatian, Jack Russell, westie, Staffie and whippet. Each button on the Pool layout step shows a little painting of the breed | **New · Tested** | every breed paints cleanly; saved dogs (golden, labradors, doodle, spaniel) unchanged |
| WL6 | Swallows, butterflies (peacock, tortoiseshell, white, brimstone, red admiral) with fluttering wings, robin, dragonflies, mallards, frog, kingfisher and bees redrawn in watercolour | **New · Tested** | — |
| WL7 | Every animation timing is valid, so no browser skips a part | **Tested** | keyTimes, values and easings checked for every animation |
| WL8 | App release | **Deployed 12 Dec 2026** | PR 161 merged; live serves `pool-shed-v1.155.0-watercolour-life`; check-live: all 252 files match; life, studio, CSS, plan and customer page files identical to the build; GitHub build and live checks and Vercel passed |

## Hopper where it really is · v1.154.0 · deployed

Owner showed (12 Dec 2026) a liner maker's specification for a 12 x 24 ft hopper pool (5 ft slope to a 4 x 4 ft deep floor, a 7 ft long slope, 8 ft of shallow floor, 6 ft deep, 4 ft walls) and said the system "puts it in the wrong place", asking for it to be "adjustable and be able to rotate and move". Findings: the Quote Studio plan drew a fixed trapezoid in the middle and the painting a darker patch on the right, so the two did not even agree; the saved shallow floor and slope lengths (also sent by the site survey) were not used by either; the depth labels, default steps and the diver always assumed the deep end was on the right; and sizes such as 7.32 m or 1.17 m could not be saved because the size fields only accepted 0.1 m or 0.05 m steps.

| # | Change | Status | Evidence |
|---|---|---|---|
| HP1 | One hopper model for the plan, the painting and the customer page: which wall the deep end is at, the slope from the deep-end wall to the deep floor, the deep floor's length, width and position across, the long slope and the flat shallow floor, always adding up to the pool. A survey's shallow floor and slope lengths are kept; the rest is split 5 to 4 between the deep-end slope and the deep floor, a third of the width wide, as on a typical liner drawing (the 24 x 12 ft example comes out exactly: 5, 4, 7 and 8 ft) | **New · Tested** | `test-hopper-v1154` |
| HP2 | On the Pool layout step the plan shows the deep floor with slope lines to the corners and the line where the shallow floor starts, like the liner drawing. Drag the deep floor to move it, drag its round corner to size it; Turn ↺, Turn ↻ (deep end to any wall), Swap ends, Centre across and Standard layout. Deep end, deep-end slope, deep floor length, width and off-centre, and shallow floor length can be typed; the long slope is worked out | **New · Tested in a real browser** | `test-hopper-browser-v1154` (22 checks): 24 x 12 ft typed and saved exactly; dragged, sized, turned round all four walls |
| HP3 | Side section through the deep floor under the plan, every length in metres and feet, with the wall and deep floor depths | **New · Tested in a real browser** | 1.52 m · 5′, 1.22 m · 4′, 2.14 m · 7′, 2.44 m · 8′ |
| HP4 | The painting draws the hopper where it is: slope faces in their own washes, a darker deep floor and fine ink lines to the corners. "shallow" and "deep" sit over their own ends; default corner or full-width steps and the sun ledge go to the shallow end; the swimmer dives in beside the deep floor and climbs out at the shallow end. The customer page shows the same | **New · Tested in a real browser** | customer page hopper identical to the editor's |
| HP5 | Pool sizes and depths now save with any figure (7.32 m, 1.17 m), so converted feet and inches can be entered | **Fixed · Tested in a real browser** | — |
| HP6 | A long footer under the painting (a customer name, the shape and a finish) no longer runs into the small note beside it: the note moves up a line only when they would touch | **Fixed · Tested** | measured in Chrome; paintings without the overlap are unchanged |
| HP7 | Natural pools never draw a hopper; every other shape paints exactly as in v1.153 | **Tested** | byte-for-byte comparison |
| HP8 | App release | **Deployed 12 Dec 2026** | PR 160 merged; live serves `pool-shed-v1.154.0-hopper`; check-live: all 252 files match; painting, plan and customer page files identical to the build; GitHub build and live checks and Vercel passed |

## Life in the painting, indoor pools, coping and paving · v1.153.0 · deployed

Owner asked (12 Dec 2026) for the pool layout to be "completely custom like the colour of coping stones to the paving slabs and what type", and, once the design is done, for animations showing "how the components work", a woman or man in a swimming costume jumping in, people walking around, birds and wildlife for natural and normal pools, a dog walking round the pool, reaching "the different audience", professional and with "the wow factor", keeping the watercolour style. Then for a toggle so the design is indoor or outdoor and "reflects that enviroment". Findings: the coping and paving were painted in a fixed sandstone guessed from the quote's wording; the painting was still; there was no indoor setting.

| # | Change | Status | Evidence |
|---|---|---|---|
| PL1 | Coping and paving on the Pool layout step: 8 coping materials (Indian sandstone, porcelain bullnose, granite, limestone, travertine, reconstituted stone, brick on edge, composite edge) and 12 paving materials (adds block paving, granite setts, resin-bound gravel, gravel, composite and timber decking, lawn to the coping), each in its own colours (25 in all) and laying patterns (random sizes, grid, stretcher bond, herringbone, basket weave, boards), every one with a watercolour swatch. The painting lays them at their real size with joints that stop at the coping, and lists them in the key. "Match the quote's choices" goes back to the old painting | **New · Tested in a real browser** | `test-pool-life-v1153`, `test-pool-life-browser-v1153` (36 checks) |
| PL2 | Indoor or outdoor toggle beside Pool type. Indoors the painting becomes a pool hall: walls, a glazed garden side with folding doors, sunlight on the floor, roof beams, downlights, potted palms, light grey anti-slip porcelain tiles unless another floor is chosen ("Floor" in the key), titled "Your indoor pool". Natural pools stay outdoor | **New · Tested in a real browser** | toggled in Quote Studio; natural pool turns Indoor off |
| PL3 | Life in the painting, on the customer page and in Quote Studio: people in swimming costumes walking round, diving in at the deep end, swimming lengths and climbing out by the steps; children splashing; a dog trotting round the paving and stopping to sniff; swallows, butterflies and a robin outdoors; on natural pools dragonflies, a pair of mallards, a frog hopping between lilies, a kingfisher diving and bees at the planting. Staff choose who is in the picture (no one, a woman, a man, a couple, two women, two men, a family with children, an older couple), skin tone (mixed or one of six), a dog (five breeds or none), and whether wildlife and working parts show; or a still painting. Drawn in the same watercolour style, on its own layer laid exactly over the painting, so the painting itself is unchanged | **New · Tested in a real browser** | family and golden retriever seen moving on the customer page, lined up with the painting |
| PL4 | Each part shown working: skimmers drawing a leaf in, returns and floor inlets pushing water, the drain, lights glowing, massage and swim jets, bubblers, waterfall and deck jets, slide, shower, auto top-up, the heat pump's fan and the robot cleaner sweeping the floor. "How it works" hides the people and walks through the water's journey with captions and pipes under the paving (skimmers and drain, pump and filter, heat pump, returns, cover rolling out); for natural pools, water drifting through the planted gravel and back clean. "Evening" dims the garden and lights the pool | **New · Tested in a real browser** | captions and evening view checked |
| PL5 | Care for every viewer: it pauses when scrolled away, starts still for people who ask their device for reduced motion (with a Play button), never blocks clicks, is hidden from screen readers, and is left out of print. Saved quotes with none of this chosen paint exactly as before | **New · Tested** | four saved-style paintings byte-identical to v1.152 |
| PL6 | App release | **Deployed 12 Dec 2026** | PR 159 merged; live serves `pool-shed-v1.153.0-pool-life`; check-live: all 252 files match; painting, life, Quote Studio and customer page files identical to the build; GitHub build and live checks and Vercel passed |

## Every pool component, pool finishes and natural pools · v1.152.0 · deployed

Owner asked (11 Dec 2026) for "all the components you can have on a pool" in the Pool layout list, each "with the water colour drawing of it so it relates to it really well"; then for "pool liners, tiles so it relates to the colour of the pool in the drawing"; then for "the natural pool side too", with a researched list of natural pool plants and any special natural pool components. Findings: the list had eight parts shown as letters on black circles; the painting drew every placed part as the same small square; the water colour came only from the wording of the quote's choices; there was no natural pool.

| # | Change | Status | Evidence |
|---|---|---|---|
| PC1 | 26 pool components in five groups (in the water; getting in and seating; water features and play; covers and safety; around the pool), each with its own watercolour drawing. The same drawing is used on its button, its marker on the pool plan and in the customer's painting, drawn to scale and turned to face the water. New wall parts start on the pool wall, floor parts in the water, others on the paving. The eight existing part types are kept, so saved quotes are unchanged | **New · Tested in a real browser** | `test-pool-components-v1152`, `test-pool-components-browser-v1152` |
| PC2 | A placed part stands for the matching choice (lights, steps, cover pit or roller, swim jet, massage jets, alarm, robot cleaner, waterfall or deck jet, sun ledge, bench): drawn where it was put, numbered once under the choice's name, instead of in the default spot | **New · Tested** | two lights placed with "White LED lights" show one key entry |
| PC3 | Pool finish picker: 22 liners, tiles, renders and a painted finish, each with a swatch. The water in the painting takes the finish's colour and pattern (tile grid, mosaic, quartz speckle, mosaic-print border, stone effect) and its name appears under the painting. "Match the quote's choices" keeps the old behaviour | **New · Tested in a real browser** | sand liner turquoise, grey porcelain tile grid, blue mosaic |
| PC4 | Natural pool type: planted gravel zone, lily zone and swim zone with areas, set by side (or all the way round) and percentage, with checks against a UK grower's design figures (planted zone 25–40% at 0–10 cm over gravel, lily zone 10–25% at 40–80 cm, swim zone 35–65%, 1–2 m deep), gravel, liner, entry strip, water testing and planting density; a warning if the quote's choices include chlorine or salt | **New · Tested in a real browser** | zones repaint as typed; under 25% is flagged |
| PC5 | 38 natural pool plants in five groups (shallow planted edge, water lilies, oxygenators, floating, moist edge), each with its watercolour picture, Latin name, UK-native flag, planting depth and a note; quantities suggested from zone area and density, or typed. 15 plants never to use (the 2014 England sale ban, invasive non-natives, plants too vigorous for swimming water). Sources: Devon Pond Plants' natural swimming pond helpsheet, the GB Non-Native Species Secretariat's Be Plant Wise list, GOV.UK's 2014 sale ban notice, Lume's natural pool plant guide | **New · Tested in a real browser** | every chosen plant painted in drifts and numbered in the key; customer page shows them |
| PC6 | Natural pool parts (in-gravel skimmer, airlift, gravel filter pipes, circulation pump, sieve pre-filter, phosphate filter, flush valve, swim entry strip, timber jetty, edge boulders), offered only for natural pools; gravel-filter parts sit in the planted gravel. Black EPDM liner is the natural pool's default finish. Switching back to a swimming pool keeps the planting | **New · Tested in a real browser** | — |
| PC7 | App release | **Deployed 12 Dec 2026** | live serves `pool-shed-v1.152.0-pool-components`; check-live: all 251 files match; GitHub build and live checks and Vercel passed |

## The customer's garden, to scale · v1.151.0 · deployed

Owner asked (11 Dec 2026) whether the painting changes live while the quote is being edited (it did in the brochure editor's preview, but the Pool layout step only showed the plain plan), then asked to "add plantroom location and other parts in the image, and boundry lines etc" so that it is "custom to every detail as the customer needs to be able to see it that its theres in their location". Findings: pool features on the plan were added at fixed spots and could not be moved; there was no garden around the pool.

| # | Change | Status | Evidence |
|---|---|---|---|
| LP1 | "What the customer sees" under the plan on the Pool layout step: the customer's painting and numbered key, from this layout and the choices currently selected, with the same garden the customer sees; repaints as sizes, depths, garden settings or item details are typed (before saving, with a "Not saved yet" note) and when the shape, a feature or a choice changes | **New · Tested in a real browser** | `test-layout-painting-v1151`, `test-layout-painting-browser-v1151` (44 checks) |
| LP2 | "The customer's garden", to scale in metres: garden width and depth, pool position, paving round the pool, north, and each boundary as fence, wall, hedge, open or the house. Add and drag into place a plant room, house, garage, building, shed, patio, decking, path, flower bed, tree, hedge, pergola, hot tub, gate, access route or note; set each one's name and exact size; turn, duplicate or remove. New items land in the first clear spot. Every change is one Undo step | **New · Tested in a real browser** | tree, pool and pool features dragged with the mouse; exact sizes saved; Undo reverses a drag and the removal of the garden plan |
| LP3 | The painting draws the garden to scale: boundaries in their materials, the house along its side, the plant room where it was placed with its kit and the pipe run to the pool, each item painted and named, planting along fences and walls, a scale bar and north arrow, "drawn to scale from the site measurements". Covers' rollers move to the open end when the pool is against a boundary. Quotes without a garden plan paint as before. Damaged garden data never breaks the painting; names are escaped | **New · Tested in a real browser** | the customer page paints the garden from a staff preview |
| LP3b | Owner spotted (11 Dec 2026) the pool going over the boundary at its scale. Fixed: the pool, its coping and the paving round it always stay inside the boundaries, whether the position is typed or dragged; in a tight garden the paving narrows to fit and the panel says so; the panel shows how far the pool can move; items stay inside the garden (gates sit on the boundary line); a cover pit or roller never crosses a boundary | **Fixed before release · Tested** | 400 random gardens and positions checked; dragging and typing past the boundary stop at it |
| LP4 | Pool features (skimmers, returns, lights…) can now be dragged into place on the pool plan | **New · Tested in a real browser** | skimmer moved and put back with Undo |
| LP5 | Saving a quote as a template leaves the customer's garden out, so one customer's site never reaches another's quote | **Fixed before release · Tested** | template made from a quote with a garden has none |
| LP6 | App release | **Deployed 11 Dec 2026** | PR 156 merged; live serves v1.151.0; check-live 251 files match; garden, painting and Quote Studio files identical to the build; GitHub checks and Vercel passed |

## Watercolour pool painting · v1.150.0 · deployed

Owner asked (11 Dec 2026) for the "Your pool layout" to be "a proper hand sketch effect pool drawing" with "a posh, high end look", unique to the customer's choices and changing when they change a choice. After screenshots the owner chose an illustrated garden plan seen from above, then asked for it to look "more like water colour art work done by a professional artist". The drawing is original artwork made in code; no outside images or services.

| # | Change | Status | Evidence |
|---|---|---|---|
| WP1 | The customer's pool painted as a watercolour garden plan on paper: transparent washes with darker edges and granulation, water tinted by the chosen finish (liner, mosaic, quartz), stone or porcelain terrace and coping, loosely painted planting, boulders, loungers and a plant room, a fine pen line over the top, signed in the margin with the customer's name, size and shape. Every pool shape, including freeform | **New · Tested in a real browser** | `test-pool-sketch-v1150`, `test-pool-sketch-browser-v1150` |
| WP2 | Painted from the customer's current choices: steps, sun ledge, bench, cover, lights, heating, filtration, automation, jets, cleaner, alarm and water feature drawn in place, with a numbered key in the quote's own wording. Changing a choice repaints the drawing and paints in only what is new; the garden is seeded by the quote, so each customer's is their own and stays the same between visits | **New · Tested in a real browser** | seven choices changed; the painting and key follow, replaced items gone |
| WP3 | Washes go down first, then the water, pen lines and features as the drawing comes into view; still for reduced motion; whole in print; on a phone it keeps a readable size and swipes inside its frame. Runs under the customer page's security policy; falls back to the plain plan if it cannot load. Damaged custom shapes are painted as a rectangle instead of failing | **New · Tested in a real browser** | desktop, 390 px phone, reduced motion, editor preview, fallback |
| WP4 | App release | **Deployed** | merged as pull request 155; live service worker `pool-shed-v1.150.0-pool-sketch`; check-live: live matches this build (251 files); the painting, customer page, motion, styles and engine files identical on live; /proposal loads the painting under `script-src 'self'`; GitHub checks and Vercel success |

## Quote editor checked · v1.149.0 · deployed

Owner asked (11 Dec 2026) for "the back end to edit the quote to be professionally checked", to "go through all the pages and buttons on the editing side" and "check through eveery button and link and make sure its works as it should". Findings: screenshots of 24 editing screens and an automated test that clicked every editing control and checked the quote after each one. Four real faults: Undo sometimes needed two presses (every change was saved twice, the second save differing only in its time stamp); the work type "New Pool Build" was not in the list, so the form showed the first choice and saving overwrote it; "Create revision" on an unsent draft quietly made a duplicate quote; the send checks warned about a supplier SKU and cost for typed-in lines and included £0 items. Also mixed names for sending, developer wording on several screens, removals with no feedback, empty pages with only a table header, the customer page's bottom bar wrapping in the editor and on tablets, and Azzy covering the editor's menu.

| # | Change | Status | Evidence |
|---|---|---|---|
| QE1 | One Undo press reverses one change: a save that changes nothing but the time stamp no longer adds an undo step | **Fixed · Tested in a real browser** | `test-quote-editor-v1149`; three hides then one Undo shows exactly one again |
| QE2 | Work type kept on save: one shared list including New Pool Build, and a saved value missing from the list stays selected | **Fixed · Tested in a real browser** | Proposal save keeps "New Pool Build" |
| QE3 | Create revision appears only after a version has been sent; the Versions card explains sent versions | **Fixed · Tested in a real browser** | no Create revision on a draft |
| QE4 | Send checks warn about supplier SKU and cost only for catalogue products | **Fixed · Tested** | unit test with typed-in, included £0 and catalogue lines |
| QE5 | "Send to customer" everywhere; send window in plain words; plain wording on the editor, Pricing & payments, Handover, Engagement and Approvals; list shows "Not sent yet" and "No costs entered"; empty Engagement page explains itself | **Changed · Tested** | old phrases checked absent |
| QE6 | Removing a choice, block, picture, section or layout feature says so and that Undo brings it back; approving a price says so | **New · Tested in a real browser** | toast after removing a choice |
| QE7 | Editor preview has no opening screen or motion; customer bottom bar on one line from 761 to 1180 px; Hide on the cover is not a danger button; option panel labels left aligned; pool size boxes two to a row; Azzy at the bottom right while editing a quote | **Fixed · Tested in a real browser** | `test-quote-editor-browser-v1149` (69 checks) |
| QE8 | App release | **Deployed** | merged as pull request 154; live service worker `pool-shed-v1.149.0-quote-editor`; changed files identical on live; GitHub checks and Vercel success |

## Quote experience and pool build template · v1.148.0 · deployed

Owner asked (11 Dec 2026) to "go through every bit of detail and all the pages and links and buttons and make sure everythign works on the quote section", make it as professional and user friendly as possible with animations like the opening screen, and "create the best template layout for a pol build". Findings: an automated walk clicked 1,137 buttons across 42 Quote Studio screens and every button on the customer page. No errors, but "Back to quotes" on Templates did nothing, Refresh gave no sign of working, and on the customer page the header text, logo mark and Save PDF were dark on dark, the running total was cut off and covered by the staff preview label, many labels were 7 to 10 px, the menu lost its place between sections, every choice group was labelled "Your project", and the signing page talked about a "CRM record".

| # | Change | Status | Evidence |
|---|---|---|---|
| QX1 | Built-in "New pool build" starter template: 14 brochure sections, 11 specification choice groups, 7 build stages, included and not included, questions, terms, investment and signing. No prices shipped; "Make it yours" copies it into your own templates (prices are kept by saving a priced quote as a template); the starter cannot be deleted; a quote warns about choices with no price | **New · Tested in a real browser** | `test-quote-experience-v1148`, `test-quote-experience-browser-v1148` |
| QX2 | Customer opening screen (logo on pool water, status, progress) held 1.5 s on the first open in a session, gone at once later; a 12 s failsafe; still for reduced motion | **New · Tested in a real browser** | first open over 1.4 s, later opens quicker, reduced motion still |
| QX3 | Motion on the customer page: pool water on a cover with no photo, headline words rise, sections and cards rise into view, the chosen card pops with a tick, totals count. None while staff edit, none for reduced motion, all shown when printing | **New · Tested in a real browser** | desktop and 390 px phone |
| QX4 | Readability: header readable with the real logo, menu marks the section you are in, all text 12 px or more, running total never clipped, staff preview label moved, proper labels on choice groups, plain-words signing page, Back to proposal is a clear button on the dark signing panel, the valid-until date is written out (10 January 2027) | **Fixed · Tested in a real browser** | no text under 12 px; menu Overview, Vision, Choices, Investment in order |
| QX5 | Quote Studio: "Back to quotes" leaves Templates; Refresh fetches the latest changes and says so; screens fade in when you move between them; starter cards stand out | **Fixed · Tested in a real browser** | walk of 1,137 clicks, no errors |
| QX6 | App release | **Deployed** | merged as pull request 152; live service worker `pool-shed-v1.148.0-quote-experience`; check-live: live matches this build (250 files); new and changed quote files identical on live; /proposal serves the opening screen under `script-src 'self'`; checks success |

## Un-invoice and tidy delete · v1.147.0 · deployed

Owner asked (11 Dec 2026) to remove a sales order "even if its invoiced", whether deleting would "correct the links to it and warnings", and then: "we should be able to un invoice orders and be able to correct them until payment has been made". Findings: an invoiced order could not be un-invoiced at all. Deleting an order removed only the order, leaving its open warnings in the action queue and its notifications pointing at nothing.

| # | Change | Status | Evidence |
|---|---|---|---|
| UI1 | **Un-invoice** on the order page (in place of Invoice) for an invoiced order with no payment, for Admin or Accounts. It asks what needs correcting, then puts the order back to its earlier step (Shipped if everything has gone) and on the invoice-ready list | **New · Tested in a real browser** | `test-uninvoice-browser-v1147` |
| UI2 | An invoice made on the order is reopened and keeps its number when invoiced again. A ledger invoice is cancelled with a full credit note (the ledger is never edited, so VAT and sales stay right); invoicing again gives a new number. Shipped stock stays shipped | **New · Tested in a real browser** | credit note raised for the ledger invoice only, with the reason |
| UI3 | Paid, part paid or part credited stays locked and points to Accounting; a reason is required. The reason, old invoice and credit note are kept on the order, in its notes and in the audit log | **New · Tested in a real browser** | paid on the order and paid in the ledger both refused; blank reason refused |
| UI4 | Deleting a sales order (unchanged rules) now cancels its open warnings with "Sales order deleted" (history kept), removes its notifications and their read marks, and records the deletion in the audit log. An invoiced order says to un-invoice it first | **New · Tested in a real browser** | after delete nothing else in the workspace mentions the order |
| UI5 | App release | **Deployed** | merged as pull request 151; live service worker `pool-shed-v1.147.0-uninvoice`; check-live: live matches this build (248 files); un-invoice and delete files identical on live; checks success |

## Opening screen · v1.146.0 · deployed

Owner asked (11 Dec 2026) for "more of a animation loading screen and on a much professional level", then: "pool bros is the brand but the system title is the pool shed, i would like pool shed to be bigger". Finding: the opening screen was a white card with a small logo and a sliding bar, and it vanished in 0.18 s.

| # | Change | Status | Evidence |
|---|---|---|---|
| OS1 | New opening screen in the sign-in colourway: "The Pool Shed" as the large title ("Pool Shed" in the brand gradient), the full Pool Bros logo above it floating with ripples beneath, three layers of pool water rolling along the bottom, soft drifting light, a status line ("Connecting securely", "Loading your workspace", "Ready") and a brand-gradient progress bar that fills when ready | **New · Tested in a real browser** | desktop and 390 px phone frames |
| OS2 | It dissolves (lift, fade and soft blur, 0.5 s) into the app or sign-in. The first open in a browser session holds it for at least 1.4 s so the animation is seen; later opens go as soon as Pool Shed is ready. With reduced motion it is still and goes at once | **New · Tested in a real browser** | `test-opening-screen-browser-v1146`: first open about 2.3 s, later opens about 0.7 s, reduced motion about 0.3 s; sign-in shows; no errors |
| OS3 | Logo comes from the offline copy, colours from the colour tokens only; the water and light are hidden from screen readers | **New · Unit tested** | `test-opening-screen-v1146` |
| OS4 | App release | **Deployed** | merged as pull request 150; live service worker `pool-shed-v1.146.0-opening-screen`; check-live: live matches this build (247 files); opening screen files identical on live; checks success |

## Quote gradients and clips · v1.145.0 · database `045` · branch `quote-gradients-clips`

Owner asked (11 Dec 2026) for gradient background colours for "a professional look" and to "be able to add short clips", then made clear this is "only for making the quote side but be able to choose which one when editing the choices for the customers". Chose both YouTube/Vimeo links and uploaded clips. Finding: the private quote-media store took pictures and PDFs only (12 MB), and requests through Pool Shed's server stop at about 4.5 MB, so uploaded clips go straight to storage with a one-time address; the customer page's security rules blocked video and outside players.

| # | Change | Status | Evidence |
|---|---|---|---|
| QL1 | Seven gradient backgrounds (Aurora, Soft wash, Pool blue, Sunset, Lagoon, Midnight, Brand colour) and None, shown as swatches in the brochure editor: on each choice card ("Card background", or the group's), on each choice group ("Group background", or the theme's) and under Theme ("Background for choices", the quote's default). Only names from the list are saved; nothing typed becomes page styling | **New · Tested in a real browser** | `test-quote-looks-browser-v1145`, `test-quote-looks-v1145` |
| QL2 | Customer page: the chosen gradient behind the choice group and on each card, with white text on the deep ones (Lagoon, Midnight, Brand colour) and dark text on the light ones; kept in the printed copy | **New · Tested in a real browser** | Lagoon card text white; Aurora group; Sunset card; 390 px phone view |
| QL3 | Short clip on each choice, next to its photo: paste a YouTube or Vimeo link (unlisted links work), or upload an MP4, WebM or MOV up to 30 seconds and 20 MB. Other links are refused with a message | **New · Tested in a real browser** | — |
| QL4 | Uploaded clips play silently on a loop in the card (photo first; paused when off screen; still when the device asks for reduced motion), with "Watch with sound". Links show the photo (or the YouTube picture) with a play button. Either opens a full-screen player; YouTube uses its privacy-enhanced player | **New · Tested in a real browser** | Play opened `youtube-nocookie.com/embed/…`; Escape closes it; selecting a card unchanged |
| QL5 | Clip upload: Pool Shed picks the file's place, hands the browser a one-time upload address, the clip goes straight to private storage (never overwriting), then Pool Shed checks what arrived (type and size as storage reports them) before recording it. Staff with write access only, from Pool Shed only. Pictures keep their own path and 12 MB limit | **New · Unit tested** | storage stood in for: nothing recorded before the check, oversized and missing files refused, folder names cannot be climbed |
| QL6 | Database `045`: quote-media accepts the three video types, limit 20 MB (store and its record table). Additive; rollback `045-rollback.sql` | **Applied to live 11 Dec 2026** (owner approved; store limit 20 MB with the three video types, both rules widened, private, row security on, no records changed) · tested on a throwaway database | fresh install + every change loads; a 15 MB MP4 is accepted, a 30 MB one and other types refused; rollback restores 12 MB |
| QL7 | Customer page security rules: video may play from storage (`media-src`), and only the YouTube privacy-enhanced and Vimeo players may be shown in a frame (`frame-src`); everything else unchanged | **Changed · Unit tested** | `vercel.json`, both proposal addresses |
| QL8 | Saved quote templates and copied groups keep their gradients and clips | **Unchanged behaviour** | templates copy whole groups |
| QL9 | App release | **Built · not yet released** | — |

## Audits and site surveys · v1.144.0 · branch `audits-surveys-pages`

Owner asked (9 Dec 2026) for the commercial audit and the domestic survey to "have its own pages and layouts so it has its own location on the side menus", to "look on other systems for the same sort of systems and add anything we think will work for us", for "all singing and dancing audits for both commercial and domestic" that "work and look like the system", a "better and more professional" PDF in the style of the Pool Bros care agreement, and the full Pool Bros logo on a transparent background, not black. Ideas taken from field-inspection and pool-service apps (scored inspections, action registers with owners and due dates, e-signatures, photo mark-up, required photos, water-test logs, scheduled next visits) and from PWTAG guidance for the water ranges. Front end only: no database change. New fields (`workflow`, `waterTests`, `shots`, `signoff`) are added to an audit or survey only when used; every existing audit, survey, finding and photo carries on as it was.

| # | Change | Status | Evidence |
|---|---|---|---|
| AS1 | Own side-menu area "Audits & surveys" (after Projects, clipboard icon) with four pages: Overview, Commercial audits, Domestic surveys, Action register. Removed from Home. Old saved page names (All Audits, Site Visits) open the matching new page. The menu moves the open studio without reloading it | **New · Unit and browser tested** | `test-audits-system-v1144`, `test-navigation-v166` |
| AS2 | Overview page: commercial audits and domestic surveys this month, visits in progress, open and overdue actions, surveys awaiting a quote, average audit score; recently worked on; next visits due; device, offline and backup tools | **New · Browser tested** | `test-audits-pages-browser-v1144` |
| AS3 | Commercial audits and Domestic surveys list pages: search by site, customer or inspector; filter by stage (In progress, Completed, Report issued) with counts; progress, score, red/amber/green counts, next visit, quote link; open or delete | **New · Browser tested** | — |
| AS4 | Action register across every commercial audit: open, overdue, priority (red), ready for review, all; owner, due date, follow-up; opens the audit at its actions | **New · Browser tested** | — |
| AS5 | New visit starts from a searchable customer picker (name, code or address) | **New · Browser tested** | — |
| AS6 | Each visit opens as its own record page: back to its list, kind, site name, stage and score, Download report, and tabs (commercial: Site survey, Water tests, Assets, Upgrades, Actions, Photos and sign-off, Report; domestic: Site survey, Water tests, Photos and sign-off, Report and quote) | **New · Browser tested** | — |
| AS7 | Water tests: free, combined (worked out from total when left blank) and total chlorine, pH, alkalinity, calcium, TDS (against fill water + 1,000), stabiliser, salt, temperature; a guide light and a plain-English reason on each reading; commercial ranges from PWTAG, domestic from common UK service ranges | **New · Unit and browser tested** | — |
| AS8 | Required photo checklist (7 shots each for commercial and domestic) and photo mark-up (draw in red, yellow, blue or white; the original is kept) | **New · Browser tested** | — |
| AS9 | Sign-off: arrival and leaving times, inspector or surveyor and customer names and on-screen signatures (or "customer not available"), next visit (3, 6 or 12 months quick picks), Mark as complete (locks the sign-off), Reopen. Downloading the report of a completed visit marks it "Report issued" | **New · Unit and browser tested** | — |
| AS10 | Compliance score for commercial audits (green 1, amber ½, red 0, not-rated left out) on the list, record and report | **New · Unit tested** | — |
| AS11 | Studio in the Pool Shed look: system colours, font, buttons, cards, tabs and inputs; light and dark follow Pool Shed; sits in the page without a box; fits a phone | **New · Browser tested** | dark and 390 px screenshots |
| AS12 | Reports in the Pool Bros document style (as the care agreement): full Pool Bros logo, blue client line and rule, report information table, key figures in large type, "01 \| Title" sections, steel-blue striped tables, running header and "Pool Bros © year · Page x of y" footer. Commercial adds the score and priority actions on page 1, water test results and visit record and sign-off with signatures; domestic adds water tests, required photos and sign-off | **New · Browser tested** | 19-page commercial and 9-page domestic sample PDFs checked page by page |
| AS13 | Full Pool Bros logo cut out of its black background (transparent PNG, two sizes) | **New** | 960×584 RGBA |
| AS14 | Fixed: opening a visit no longer re-saves it with a new date | **Fixed · Browser tested** | — |
| AS15 | App release | **Built · not yet released** | — |

---

## Domestic site survey · v1.143.0 · branch `domestic-site-survey`

Owner asked (9 Dec 2026) for a "normal site survey" next to the commercial pool audit, "for when I'm quoting domestic jobs", to get "the pool measurements etc" on the first site visit for pool refurbishments and new pool builds, built as "the best professional tool for this". Front end only: no database change. A survey is stored in the same Pool Audits library with `kind: 'domestic'`; every existing audit (no `kind`) stays a commercial audit and carries on as it was.

| # | Change | Status | Evidence |
|---|---|---|---|
| DS1 | Start a domestic site survey from Pool Audits or from the customer profile (new "Domestic site survey" button next to "Commercial audit"). The site address fills in from the customer. The library and the customer's list show which is which | **New · Browser tested** | `test-domestic-survey-browser-v1143`, `test-survey-quote-v1143` |
| DS2 | Project and brief: refurbishment, new build, renovation and extras, conversion or repair; setting, decision makers, timescale, budget (office only), how it will be used, what the customer wants | **New · Browser tested** | — |
| DS3 | Pool measurements in metres or feet (switching converts what was typed): rectangle, Roman end, oval, kidney, L-shape or freeform; flat floor, constant slope or hopper; live plan and side-profile drawing with dimensions | **New · Unit and browser tested** | `test-domestic-survey-v1143` |
| DS4 | Worked out for you: surface area, coping length, average depth, volume in m³, litres and UK gallons, liner or finish area, flow for the turnover, filter size, heat-up energy, fill time, surround area, excavation, spoil and skip loads for new builds. Assumptions can be changed. Figures are marked indicative | **New · Unit tested** | 10 × 5 m, 1–2 m slope → 50 m², 75 m³, 16,498 gallons, 12.5 m³/h |
| DS5 | Condition of an existing pool (16 parts, traffic-light ratings with notes and photos) and the plant room equipment list (make, model, size, age, keep or replace) | **New · Browser tested** | — |
| DS6 | Site and access: narrowest access suggests the machine size (hand dig to large digger); ground, water table, buried services, overhead cables, power supply, water, drainage, listed building or conservation area, works near a boundary, neighbours. Anything that affects the price is flagged | **New · Unit and browser tested** | — |
| DS7 | Sketch pad on site (finger, stylus or mouse; colours; undo) saved with the survey's photos | **New · Browser tested** | — |
| DS8 | Recommended works (24 common items plus your own lines), next steps, quote-by date, office notes | **New · Browser tested** | — |
| DS9 | Report and quote: client summary with "Draft from survey"; "Create quote from this survey" makes a draft project quote in the Quote Studio with the pool layout filled in and each recommended work as a line to price; opening it again goes to the same quote. Nothing is sent to the customer | **New · Browser tested in the real app** | sample data only |
| DS10 | Client PDF: cover with pool size, project and brief, at-a-glance figures, plan and profile drawings, measured and worked-out tables, condition and equipment, site and access, works and next steps, photos and sketches, notes. The budget and office notes are never printed | **New · Browser tested** | 8-page sample PDF checked page by page |
| DS11 | App release | **Built · not yet released** | — |

---

## Pool audit reports · v1.142.0 · branch `audit-report-builder`

Owner asked (9 Dec 2026) for the pool audit to be "more professional", to "use the traffic light system", to "enter a summary to explain what the mission is for that location" and to "edit the images and rotate them on the report". Front end only: no database change. New fields are added to each audit record; every existing audit, finding and photo carries on as it was.

| # | Change | Status | Evidence |
|---|---|---|---|
| AR1 | Mission and site overview: type of visit, mission for this visit, about this location. On the Site survey (new section 02) and the Report tab; opens the PDF | **New · Unit and browser tested** | `test-audit-report-v1142`, `test-audit-report-browser-v1142` |
| AR2 | Traffic lights: overall site rating (worst rated check, grey when nothing rated) with an optional manual rating and reason; a light for every area | **New · Unit tested** | — |
| AR3 | Summary of findings and key recommendations, with "Draft from findings" and "Draft from actions"; left blank, the PDF writes them from the findings | **New · Unit tested** | — |
| AR4 | Photo editing: rotate left/right, brightness, size in the report (small, standard, large), leave out of the report. Stored with the photo; the original file is never changed. The PDF applies the edits to a copy | **New · Browser tested** | rotated portrait photo prints landscape; a left-out photo is not printed |
| AR5 | PDF: cover shows the overall rating and a report reference; new executive summary (rating banner, mission, location, summary, counts) and traffic-light scorecard pages; every page has a section heading; photos framed; footer shows the site and reference. Finding tables now fill the page width (removes a table warning) | **New · Browser tested** | 19-page sample PDF checked page by page, sample data only |
| AR7 | Last visit: a new audit offers to bring forward the site details, location description and equipment list from the customer's previous visit (findings, ratings, photos and asset condition are never copied; nothing already entered is overwritten). The Report tab and PDF compare with the last visit: resolved, still open, got worse and new, area by area | **New · Unit and browser tested** | earlier audit unchanged |
| AR8 | Explanations: a "How to read this report" page with contents, what each light means and what to do next, how the overall rating is worked out; "What happens next" on the summary; every area has an "About this area" panel and an optional inspector's comment; every check says why it matters in plain English; glossary of pool terms | **New · Unit and browser tested** | every checklist item has an explanation |
| AR6 | App release | **Built · not yet released** | — |

---

## My to-dos upgraded · v1.141.0 · branch `todos-upgrade`

Owner asked (7 Dec 2026) for "the My to-dos to be upgraded and colour code it". Front end only: no database change. To-dos stay in each person's own hub record; every existing to-do carries on as it was.

| # | Change | Status | Evidence |
|---|---|---|---|
| TO1 | Colour labels: Urgent (red), Follow up (amber), Customer (green), Office (blue), Personal (purple), shown as a bar down the left of each to-do and a named dot. Each person can rename their colours ("Colours"), or reset them | **New · Unit tested** | `test-todos-v1141`; unknown colours never reach the page; names escaped |
| TO2 | High priority flag; high ones go first within each group | **New · Unit tested** | — |
| TO3 | Due dates coloured by urgency (overdue red, today amber, next 7 days blue, later grey, done green) and grouped Overdue / Today / Next 7 days / Later / No date. Quick dates: Today, Tomorrow, Next week | **New · Unit tested** | — |
| TO4 | Filters by when and by colour; click a to-do to edit its text, date, colour and priority; done to-dos folded under "Show done"; header counts overdue and due today | **New · Unit tested** | — |
| TO5 | Overdue to-dos appear in "Needs your attention" with Show, which jumps to the list filtered to overdue | **New · Unit tested** | role preview never shows your own list |
| TO6 | Looks: checked in a browser at 1440 and 390 wide, light and dark, with sample data only | **Checked** | no errors, nothing off the side |
| TO7 | App release | **Built · not yet released** | — |

---

## Tender prices and success rate · v1.140.0 · database `044` · branch `tender-prices`

Owner asked (7 Dec 2026) for "the price of the tender or estimate amount and the success rate for Pool Bros".

| # | Change | Status | Evidence |
|---|---|---|---|
| TP1 | Database 044 (additive: three new, empty columns on `ps_tenders`: estimated value, our price, date decided; the tender list, update and add functions replaced with versions that also read and write them; one internal amount check). Tenders already Won or Lost take their last-changed date as the decided date. Same people can change tenders as before; the tables stay closed | **New · Proven on staging** | `scripts/ops/test-044-tender-prices-staging.sql` on staging, rolled back: estimate and price saved, published value untouched; the won date is kept when notes are saved later, cleared when reopened, set again when lost; amounts cleared; negative amounts and words refused; hand-added jobs keep value and price; the list returns them; the helper is server-only. Rollback tested on staging (columns gone, 043 tests pass) and 044 re-applied (043 and 044 tests pass) |
| TP2 | Every tender shows its value: the published value, or "Estimated" from our own estimate, or "Value not published"; and "Our price" (flagged "not entered" once bidding) | **New · Unit tested** | `test-tender-prices-v1140` |
| TP3 | Open tender: "Estimated value" (or "Our estimate" when a value is published) and "Our price". If "Quote or project" names a quote or sales order, its total ex VAT is offered with "Use as our price". The add form asks for "Value or estimate" and "Our price". £ signs and commas are taken out | **New · Unit tested** | — |
| TP4 | "Pool Bros success rate" panel, last 12 months: win rate (won of decided), win rate by value (our price won of our price bid), work won, average bid (and how many decided bids have no price), in play; public tenders against Constructionline and other. The "Success rate" key figure and the hub card use the same 12 months | **New · Unit tested** | — |
| TP5 | Looks: checked in a browser at 1440 and 390 wide, light and dark, with sample data only | **Checked** | no errors, nothing off the side |
| TP6 | Live database update 044 | **Applied to live · verified** 7 Dec 2026 (owner approved; schema backup taken first) | Three empty columns added to tenders; every record, workspace snapshot, user, table, other column, other function, tender and accreditation identical before and after (fingerprints compared); the list, update and add functions still for signed-in staff only; the amount helper granted to nobody; the public app key gets "permission denied". Rollback: `database/044-rollback.sql` |
| TP7 | App release | **Built · not yet released** | — |

---

## Tenders · v1.139.0 · database `043` · branch `tenders`

Third of the three steps the owner agreed on 7 Dec 2026 (My Hub, news, tenders), with the Constructionline additions the owner approved the same day. Constructionline has no public API, so nothing is read from it automatically and the owner's login is never used: jobs found there are added by hand.

| # | Change | Status | Evidence |
|---|---|---|---|
| TD1 | Database 043 (additive: three new tables, nine new functions; nothing existing changed). Tenders (public notices and jobs added by hand), the check log, and accreditations. A public notice is stored once; reading it again updates the title, dates and value but never the status, owner or notes. Public notices nobody is working on are removed 14 days after they close. Staff read the list; Admin, Management, Sales and Office work tenders; Admin, Management and Office edit accreditations; only the server stores notices; the tables cannot be read directly | **New · Proven on staging** | `scripts/ops/test-043-tenders-staging.sql` on staging, rolled back: stored once; status kept when re-read; unknown status refused; Constructionline job added and the same job refused as a duplicate; public notices cannot be typed in or removed; accreditation saved and updated; Sales cannot edit accreditations; Warehouse read-only; staff refused the server-only functions and the tables; the public app key refused |
| TD2 | Server reader (`server/tenders.js`, routed through the existing `workspace-health` function, so no new server function): Contracts Finder and Find a Tender (official, free, no key), open tenders and early "work coming up" notices. Keeps pool, spa, hydrotherapy, pool plant, lido, sauna, hot tub, water treatment and water hygiene work, or the swimming-pool and water-treatment CPV codes; car pools, talent pools and supplier pools are taken out. Closed and cancelled notices skipped. One failing service never stops the other | **New · Unit tested** | `test-tenders-v1139` |
| TD3 | When it runs: with the existing 7am daily job, alongside the news (a failure never stops the van reminders or the news), and when someone presses "Check for new tenders" or opens the page and the last check is over 12 hours old. At most once every 30 minutes, signed-in staff only | **New · Unit tested** | — |
| TD4 | Sales › Tenders page: figures (new, bidding, closing soon, won and win rate), filters by status, search, closing date with days left, value, status and owner on each row, notes and the quote or project it became, "Start a quote" / "Start a project". Notices open on the official site in a new tab | **New · Unit tested** | titles escaped; only web links clickable; only real logins can own a tender; Warehouse sees but cannot change |
| TD5 | Constructionline: "Add from Constructionline" (title, buyer, link, reference, value, closing date, region, notes); the same job is never added twice (same link, or same title and buyer). "Open Constructionline" opens their site in a new tab | **New · Unit tested** | duplicate explained and opened |
| TD6 | Accreditations: Constructionline, CHAS, SafeContractor, insurance and so on, with level, reference and renewal date; amber within 60 days, red once expired | **New · Unit tested** | — |
| TD7 | Reminders in My work: Watching and Bidding tenders closing within 7 days (urgent within 2), and accreditations due within 30 days or expired. Hub card "Tenders" on the Admin, Management, Sales and Office hubs (anyone can add or remove it with Customise) | **New · Unit tested** | — |
| TD8 | Looks: checked in a browser at 1440 and 390 wide, light and dark (page, open tender, add form, hub card), with sample data only | **Checked** | no errors, nothing off the side |
| TD9 | Live database update 043 | **Applied to live · verified** 7 Dec 2026 (owner approved; schema backup taken first) | Three tables and nine functions added; every record, workspace snapshot, user, existing table and existing function identical before and after (fingerprints compared); row security on all three tables; staff can call only the list and the working functions; the server-only functions are granted to nobody; the public app key gets "permission denied" on every function and the table. Rollback: `database/043-rollback.sql` |
| TD10 | App release | **Built · not yet released** | — |

---

## UK pool industry news · v1.138.0 · database `042` · branch `industry-news`

Second of the three steps the owner agreed on 7 Dec 2026 (My Hub, news, tenders). A daily read of free public feeds; headlines and links only.

| # | Change | Status | Evidence |
|---|---|---|---|
| IN1 | Database 042 (additive: two new tables, three new functions; nothing existing changed). Stores headline, source, date, topic and link once per story; removes stories older than 60 days. Staff can only read the list; only the server can add stories; the tables cannot be read directly | **New · Proven on staging** | `scripts/ops/test-042-industry-news-staging.sql` on staging, rolled back: a story stored once; bad links, blank titles and old stories skipped; staff list works; staff refused the server-only functions and the tables; the public app key refused. Staging has 042 and no stories |
| IN2 | Server reader (`server/industry-news.js`, routed through the existing `workspace-health` function, so no new server function): Pool & Spa Scene, Leisure Opportunities, GOV.UK news (swimming pools, legionella) and three news searches. Keeps pool, spa and leisure-water stories only; drops job adverts; tidies all-capitals headlines; news-search links go straight to the story; the same story from two places kept once; sorted into Commercial, Residential & hot tubs, Products & water care, Regulation, Events & trade, Business. One failing feed never stops the others. No keys, no accounts, nothing paid | **New · Unit tested** | `test-industry-news-v1138` |
| IN3 | When it runs: with the existing 7am daily job (a news failure never stops the van reminders), and when someone presses Refresh or opens their hub and the news is over 12 hours old. The server reads the feeds at most once every 30 minutes, for signed-in staff only | **New · Unit tested** | — |
| IN4 | Hub card "UK pool industry news": topic chips, six headlines then "Show more" (up to 20), source and age; headlines open the original story in a new tab. Starts on the Admin, Management, Sales, Purchasing and Office hubs; anyone can add or remove it with Customise. Before 042 is on live the card says the news starts once the database update is in place | **New · Unit tested** | headlines escaped; only web links are clickable |
| IN5 | Live database update 042 | **Applied to live · verified** 7 Dec 2026 (owner approved; schema backup taken first) | Two tables and three functions added; every record, workspace snapshot, user, existing table and existing function identical before and after (fingerprints compared); row security on both tables; staff can only call the list; the public app key gets "permission denied" on all three functions and the table. Rollback: `database/042-rollback.sql` |
| IN6 | App release | **Built · not yet released** | — |

---

## My Hub · v1.137.0 · branch `my-hub`

Owner asked for a hub "unique to that person and their role" (7 Dec 2026). First of three steps agreed that day: My Hub, then UK pool industry news, then tenders (with Constructionline entries and accreditations). Front end only: no database change; existing records untouched.

| # | Change | Status | Evidence |
|---|---|---|---|
| MH1 | Home › Today starts from the person's role: Sales gets open quotes and its own figures; Warehouse gets picks, goods in and pick/ship figures; Purchasing gets PO figures and goods in; Accounts gets the money figures; Admin and Management also get "Team today". Quick actions follow the role too | **New · Unit tested** | `test-my-hub-v1137` |
| MH2 | Customise: tick or untick cards and move them up or down; "Reset to the role layout". Saved as one record per person (`hubLayouts`, synced like every other record), so it follows them to any device | **New · Unit tested** | one record per person; Admin-only card never offered to others |
| MH3 | My to-dos (with due dates, shown late when past), Pinned records (pin button on Recent) | **New · Unit tested** | text escaped; blank to-dos ignored |
| MH4 | New cards: Open quotes, To pick and ship, Goods in, Team today; each row opens its order | **New · Unit tested** | — |
| MH5 | Admins can choose "Hub for" another role to see the hub that role starts with; the preview changes and saves nothing | **New · Unit tested** | figures and to-do list read as the previewed role; no save |
| MH6 | Looks: checked in a browser at 1440 and 390 wide, light and dark, Admin / Sales / Warehouse, with sample data only | **Checked** | no errors, nothing off the side |
| MH7 | App release | **Built · not yet released** | — |

---

## Home › Today redone · v1.136.0 · branch `home-today`

Owner asked for the Today page "redone on professional level" (7 Dec 2026). Front end only: no database change, nothing saved differently, every figure comes from the same records and checks as before.

| # | Change | Status | Evidence |
|---|---|---|---|
| HT1 | One header (greeting, date, "N things need you", Jump to / Refresh / New) and four key figures: orders taken this month (with a six-month trend line), open orders, margin this month, orders to ship | **New · Unit tested** | `test-home-today-v1136` |
| HT2 | "Needs your attention" as one list with a button per item (from the same to-do tiles, daily checks and van/store stock alerts); the daily checks group per record and expand; the all-clear items listed underneath | **New · Unit tested** | — |
| HT3 | "Orders taken · last 6 months": bar chart with margin per month (cancelled orders and quotes left out; margin only on lines with a cost). The previous detailed analysis (invoiced sales, cost, profit, filters) is kept under "Detailed analysis", remembered open or closed | **New · Unit tested** | — |
| HT4 | Order pipeline: a stacked bar and every open status, each opening Sales Orders filtered to that status | **New · Unit tested** | — |
| HT5 | Side column: quick actions, recent records (from Jump to), biggest open projects by value, Daily briefing (Admins only, as before) | **New · Unit tested** | — |
| HT6 | Layout follows the space it has (two columns on desktop, one on tablet and phone); light and dark; no text under 12px. The restock report screen is unchanged | **Checked in a browser** at 1440, 1280 and 390 wide, light and dark, with sample data only | — |
| HT7 | App release | **Built · not yet released** | — |

---

## Invoice what has shipped · v1.135.0 · database `041` · branch `shipment-invoicing`

Owner approved the plan (7 Dec 2026). Until now an order could only be invoiced once it had shipped in full (deposits and project stages apart). Now each goods-out note can be invoiced as it ships; the final invoice charges whatever is left.

| # | Change | Status | Evidence |
|---|---|---|---|
| SI1 | Database 041 (additive: six new functions; nothing existing changed). A shipment invoice charges exactly the units on one shipped goods-out note at the order's own prices, discounts and VAT (`ps_sales_order_pricing`, as the full-order invoice). Delivery and other non-stock lines go on the first shipment invoice. Each note is invoiced once (unless credited in full); not before it ships; never past the order total; not once the order has shipped in full (the final invoice then takes off everything already invoiced, deposits included) | **New · Proven on staging** | `scripts/ops/test-041-shipment-invoicing-staging.sql` on staging, sample records, rolled back: first shipment 315 net + VAT incl. delivery; second 100 net; a changed total, a second invoice for the same note and an unshipped note refused; credited in full, the note can be invoiced again; after full shipment, shipment invoices refused and the final invoice charged the remaining 200 net; order then "invoiced"; ledger balanced; Sales role refused. Staging left with no test records |
| SI2 | Accounts › Invoice Ready: "Shipped, ready to invoice" lists shipped notes on part-shipped orders, with Review & invoice (lines, VAT, total, date, customer PO, "I have checked") | **New · Unit tested** | `test-shipment-invoicing-v1135` (also: text escaped; the order is not marked Invoiced; hidden if the database has no 041) |
| SI3 | A shipped goods-out note on a part-shipped order shows "Invoice this shipment"; once invoiced it shows its invoice number | **New · Unit tested** | — |
| SI4 | Live database update 041 | **Applied to live · verified** 7 Dec 2026 (owner approved; schema backup taken first) | Six functions added; the three for staff need a finance role and the public app key gets "permission denied" on all of them; ledger documents, invoice numbering, every record and the existing invoicing functions identical before and after (fingerprints compared). Rollback: `database/041-rollback.sql` (removes the functions; posted invoices stay) |
| SI5 | App release | **Built · not yet released** | — |

---

## Order lines fit on GitHub's walk · v1.134.0 · branch `order-lines-padding`

v1.133 is live and matches its build, but GitHub's walk still found the order-line table 8 px wider than its card at 1280 px (now readable from the check's annotation). Measuring each column showed the cells' padding (12 px a side, ten columns) left too little room, and the item name in the Variant column, meant to end in "…", never shortened.

| # | Change | Status | Evidence |
|---|---|---|---|
| LP1 | At laptop widths the order-line cells have 8 px padding a side (was 12), about 80 px more room across the row | **Fixed · Run in Chrome** | At 1280 px the table fits with the Mac's fonts, with Verdana, and with Verdana plus extra letter spacing (wider than Linux fonts) |
| LP2 | The item name in the Variant column ends in "…" past 120 px, as it was meant to, so a long name cannot widen the table | **Fixed** | — |
| LP3 | App release | **Built · not yet released** | — |

---

## Order page fits with wider fonts · v1.133.0 · branch `order-fit-fonts`

v1.132 is live and matches its build, but GitHub's real-browser walk failed on it (the pull request and the merge). GitHub's Linux machines show text in a much wider font than a Mac; reproduced on the Mac by forcing Verdana (same proportions): the order-line table was 42 px wider than its card at 1280 px, so the Actions column was partly hidden. Windows fonts are wider than the Mac's too, so this affected real screens.

| # | Change | Status | Evidence |
|---|---|---|---|
| FF1 | At laptop widths the Product and Variant columns of the order lines may narrow further (170 and 104 px at least), so the table fits the card with wide fonts as well | **Partly fixed: see v1.134** | Walk passed with the Mac's fonts and with Verdana; on GitHub the table was still 8 px over (down from 42) |
| FF2 | On GitHub, each walk problem is also posted as an annotation, which anyone can read without signing in (the log needs a sign-in, which is why the v1.132 failure could not be read directly) | **New · Working** | The v1.133 failure was read from the annotation: "Sales order at 1280 px: order lines 8 px wider than the card" |
| FF3 | App release | **Deployed · verified on live (GitHub walk failed: 8 px, see v1.134)** | Live matches the build (231 files), signed-out request refused, no error reports |

---

## Sales order page fits laptop screens · v1.132.0 · branch `order-fields`

Noted during v1.130: at 1280 px the order page was cramped. The older layout rules switch by window width, but the sidebar takes 232 px, so the order page had far less room than they assumed.

| # | Change | Status | Evidence |
|---|---|---|---|
| OF1 | New `98-order-fit.css`: the order page's parts now lay out by the room they really have (container queries), so they also hold with the sidebar hidden. At 1280 px: the product search went from 101 px (with "Clear" over the text and its label on five lines) to the full card width, with quantity and the add buttons below; "Change customer" went from 104 px ("Change cu") to the card width with "+ New customer" under it; the due date and channel are no longer clipped; the stock counters go two by two instead of cutting "Allocated"; the order-line buttons stay on one row; the order-line table fits the card instead of hiding the Actions column | **Fixed · Run in Chrome** | Pictures at 1024, 1280, 1366, 1440, 1600, 1920 and 760 px; nothing changes at 1680 px and wider or on phones |
| OF2 | Product search: the text starts after the small marker on its left (it overlapped the first letter at every width) and stops before the Clear button | **Fixed · Run in Chrome** | Picture |
| OF3 | Top bar at 1280 px with a long save message: "Comfortable view" and the account name no longer wrap onto two lines; the save message is shortened with "…" first | **Fixed · Run in Chrome** | Every top-bar button measured: nothing spills over |
| OF4 | The real-browser walk now opens a sales order at 1280 and 1366 px and fails if "Change customer" is under 160 px, the product search under 300 px, a date or channel field under 135 px, the order lines wider than their card, the order-line buttons on two rows, or a stock counter cut off | **New · Run in Chrome** | With the fix removed it reports all eight problems at 1280 px and three at 1366 px; with the fix, 145 pages and records pass |
| OF5 | App release | **Deployed · verified on live** (GitHub walk failed: see v1.133) | Merged (PR 136); live cache `pool-shed-v1.132.0-orderfit-r1-<fingerprint>`; `check-live.mjs`: all 231 served files match the build, signed-out statement PDF 401; GitHub "Live check" passed; "Build Audit" builds and gates passed but the real-browser walk failed on GitHub's Linux fonts (fixed in v1.133); no error reports on live (read-only check) |

---

## Old code tidy · v1.131.0 · branch `tidy-legacy`

From the v1.126 audit, finding 10. Item 3 (load rarer areas only when opened) was measured and skipped: about 0.2 s saved, only on the first open after a release; normal opens already take about 0.15 s.

| # | Change | Status | Evidence |
|---|---|---|---|
| OT1 | 61 functions that nothing in the app called were removed: 37 from the old core file `01-legacy-01.js` (old Sales, Payments, Customer profile, pick-sheet, user-switch and dashboard pieces replaced long ago) and 24 across 15 area files. About 54 KB less script to download. Each one in the core file was cut using Chrome's own copy of its text; each one elsewhere was cut only if the cut piece was exactly one whole function, and every file still had to parse | **Removed · Run in Chrome** | Real-browser walk passes on every page; all build gates pass |
| OT2 | Two lines worked out totals and threw them away: the Customers page added up every customer's orders on every redraw, and the Projects page counted projects without a bin. Both removed; nothing on screen changes | **Faster · Run in Chrome** | Walk passes |
| OT3 | `test-no-unused-legacy-v1131` (in the build): fails if any function in the app is never called, or one is declared twice. Proven by adding an unused function: the test fails and names it | **New · Unit tested** | — |
| OT4 | 73 style rules that only the removed code used were removed too, and a few shared ones shortened (found by the existing style check): about 9 KB less style sheet | **Removed** | `test-css-hygiene-v177` passes |
| OT5 | Four checks only passed because the unused code still contained the words they looked for. Each now checks what the app really does: `validate-runtime` (shipping releases the order line's allocation: the real line in `shipGoodsNote`, not an unused helper; and an unused dashboard function), `test-purchase-order-filters-v152` (the search, the four filter chips and their options v1.94 put on the purchase-order list), `test-project-extra-quotes-v146` and `test-project-360-workspace-v110` (the project money figures the page shows; four labels were only in a summary bar nothing drew, and profit is shown as "Forecast profit") | **Fixed** | All pass; behaviour unchanged |
| OT6 | App release | **Built · not yet released** | — |

---

## Real-browser walk of every page · v1.130.0 · branch `real-browser`

From the v1.126 audit, finding 9. Before, the only browser checks were old scripts that nothing ran; one hung (it tried thousands of combinations against a hand-written page list from v1.28).

| # | Change | Status | Evidence |
|---|---|---|---|
| RB1 | `scripts/test-real-browser-v1130.cjs` (`npm run test:real-browser`): opens the built app in real Chrome with sample data (no server; every outside address blocked) and opens every area and every page in it (from the app's own menu), four records through the record links, every area in dark mode and on a phone, and the top bar at 1280 and 1366 px with the longest save message. Fails on a crash, a logged error, an error report, a page that shows nothing, "undefined"/"NaN"/"[object Object]", a phone page wider than the screen, or a top bar off the screen. Saves a picture of each page. About 45 seconds | **New · Run in Chrome** | 143 pages and records pass. With the top bar fix removed, 120 fail ("top bar runs off the screen") |
| RB2 | GitHub "Build Audit" runs the walk after the build on every pull request and merge, and keeps the pictures for 14 days | **New · Unit tested** | `test-real-browser-wiring-v1130` |
| RB3 | **Found by the walk:** on every laptop and desktop width (1280 to 1920 px) the top bar's search box, buttons and account menu ran about 45 px off the right edge (the account menu was hidden), and long save messages spilled into the bell button. The actions area now takes the width its buttons need (the page title gives way) and long save messages end in "…" (the full message is on hover) | **Fixed · Run in Chrome** | Pictures at 1280 px before and after; the walk checks it on every page |
| RB4 | App release | **Built · not yet released** | — |

---

## Smaller style sheet · v1.129.0 · branch `tidy-css`

From the v1.126 audit, finding 5. Measured first: the style sheet (9,402 rules, 72 source files) has almost no waste in its rules (2 duplicate rules and about 20 declarations repeated by the same selector, about 600 bytes), so merging rules would save little and could change how pages look. The waste was comments and spacing.

| # | Change | Status | Evidence |
|---|---|---|---|
| TC1 | `scripts/minify-css.mjs`: the build ships the style sheet without comments and extra spacing: 1,199,972 → 1,097,317 bytes (−103 KB), 171 KB → 144 KB compressed (−16%). Text inside quotes and escaped characters are kept exactly. The readable copy in `public/` is unchanged | **New · Unit tested · Browser checked** | `test-css-shrink-v1129`: tricky cases, and the whole sheet is identical once comments and spacing are set aside; breaking word spacing or quoted text fails the test. In the browser, both versions were read into the browser's own style rules: all 9,402 rules the same (3 differ only by a line break versus a space inside a shadow value; the browser works out the same shadow) |
| TC2 | Style budget measured as shipped (1.2 MB), so notes in the source cost nothing: about 100 KB of room again (it was 28 bytes) | **Changed · Unit tested** | `test-css-hygiene-v177` |
| TC3 | App release | **Deployed · verified on live** | Merged (PR 133); live cache `pool-shed-v1.129.0-tidycss-r1-<fingerprint>`; live serves the shrunk style sheet (1,097,317 bytes); `check-live.mjs`: all 230 served files match the build, signed-out statement PDF 401; GitHub "Live check" passed; no records changed by the release (read-only check) |
| TC3 | Five raw colours (supplier banner, phone menu backdrop) now use palette tokens; same look | **Fixed** | `test-visual-system-v124` passes |

---

## Errors from people's screens · v1.128.0 · branch `error-reports`

From the v1.126 audit, finding 8. Before, an error on a staff member's screen was only found if they mentioned it.

| # | Change | Status | Evidence |
|---|---|---|---|
| ER1 | `error-reports.js`, loaded first: catches crashes, failed steps and errors the app logs; blanks email addresses and sign-in tokens; ignores noise (browser extensions, weak signal, offline, failed pictures); sends each error once per page load; reports made before sign-in or offline wait on the device (up to 20) | **New · Unit tested** | `test-error-reports-v1128` runs it in a sandbox: cleaning, deduplication, noise, kept until sign-in then sent, at most 20 waiting, never breaks the app. Removing the email blanking or the deduplication fails the test |
| ER2 | Database 040: `ps_error_reports` (no direct access) with `ps_error_report` (active staff send; the same error is counted, not stored again; text cut short; 30 new per person per hour; 90 days kept), `ps_error_reports_list` and `ps_error_reports_clear` (Admins only) | **New · Tested on a fresh database** | `test-all-migrations-database-v1117`: staff send, repeats counted, staff cannot read or clear, table shut, flood capped at 30, long text cut to 500, Admin clears one and all, anonymous refused. Rollback: `040-rollback.sql`. **Applied to live** 3 Dec 2026 with owner approval: table has row security on and no direct access (anon and staff: no read); all three functions refused to anonymous callers through the API (401) and available to signed-in staff; no records changed |
| ER3 | Settings › Errors (Admins): last seen, what went wrong (with file, page and details), version, times, who; Clear and Clear all (asks first). In the Settings list; the top menu keeps its 7 Settings items | **New · Unit tested** | Same test: rows shown, text escaped |
| ER4 | App release | **Deployed · verified on live** | Merged 3 Dec 2026 (PR 132); live cache `pool-shed-v1.128.0-errors-r1-<fingerprint>`; `check-live.mjs`: all 230 served files match the build, signed-out statement PDF 401; GitHub "Live check" passed; no records changed by the release (read-only check); error reports start once people reload into v1.128 |

---

## Live check after every release · v1.127.0 · branch `live-check`

From the v1.126 audit, finding 7. Before, the check that live was really running a release was done by hand after each merge, and Vercel has missed a merge deploy more than once.

| # | Change | Status | Evidence |
|---|---|---|---|
| LC1 | `scripts/check-live.mjs` (`npm run check:live`): waits for live's offline worker to carry this release's cache name, compares every built file with the live copy byte for byte (config.js skipped; the worker compared with its fingerprinted cache name set aside), and checks a signed-out private API request is still refused (401). Reads public pages only | **New · Unit tested** | `test-live-check-v1127` runs it against a local stand-in for live: a missed deploy, a changed file, a changed worker, a missing file and an open API each fail it; a matching site passes. Making it ignore file differences, or skip the release check, fails the test. Run against live on v1.126: all 228 served files matched |
| LC2 | GitHub check "Live check" on every merge to main: builds the merged commit, waits up to 15 minutes for Vercel, then runs the live check. If it fails, GitHub emails the owner, so a missed deploy is caught the same day. Needs no secrets | **New · Unit tested** | Same test checks the workflow runs the build and the check and uses no secrets |
| LC3 | App release | **Deployed · verified on live** | Merged 3 Dec 2026 (PR 131); live cache `pool-shed-v1.127.0-livecheck-r1-<fingerprint>`; `check-live.mjs` from the release Mac: all 228 served files match the build, signed-out statement PDF 401; GitHub "Live check" passed on its first run against the merge; no records changed by the release (read-only check) |

---

## Opens faster; two database functions locked · v1.126.0 · branch `fast-start`

From the v1.126 audit. Owner approved findings 1, 2 and 6.

| # | Change | Status | Evidence |
|---|---|---|---|
| FS1 | Offline worker: versioned code (every script and the style sheet, each tagged with the release) comes from this release's cache first, then the network. Before, every app open downloaded all 114 files (about 1 MB compressed) again | **Changed · Unit tested** | `test-fast-start-v1126` runs the worker: the second open makes no download; a new release does; making it download every time fails the test |
| FS2 | Build stamps the cache name with a fingerprint of every served file, config included, so a change without a version bump still reaches devices | **New · Unit tested** | Same test; `scripts/stamp-cache.mjs` |
| FS3 | Shrinking the code in the build (finding 2) | **Dropped after measuring** | esbuild on all 114 files: 5.34 MB → 4.70 MB raw, but 1.05 MB → 0.97 MB compressed (8%). Not worth changing the Vercel install step or making live errors harder to read |
| FS4 | Database 039: `next_document_number` (unused leftover) and `ps_engineer_job_ids` no longer callable without signing in; staff and the role rules unaffected | **New · Tested on a fresh database** | `test-all-migrations-database-v1117` proves anonymous is refused and staff are not; fails without 039. Rollback: `039-rollback.sql`. **Applied to live** 3 Dec 2026 with owner approval: anon execute false for both, staff true; anonymous calls through the API now refused (401) |
| FS5 | App release | **Deployed · verified on live** | Merged 3 Dec 2026 (PR 130); Vercel success; live cache `pool-shed-v1.126.0-faststart-r1-<fingerprint>`; all 22 changed public files byte-identical to the build (service worker identical apart from its fingerprinted cache name); unsigned statement PDF still 401; no records changed by the release (read-only check) |

---

## Take the CRM discount off a line · v1.125.0 · branch `line-discount`

Owner: on orders for customers with a CRM discount, be able to take the discount off one item from the line's ••• menu (for example labour on a product order) without changing the whole order.

| # | Change | Status | Evidence |
|---|---|---|---|
| LD1 | Line ••• menu, under "Remove line": "Remove CRM discount" / "Add N% CRM discount back"; only when the customer has a discount; never on delivery; greyed out once invoiced | **New · Unit tested** | `test-line-discount-v1125` |
| LD3 | Uses the existing line flag `customerDiscountExempt`, which the app price, the ledger invoice (029 `ps_sales_order_pricing`), the finance screens and order copies already honour; no database change | **Tested** | Test checks each; breaking "put back" makes the test fail |
| LD4 | Price note "net each · no CRM discount"; timeline note with who and which lines | **New · Unit tested** | Test |
| LD5 | App release | **Built · not yet released** | — |

---

## Admins can set an order status by hand · v1.124.0 · branch `status-override`

Owner wanted to set an order to Invoice Ready directly (v1.122 had locked the statuses that actions set). Agreed: an Admin-only override with a reason, shown on the order as set by hand.

| # | Change | Status | Evidence |
|---|---|---|---|
| SO1 | Sales order status menu and status picker: action statuses open to Admins, labelled "(Admin: set by hand)"; still locked "(set by actions)" for everyone else, who are told an Admin can set it | **Changed · Unit tested** | `test-status-override-v1124`; making everyone allowed makes the test fail |
| SO2 | Reason box before the change (Cancel sets nothing; a reason is required; < and > dropped); the order keeps who, when, from, to and why; timeline note "Status set by hand" | **New · Unit tested** | Test drives the box |
| SO3 | Order header: Shipping or Invoice box says "Set by hand by <name>: <reason>" while that status stands | **New · Unit tested** | Test; an old reason is not shown after the status changes again |
| SO4 | Bulk status changes still refuse action statuses | **Unchanged · Tested** | Test |
| SO5 | App release | **Deployed · verified on live** 3 Dec 2026 (PR #127; Vercel missed the merge, the release-notes PR #128 triggered the production deploy; live cache `pool-shed-v1.124.0-override-r1`) | All 25 changed public files identical to the tested build; live still refuses unsigned requests (401); no records changed by the release |

---

## To order is easy to read · v1.123.0 · branch `to-order-tidy`

Owner: "To order needs looking at as it's really bad and can't read it". Cause: nearly every line was a typed-in custom line on an open order (work and services, no supplier, no cost), each shown as a purchase at £0 with its own supplier menu, which squeezed item names into a narrow column.

| # | Change | Status | Evidence |
|---|---|---|---|
| TO1 | To buy: only what is really bought, one table with a header row per supplier (contact, lead time, total, Create PO); reason and due date under the item name; "No cost yet" instead of £0.00 | **Changed · Unit tested** | `test-to-order-v1123` |
| TO2 | Custom items to check: custom lines with no supplier, grouped by order with the customer and due date; "Buy from…" keeps the supplier on the order line and moves it to To buy; "Not bought in" per line or "None of these are bought in" per order | **New · Unit tested** | Test checks the order line is updated and nothing else on it changes; breaking the split makes the test fail |
| TO3 | Tiles that filter: waiting customer orders, below reorder point, custom items to check | **New · Unit tested** | Test |
| TO4 | Phone layout: each line stacks; group headers no longer stick over rows | **Checked** | Mock page with made-up data at desktop and phone width |
| TO5 | App release | **Deployed · verified on live** 2 Dec 2026 (PR #125 merged; production deploy green; live cache `pool-shed-v1.123.0-toorder-r1`) | All 25 changed public files identical to the tested build; live still refuses unsigned requests (401); no records changed since before the merge |

---

## Orders move by actions, like Brightpearl · v1.122.0 · branch `action-tracker`

Owner asked for the order's progress to come from what was done (print, pick, pack, ship, then invoice) rather than from a status picked in a menu.

| # | Change | Status | Evidence |
|---|---|---|---|
| AT1 | Order header: four indicators (Stock, Shipping, Invoice, Payment) worked out only from allocations, goods-out notes, invoices and payments; the old single line of stages is gone | **New · Unit tested** | `test-action-tracker-v1122`: setting the status alone does not move shipping |
| AT2 | Goods-out notes on the order: Printed, Picked, Packed, Shipped, each with when and who (who printed is now kept); the main button runs the real next action (Mark picked, Mark packed, Ship…) | **New · Unit tested** | Same test; Fulfilment tab cards show the same stamps |
| AT3 | Statuses set by actions (Part Stock to Completed) are shown but greyed out "(set by actions)" in the order menu, bulk status and the shared status picker; a choice is refused with a message | **Changed · Unit tested** | Test checks each place; the ledger's ready-to-invoice rule still sees these statuses, now set only by actions |
| AT4 | Orders marked by hand before v1.122 keep their place and show "marked by hand"; orders invoiced with goods still to go show Not shipped with Ship as the next step | **New · Unit tested** | No records changed |
| AT5 | Service or custom-only orders: "Nothing to ship" and one action, "Work done: ready to invoice", which records itself | **New · Unit tested** | Test |
| AT6 | Orders list: Fulfilment column uses the same rules; new Progress filter (not shipped, packed not shipped, shipped not invoiced, invoiced not paid), kept by saved views | **New · Unit tested** | Test |
| AT7 | Layout checked on a mock page built from the real order-header code with made-up orders, desktop and phone width (staging not used: it holds real customers) | **Checked** | Phone steps wrapped 2×2 after the check |
| AT8 | App release | **Deployed · verified on live** 2 Dec 2026 (PR #123 merged; production deploy green; live cache `pool-shed-v1.122.0-actions-r1`) | All 28 changed public files identical to the tested build; live still refuses unsigned requests (401); no order or goods-out note changed since before the merge |

---

## Outsiders' text can never run on staff screens · v1.121.0 · branch `safe-names`

Second code audit (ponytail method). Must-fix before proposals or the web shop go live: customer and product names were pasted into staff screens as raw HTML, and a proposal signer's typed name (or a web-shop buyer's) becomes a customer name. Not exploitable on live yet (0 proposal links, web shop not set up).

| # | Change | Status | Evidence |
|---|---|---|---|
| SN1 | Outsider text stored as plain text on arrival (`server/plain-text.js`: "<" ">" become "‹" "›"): proposal signer, contact and address, questions, decline reasons; every web-shop text field (Shopify, WooCommerce, other sites); supplier link notes | **Changed · Unit tested** | `scripts/test-safe-names-v1121.mjs`: an `<img onerror>` name from each web-shop platform comes out with no < or > |
| SN2 | Staff screens: 163 raw insertions of customer, product, supplier, location and address fields in the main screen script now go through `escapeHtml` | **Changed · Unit tested · Checked on staging** | Test fails if any such field is pasted in unescaped (checked by adding one) |
| SN3 | Project Labour module: release version tag (was stuck on 1.45.1) and in the offline copy | **Fixed** | Test |
| SN4 | Unused 80 KB `public/quote-studio.css` (copy of module 59) removed from the app and the offline copy; four Quote Studio tests now read the real module | **Removed** | Tests pass |
| SN5 | App release | **Deployed · verified on live** 1 Dec 2026 (PR merged; production deploy green; live cache `pool-shed-v1.121.0-safenames-r1`) | All 22 changed public files identical to the tested build; the removed quote-studio.css is gone from live (404); live still refuses unsigned requests; data unchanged |

---

## Tidy-up: every test runs, old notes archived · v1.120.0 · branch `tidy-up`

Audit findings 5 and 6, the last of the v1.115 code audit.

| # | Change | Status | Evidence |
|---|---|---|---|
| TU1 | The build's new "all other tests" stage runs every `scripts/test-*.mjs` the earlier stages did not: 143 tests that were never run on a release now run every time, and new tests are picked up automatically. Database tests are still skipped on Vercel (no dev tools); the 5 browser tests (.cjs) still need `npm run test:browser` | **Changed · Passing** | Normal build, and a Vercel-style production build without dev tools: both run the 143 and pass |
| TU2 | 12 old notes (Azzy audits and hotfixes, CSS cascade clean-up, focused completion pass, sales order safety hotfix, start-here verification, the v1.45.1 workspace audit, two old release manifests) moved to `docs/archive/notes/`; README links updated. Setup guides, Xero and accounting notes stay in the top folder | **Moved** | Nothing in the app or tests pointed at them |
| TU3 | App release | **Deployed · verified on live** 1 Dec 2026 (PR merged; production deploy green; live cache `pool-shed-v1.120.0-tidy-r1`) | All 21 changed public files identical to the tested build; live still refuses unsigned requests; data unchanged |

---

## One sign-in check on the server · v1.119.0 · branch `one-sign-in-check`

Audit finding 4: twelve server files each had their own copy of the sign-in check, with role lists that had drifted apart.

| # | Change | Status | Evidence |
|---|---|---|---|
| SI1 | New `server/auth.js`: `signedInUser` (who is signed in), `activeAdmin` (signed in and an active Admin), `syncStaffMemberships` and the one `STAFF_ROLES` list (same as the database's `ps_workspace_can_read`) | **Added · Unit tested** | `scripts/test-one-sign-in-v1119.mjs`: no token, forged token, switched-off Admin, non-Admin, not set up, membership sync |
| SI2 | 11 functions switched over: finance, media, quotes, project email, project review, workspace access, health, integrity audit, order recovery, recovery publish, sales audit; plus the supplier portal / market prices staff check. Each keeps its own permission rule and messages | **Changed** | Only `server/auth.js` (and Azzy, which has its own key handling) still calls Supabase sign-in directly; test enforces it |
| SI3 | Three copies of the staff membership sync and three copies of the staff role list replaced by the shared ones | **Removed** | 12 files: about 100 lines fewer |
| SI3a | First production deploy failed (live stayed on v1.118, nothing affected): the new test removed one Supabase key name to check "not set up", but production also has the older key name. The test now clears every Supabase setting first; a build with production-style settings passes | **Fixed** | Branch `fix-sign-in-test` |
| SI4 | App release | **Deployed · verified on live** 1 Dec 2026 (second deploy, after the SI3a fix; Vercel check green; live cache `pool-shed-v1.119.0-signin-r1`) | All 21 changed public files identical to the tested build; live market prices, supplier portal and media refuse no token and a forged token with "Sign in first" (401); data unchanged. Signed-in use checked on staging, not on live |

---

## Every test passes · v1.118.0 · branch `test-cleanup`

Audit finding 3: 28 tests had been failing for months, so a real new break could hide among them. Each one was looked at: real problems fixed, out-of-date tests updated, tests of replaced screens retired.

| # | Change | Status | Evidence |
|---|---|---|---|
| TC1 | Projects work offline: `project-reporting.js` added to the offline copy; the three Projects files now carry the release version (they were stuck on 1.45.x) | **Fixed** | `test-sales-order-asset-freshness-v162` passes (every page file is in the offline copy) |
| TC2 | Contrast: user initials colour 4 and the hovered-star in the sales order product finder now meet 4.5:1 in light and dark | **Fixed** | `test-theme-semantic-contrast-v124` passes |
| TC3 | Five raw colours (supplier banner, phone menu backdrop) now use palette tokens; same look | **Fixed** | `test-visual-system-v124` passes |
| TC4 | 13 tests retired: snapshots of the old customer screen (4), the v1.63–1.75 sales order design (6), the v1.29 Quote Studio, and two older copies of the UI ownership test. Newer tests cover the current screens | **Removed** | Nothing in the build or other tests used them |
| TC5 | 13 tests updated to today's deliberate changes: supplier credit counts open orders incl. VAT (since 30 Sep 2026), renamed labels, settings moved to the project engine, the Commercial Audits stylesheet, approved gradients, the v1.68 speed cache, version tags that now follow each release | **Updated** | All pass |
| TC6 | Full test set: 0 failures (was 28) | **Passing** | 318 tests |
| TC7 | App release | **Deployed · verified on live** 1 Dec 2026 (PR merged; Vercel check green; live cache `pool-shed-v1.118.0-tests-r1`) | All 26 changed public files identical to the tested build; all Projects files on 1.118.0 and project-reporting in the live offline copy; data unchanged |

---

## Every database change is tested · v1.117.0 · branch `db-tests`

Audit finding 2: the database tests could not start (their dev tools were not installed) and only covered changes 001–011.

| # | Change | Status | Evidence |
|---|---|---|---|
| DT1 | New test: the full install and every database change, in order, load into a throwaway PostgreSQL; then new accounts start off, no self-activation or self-promotion (with live's older "update own profile" rule in place), and an Admin can switch accounts on | **Added · Passing** | `scripts/test-all-migrations-database-v1117.mjs` |
| DT2 | The three older database tests (workspace, accounting, projects) run again | **Fixed · Passing** | They had failed at the start with ERR_MODULE_NOT_FOUND |
| DT3 | Database 038: `current_user_is_admin()` written down. 018 relied on it, but it was only ever made by hand on live, so a database rebuilt from the repo refused every profile change | **Added · Unit tested** | Same as the live definition word for word, so it does not need running on live |
| DT4 | The build runs the 4 database tests; on Vercel (no dev tools) it says they are skipped; on the release Mac it stops if the tools are missing | **Changed** | `scripts/build.sh` database stage |
| DT5 | App release | **Deployed · verified on live** 1 Dec 2026 (PR merged; Vercel check green, database stage skipped there as designed; live cache `pool-shed-v1.117.0-dbtests-r1`) | All 21 changed public files identical to the tested build; data unchanged; accounts unchanged |

---

## New accounts start switched off · v1.116.0 · branch `new-accounts-off`

Found in the code audit after v1.115: sign-up is open, and every new account was made an active Engineer, which Pool Shed treats as staff. New accounts now start switched off until an Admin turns them on in Settings › Users.

| # | Change | Status | Evidence |
|---|---|---|---|
| NA1 | Database 037: new profiles start with active = false (column default and the sign-up trigger); existing accounts untouched; rollback 037-rollback.sql | **Changed · Unit tested · Applied and checked on staging** | Staging: a test sign-up (rolled back) was created as Engineer, switched off, and could not read the workspace; all existing staging users still active |
| NA2 | Nothing new in the app: it already signs switched-off accounts out ("This account is currently inactive"), the server refuses them, and Admins switch them on in Settings › Users | **Kept · Unit tested** | — |
| NA3 | Live database 037 | **Applied to live with owner approval** 1 Dec 2026, after a schema backup | Live: new profiles default to switched off; the sign-up trigger creates them switched off and is still attached; all existing accounts still active; data unchanged |
| NA4 | App release | **Deployed · verified on live** 1 Dec 2026 (PR merged; Vercel check green; live cache `pool-shed-v1.116.0-accounts-r1`) | All 21 changed public files identical to the tested build; data unchanged; existing accounts still active |

---

## A tidier sales order · v1.115.0 · branch `order-tidy`

Owner request (with a screenshot of the loose "Ask for payment first" and "Proforma invoice" buttons): they look odd and do not make sense; put the Timeline in the order's More tab to keep it tidy.

| # | Change | Status | Evidence |
|---|---|---|---|
| OT1 | Timeline on the More tab only (was under every order) | **Changed · Unit tested · Checked on staging** | SO-2067: Items & Pricing and Activity & Payments have no Timeline; More shows it with its filters |
| OT2 | Payment before goods go out and Proforma invoice moved into a Payment box on Activity & Payments, each explained (Set up / Change, Print proforma); hidden once invoiced or closed | **Changed · Unit tested · Checked on staging** | SO-2067 Activity & Payments: “Off. Turn it on to hold this order…” with Set up, and Proforma invoice with Print proforma. No loose buttons above the order |
| OT3 | Deposit warning (waiting for / paid) still at the top on every tab | **Kept · Unit tested** | — |
| OT4 | App release | **Deployed · verified on live** 1 Dec 2026 (PR merged; Vercel check green; live cache `pool-shed-v1.115.0-tidy-r1`) | All 24 changed public files identical to the tested build; data unchanged |

---

## Order details stand out · v1.114.0 · branch `order-summary-colour`

Owner request (with a screenshot of the order's Customer, Order details and Stock & fulfilment cards): a different, professional colour that catches the eye, so the details are checked.

| # | Change | Status | Evidence |
|---|---|---|---|
| OS1 | The three order summary cards in Pool Shed teal: soft teal background, 4px teal top bar, teal headings; fields white with a teal edge and a teal focus ring | **New · Unit tested · Checked on staging (light and dark)** | SO-2067: all three cards teal in light mode; dark mode shows deep teal cards with a bright teal bar. The page kit forces these cards white with an id-level !important rule, so the new rule is one step stronger and only touches these three cards |
| OS2 | App release | **Deployed · verified on live** 1 Dec 2026 (PR merged; Vercel check green; live cache `pool-shed-v1.114.0-colour-r1`) | All 23 changed public files identical to the tested build; live app.css has the teal card rules; data unchanged |

---

## Market prices on the order tabs · v1.113.0 · branch `market-on-tabs`

Owner request: see a product's market price quickly while pricing the customer; put the tool on the sales order's prices and costs tabs (Items & Pricing, Cost & Margin); then show the 3 best prices with links, without racing to the bottom.

| # | Change | Status | Evidence |
|---|---|---|---|
| MT1 | Market prices card on Items & Pricing (under the items, above the Timeline) and at the top of Cost & Margin; not on other tabs; drawn once | **New · Unit tested · Checked on staging** | SO-2067: one card on each of the two tabs. Items & Pricing is drawn by the order screen directly (not the shared tab function), so it has its own hook |
| MT2 | Check all not yet priced: steps through each stocked item without a market price (item 1 of N), Skip and Stop; CUSTOM and already-priced items left out | **New · Unit tested · Checked on staging (search answer simulated)** | Check all 2: item 1 of 2 saved, item 2 of 2 opened, Stop left it unpriced; card then showed £27.50, Above the market +8.9%, Use £27.50 |
| MT5 | Best prices: the 3 cheapest ticked sellers under each checked item, with listing link, price before VAT and listed price; only https links become links | **New · Unit tested · Checked on staging (search answer simulated)** | Cost & Margin, Pool Starter Kit: Pool Supplies B £26.25, Pool Shop A £28.29, Hot Tub C £29.17 before VAT, each linked; typical £28.73 kept the recommendation at In line (+4.2%) rather than following the cheapest |
| MT3 | Card fits narrow tabs: buttons under the recommended price, notes wrap | **Fixed · Checked on staging** | Cost & Margin first cut the buttons off (table 954 wide in 763); now 763 in 763 with every button visible |
| MT4 | App release | **Deployed · verified on live** 1 Dec 2026 (PR merged; Vercel check green; live cache `pool-shed-v1.113.0-mtabs-r1`) | All 24 changed public files identical to the tested build; server code unchanged (market search answers “Sign in first” without a sign-in; key stays in Vercel); data unchanged. Market price check still switched off on live: an Admin ticks it in Reports › Market check |

---

## Update notice · v1.112.0 · branch `update-notice`

Found while checking v1.111 on live: the browser pane was still running v1.109 after v1.111 was live (the offline helper opens Pool Shed from its saved copy and swaps in a new version in the background, so new parts only appear after the next reload). This has caught us several times. Owner approved a notice.

| # | Change | Status | Evidence |
|---|---|---|---|
| UN1 | Bar "A new version of Pool Shed is ready" with Reload and Later when a new version takes over an open page, or when the saved copy is newer than the page; never reloads by itself; no bar on a first install | **New · Unit tested · Checked on staging** | Staging: v1.112 open from its saved copy, then a pretend v1.113 offline helper put on staging only; the bar appeared on its own as the page finished loading; Reload reloaded the page. Staging put back afterwards |
| UN2 | Checks for a new version when Pool Shed opens, every 30 minutes and when you come back to the tab | **New · Unit tested** | — |
| UN3 | App release | **Deployed · verified on live** 1 Dec 2026 (PR merged; Vercel check green; live cache `pool-shed-v1.112.0-notice-r1`) | All 24 changed public files identical to the tested build; live page loads update-notice.js; data unchanged. Works from v1.112 on: everyone needs one more reload to get v1.112 itself |

---

## Market price check (live market research, free) · v1.111.0 · branch `market-prices`

Owner request: when an item is added to a sales order, check prices on the web for the same item and recommend a competitive price with the right balance. Must be free. First built on Google Merchant Center's free benchmark prices; then found that Merchant Center only reports prices for products listed on Google through a website, and Pool Bros has no online shop yet (owner chose not to sell online now). Owner chose SerpApi's free plan (Google Shopping UK, 250 searches a month) for on-demand checks. Google's own free search API is closed to new customers and ends on 1 Jan 2027; scraping Google is against its terms. Barcodes can already be entered on the product page (Pricing: Barcode, Manufacturer code) and in Stock › Catalogue › Fill gaps (by hand or supplier price list).

| # | Change | Status | Evidence |
|---|---|---|---|
| MP1 | Server (server/market-prices.js, through workspace-health; still 12 functions): status, searches left (free account check), Google Shopping UK search; signed-in staff only; key only in Vercel (SERPAPI_KEY); writes nothing | **New · Unit tested · Checked on staging** | Staging without a key: status says search not connected; a search answers 503. Real SerpApi call not tested: needs the owner's key |
| MP2 | Check market price dialog: search words (brand + part number, or name; editable), results with seller and price, same-item results ticked (part number in the title; used items left out), typical and lowest before VAT, Save | **New · Unit tested · Checked on staging (search answer simulated)** | Calc-Chlor Pods 300g: 4 results, the 2 with the part number ticked, 5kg tub and used item left out; typical £60.21, lowest £58.33; ticking and unticking updated the totals |
| MP3 | Sales order Market prices card: every stocked item, Check market price and Google Shopping link, recommended price and Use | **New · Unit tested · Checked on staging** | SO-2067: after saving, Calc-Chlor showed Above the market +6.2%, recommended £60.21 (64% margin); earlier Use set a line's special price with a note. Card sits above the Timeline; CUSTOM items left out |
| MP4 | Product page Market price card under Pricing: typical, our RRP, recommended RRP, Set RRP, sellers | **New · Unit tested · Checked on staging** | Calc-Chlor product page: Not checked yet → Check market price → card with 2 sellers. The dialog now checks the connection first (first try wrongly said not connected) |
| MP5 | Reports › Market check: searches left, check any product by SKU, filters, margin, Set RRP, CSV, settings (Admin) | **New · Unit tested · Checked on staging** | Showed 248 of 250 left (simulated), the searched product under Above the market |
| MP6 | Google Merchant Center benchmark (for later, needs a web shop): reader, matching by barcode, SKU or supplier part number, name or a manual link; daily check and bell | **Built · off** | Unit tested; staging sample rows matched and a manual link was remembered. Staging products have no barcodes (0 of 6,839) |
| MP7 | Setup guides: docs/MARKET-SEARCH-SETUP.md, docs/GOOGLE-MERCHANT-SETUP.md (optional, later) | **New** | — |
| MP8 | App release | **Deployed · verified on live** 1 Dec 2026 (PR merged; Vercel check green; live cache `pool-shed-v1.111.0-market-r1`) | All 24 changed public files identical to the tested build; live market-prices status, usage and search answer “Sign in first” (401) without a sign-in; supplier portal unchanged; data unchanged. Off until an Admin switches it on; searches need SERPAPI_KEY in Vercel |

---

## Delete supplier links · v1.110.0 · branch `supplier-portal-fix`

Owner request after trying the portal on live: links must be deletable. Also the owner's first try at making a link showed "Failed to fetch"; later tries on live made links normally (two AquaFlex Ltd test links, both switched off), so the first failure could not be reproduced.

| # | Change | Status | Evidence |
|---|---|---|---|
| SL1 | Delete on every link (live or switched off), asks first, warns if replies are waiting; removes the link and its replies (database cascade from 036, no new database change) | **New · Unit tested · Checked on staging** | Staging: made a link for Carro Pools through the box, it listed with Switch off and Delete; Delete asked, then the box showed no links; staging database left with 0 links and 0 replies |
| SL2 | Server reads a request body that the hosting has already read, as well as a raw one | **Changed · Unit tested · Checked on staging** | Staging server now reads the body before the portal code, as Vercel can; making and deleting a link worked |
| SL3 | Plain message when the server cannot be reached, instead of "Failed to fetch" | **Changed · Unit tested** | — |
| SL4 | App release | **Deployed · verified on live** 30 Nov 2026 (PR merged; Vercel check green; live cache `pool-shed-v1.110.0-links-r1`) | All 24 changed public files identical to the tested build; live supplier-portal.js has the Delete button; delete without a sign-in answers “Sign in first” (401); a made-up supplier link answers “not valid or switched off” (404); data unchanged |

---

## Supplier portal (off until switched on) · v1.109.0 · branch `supplier-portal`

Build list batch 7, part 2 (po-portal), and where the owner-decision items stand. The portal shares the existing workspace-health server function (still 12 functions). Tables in database/036 (rollback 036-rollback.sql): links store only a SHA-256 fingerprint of the secret; replies wait for staff; row level security on and no client access.

| # | Change | Status | Evidence |
|---|---|---|---|
| PT1 | Supplier portal: staff box (create, list, switch off links; replies to apply), supplier page (/supplier), replies on the PO and in the bell | **New · Unit tested · Checked end to end on staging** | 036 applied to the staging database only. Carro Pools link made; supplier page showed only PO-1053; supplier confirmed 8 Dec and sent a note; both reached the bell and the PO; Apply set the expected date (2 Oct kept as the original) and the note; switching the link off showed “not valid or switched off” at once. First draft showed internal CUSTOM codes as the supplier's code; hidden. Staging test rows removed |
| PT2 | Live database update 036 | **Applied to live · verified** 30 Nov 2026 (owner approved; schema backup taken first) | Both tables created with row level security on and no grants to anon or authenticated; the public app key gets “permission denied” on both; tables empty. The live portal now answers “not valid or switched off” (404) for a made-up link and “Sign in first” (401) for staff without a sign-in. Data unchanged. Rollback: database/036-rollback.sql |
| PT3 | Supplier portal switch | **Off** | Admin only |
| D1 | Shipped email with tracking link (wh-tracking-email) | **Already built (customer emails, database 030) · off** | Tracking links for Royal Mail, DPD, DHL, Yodel, DX and others; needs the owner to switch on customer_emails |
| D2 | Invoice per shipment (so-part-invoice) | **Not built · owner decision** | Changes the accounts ledger (new database functions on live); best as its own release after approval |
| D3 | Courier labels (wh-labels) | **Not built · needs an account** | ShipStation or Shiptheory account and API keys |
| D4 | Pay-now link (so-pay-link) | **Not built · needs an account** | A payment provider (e.g. Stripe or GoCardless) account and keys |
| D5 | Xero connection (acc-xero) | **Built earlier, not linked · owner decision** | Linking Xero and switching xero_push on are the owner's call |
| PT4 | App release | **Deployed · verified on live** 30 Nov 2026 (PR merged; Vercel check green; live cache `pool-shed-v1.109.0-portal-r1`) | All 26 changed public files identical to the tested build, including the /supplier page (no-store and its own content security policy). Live portal answers “not set up yet” (503) for a supplier link and “Sign in first” (401) for staff without a sign-in; live still has no ps_supplier_* tables; data unchanged |

---

## Barcode scanning, simple rules, one invoice for several POs, ageing, KPIs · v1.108.0 · branch `scan-and-rules`

Build list batch 7, part 1 (wh-scan, use-rules, po-batch-bill, acc-ageing, acc-kpis). po-batch-bill and acc-ageing had not been put in a batch; added here so all 41 items are covered. Part 2 (v1.109): supplier portal (po-portal), and the owner-decision items built switched off.

| # | Change | Status | Evidence |
|---|---|---|---|
| SR1 | Scan to pick (scanner or camera; barcode, code or supplier code; wrong item refused; no over-scanning; optional scan-only) and scan to receive into the PO's delivery panel | **New · Unit tested · Checked on staging (no saves)** | Note with 2 × HYPO1520 and 1 × HYPO1510: barcode then lower-case code counted 2 of 2, a third refused, wrong code refused, “Mark picked (2 of 2)”; PO-1053 scan filled its delivery panel with 1 arrived |
| SR2 | Simple rules on Settings › Automation (6 rules, off by default, bell only, once per record, every 10 minutes) | **New · Unit tested · Checked on staging (no saves)** | Late-PO rule on: “PO-1053 from Carro Pools is late” posted once; Run now again: nothing new |
| SR3 | One supplier invoice across several POs, with an amounts check | **New · Unit tested · Checked on staging (no saves)** | Invoice £12.50 more than the PO: warning shown, then recorded with the 30-day due date |
| SR4 | Aged debtors and creditors report with CSV | **New · Unit tested · Checked on staging** | 11 debtors, £50,739.07 owed to you; no supplier balances on staging |
| SR5 | Operations KPIs (30/90/365 days) | **New · Unit tested · Checked on staging** | 32 orders, £335,349.14; first draft showed 94% margin because 62 lines (£254,380.61) have no cost; those are now left out and counted (35% on lines with a cost) |
| SR6 | Stylesheet budget 1.18 MB → 1.2 MB (app.css 1,183,378 bytes after v1.104 to v1.108 added five pages' styles); both size tests updated with the reason | **Changed · tested** | test-css-hygiene-v177, test-overhaul-wording-v185 |
| SR7 | App release (PR #107) | **Deployed · verified on live** 30 Nov 2026 (Vercel check green; live cache `pool-shed-v1.108.0-scanrules-r1`; all 25 changed files and the home page byte-identical to the tested build) | Data unchanged: 35 orders, 26 POs, 25 customers, 17 suppliers, 6,837 products. Every simple rule is off until switched on |

---

## Warehouse and stock: bins, batch picking, phone picking, rolling counts, forecast, transfers, landed cost · v1.107.0 · branch `warehouse-plus`

Build list batch 6 (wh-bins, wh-batch, wh-mobile, st-cycle, st-forecast, st-transfers, st-landed). Landed cost was already worked out on goods in (v1.x stock costing); this adds the card and the button. Barcode scanning (wh-scan) is batch 7.

| # | Change | Status | Evidence |
|---|---|---|---|
| WP1 | Bins on products; Bins page (opened from Phone picking and Jump to: the Warehouse menu holds 7 pages at most) with in stock/no bin, empty bins, best sellers near packing; pick lists by bin | **New · Unit tested · Checked on staging (no saves)** | Bin typed “a3-02” saved as A3-02 and used as the pick code; staging stock is all one-off custom items, so lists focus on catalogue products in stock, binned or selling (14) |
| WP2 | Batch pick list: one walk in bin order with totes per order, single-item orders first | **New · Unit tested · Checked on staging** | Walk and tote sections printed for open notes |
| WP3 | Warehouse › Phone picking: big buttons, tick in bin order, Mark picked / packed, deliveries due | **New · Unit tested · Checked on staging (no saves)** | Lines in bin order (A.0.0.1, A1-01); a note without reserved stock is refused with the reason (first attempt claimed success; fixed). The picked/packed success path uses the existing steps |
| WP4 | Rolling cycle counts on Stock › Counts with weekly bell reminder | **New · Unit tested · Checked on staging** | Reminder created once a week after the app loads (first attempt ran during load; moved to the ready signal); no catalogue stock on staging so the card explains there is nothing to count |
| WP5 | Forecast as a tab on Stock › Insights (the Stock menu holds 7 pages at most) and in Jump to: last year's weeks, or the recent rate, order-by dates, CSV | **New · Unit tested · Checked on staging** | 50 products; staging has under a year of sales, so the recent rate is used |
| WP6 | Transfers in transit: dispatch, receive (part receipts) | **New · Unit tested · Checked on staging (no saves)** | TR-0001 Main Warehouse A1 → van: shelf 1 → 0, van 0 → 1, “Transfer out” and “Transfer in” movements; sending more than is free refused |
| WP7 | Landed cost card and “Add freight or duty” on POs | **New · Unit tested · Checked on staging (no saves)** | PO-1078 + £40 freight: £17.00 → £19.33 and £18.63 → £21.19 |
| WP8 | App release (PR #106) | **Deployed · verified on live** 30 Nov 2026 (Vercel check green; live cache `pool-shed-v1.107.0-warehouse-r1`; all 25 changed files and the home page byte-identical to the tested build) | Data unchanged: 35 orders, 26 POs, 25 customers, 17 suppliers, 6,837 products |

---

## Orders: timeline, back-to-back, drop-ship, returns, payment before release · v1.106.0 · branch `orders-plus`

Build list batch 5 (so-timeline, so-back-to-back, so-dropship, so-returns, so-proforma-deposit). Built on what was there: the existing Returns & credits flow (receive, restock or quarantine, complete), To order's draft POs, the PO's "Drop Ship to Customer" delivery method and the ledger's deposit invoices.

| # | Change | Status | Evidence |
|---|---|---|---|
| OP1 | Order timeline with filters (status, stock & buying, shipping, money, notes & changes) | **New · Unit tested · Checked on staging** | SO-2040: 50 events; first attempt mixed date formats and called status changes emails, both fixed |
| OP2 | Back-to-back: "Buy what is short" per order; "Buy to order automatically" per product (draft POs only) | **New · Unit tested · Checked on staging (no saves)** | SO-2067: draft PO-1079 to CPC with both short lines linked to the order |
| OP3 | Drop-ship: PO delivers to the customer; "Supplier has delivered to the customer" closes PO and order lines, no stock moved | **New · Unit tested · Checked on staging (no saves)** | SO-2065: drop-ship PO-1079 to CPC delivering to the school's address; after “delivered” the PO was Received 2/2 and the order 2/2 shipped, stock and movements unchanged |
| OP4 | Book a return (RMA) from a shipped order, reason and note, returns note to print | **New · Unit tested · Checked on staging (no saves)** | SC-0001 from SO-2065 (Damaged in transit, note shown); returns note printed; “Book in to Quarantine” then received it into Quarantine as before |
| OP5 | Payment before release (deposit % or full), proforma invoice; goods-out, Ready and ship-with-invoice held until paid | **New · Unit tested · Checked on staging (no saves)** | SO-2065 (unpaid, full payment): Fulfil refused with "£107.64 still to pay"; not Ready; proforma printed |
| OP6 | App release (PR #105) | **Deployed · verified on live** 30 Nov 2026 (Vercel check green; live cache `pool-shed-v1.106.0-orders-r1`; all 26 changed files and the home page byte-identical to the tested build) | Data unchanged: 35 orders, 26 POs, 25 customers, 17 suppliers, 6,837 products |

---

## Customers: people and sites, account managers, follow-ups, segments, statements and chasing · v1.105.0 · branch `customers-plus`

Build list batch 4 (crm-companies, crm-segments, crm-manager, crm-statements). Statements and chase letters are printed or copied; nothing is emailed (email switches stay with the owner).

| # | Change | Status | Evidence |
|---|---|---|---|
| CP1 | More people and delivery sites on a customer; contact and saved site on a sales order (address filled, access notes added) | **New · Unit tested · Checked on staging (no saves)** | Person and site added to a trade customer; choosing the site on its order set the delivery address to the site and added the gate code; tab counts include them |
| CP2 | Account manager, next contact date, Log contact; Customers › Follow-ups (overdue, today, this week, only mine) | **New · Unit tested · Checked on staging (no saves)** | Overview card shows manager, next contact and last chase; the customer appeared under "This week" |
| CP3 | Customers › Segments: plain-words builder, 5 ready-made, save for the team, CSV export | **New · Unit tested · Checked on staging** | Changing Type to Retail re-wrote the sentence and the list |
| CP4 | Customers › Statements & chasing: owed and past terms, statement print (one or all, with ageing), staged chase with log and letter | **New · Unit tested · Checked on staging (no saves)** | 11 customers listed; chase recorded (stage 1, email, by the signed-in person) and the letter shown; action column lines up |
| CP5 | App release (PR #104) | **Deployed · verified on live** 29 Nov 2026 (Vercel check green; live cache `pool-shed-v1.105.0-customers-r1`; all 23 changed files and the home page byte-identical to the tested build) | Data unchanged: 35 orders, 26 POs, 25 customers, 17 suppliers, 6,837 products. Nothing is emailed from statements or chasing |

---

## Everyday use: column chooser, bell rules, Do actions in Jump to · v1.104.0 · branch `everyday-use`

Build list batch 3 (saved views and columns, notifications tidy, Cmd+K actions). Saved views already exist on the sales and purchase order lists; this batch adds the column chooser to those lists and the catalogue.

| # | Change | Status | Evidence |
|---|---|---|---|
| EU1 | Columns button on Sales orders, Purchase orders and Stock catalogue; hidden columns kept per list on this computer, put back on every redraw; first column locked; sort arrows ignored | **New · Unit tested · Checked on staging** | Sales orders: Stock hidden on all 14 rows, still hidden after a redraw, button "Columns (1 hidden)"; Show all restores. Purchase orders and catalogue show the button with their columns |
| EU2 | Bell: "What reaches my bell" per person (critical always shown); "Mark older than 2 weeks read" | **New · Unit tested · Checked on staging (no saves)** | Unticking Orders took the bell from 193 to 70 items; ticking it again restored 193 |
| EU3 | Jump to: Do actions (receive, to order, stock counts, fill gaps, insights, unpaid, new supplier, ship packed) | **New · Unit tested · Checked on staging** | "fill gaps" opened the catalogue then Fill gaps; "stock counts" opened Import stock counts; "unpaid" opened Credit control with the unpaid list |
| EU4 | App release (PR #103) | **Deployed · verified on live** 29 Nov 2026 (Vercel check green; live cache `pool-shed-v1.104.0-everyday-r1`; all 26 changed files and the home page byte-identical to the tested build, proposal page via its clean address) | Data unchanged: 35 orders, 26 POs, 25 customers, 17 suppliers, 6,837 products |

---

## Purchasing: cheapest supplier, morning draft POs, scorecard, paste PO lines · v1.103.0 · branch `purchasing-plus`

Build list batch 2 (po-cheapest, po-auto, po-score, po-import).

| # | Change | Status | Evidence |
|---|---|---|---|
| PP1 | To order: cheaper supplier suggested per line with the saving and lead time; one click moves the line | **New · Unit tested · Checked on staging** | Test offer: "Cheaper at Arrow Plant Hire: £9.32 each, save £195.61 · 3 days"; line moved to an Arrow Plant Hire group (first try failed on keys containing "|"; fixed) |
| PP2 | Morning draft POs from reorder points (off by default; skip products already on drafts; drafts only) | **New · Unit tested · Checked on staging** | Switch on: no drafts needed on staging (items already on drafts), second run same day made none |
| PP3 | Supplier Performance card: on time, damaged, real lead time, orders | **New · Unit tested · Checked on staging** | Carro Pools: 100% on time (1 dated delivery), 4.2% damaged (1 of 24) |
| PP4 | Paste PO lines (supplier codes and prices first, repeats added, existing lines topped up, preview) | **New · Unit tested · Checked on staging** | 2 lines added with receipt line IDs, unknown code reported |
| PP5 | App release (PR #102) | **Deployed · verified on live** 29 Nov 2026 (Vercel check green; live cache `pool-shed-v1.103.0-purchasing-r1`; changed files and the home page byte-identical to the tested build) | Data unchanged: 35 orders, 26 POs, 25 customers, 17 suppliers, 6,837 products. Morning draft POs stay off until switched on |

---

## Tables line up; Stock insights; credit warnings; ready to dispatch; unpaid review · v1.102.0 · branch `tables-and-insights`

Owner: "actually build all of it" (the 41-item build list) "and correct the tables as the lines and alignment is all over the place". Built in batches; this is batch 1. Table check: every list table on 12 pages scanned on staging; only the sales order list (avatar column was a flex box, so its line sat halfway up; order names kept a button outline) and customer invoices (actions column) were out.

| # | Change | Status | Evidence |
|---|---|---|---|
| IN1 | Table alignment: avatar and actions columns are real table cells; order names plain links; no progress bar on services-only rows | **Fixed · Checked on staging** | Both tables "all aligned" (every cell the full row height) |
| IN2 | Stock › Insights: running out, stock states, ABC, dead stock; search and CSV export (build list: st-states, st-cover, st-abc, st-dead) | **New · Unit tested · Checked on staging** | Staging: 40 selling but out of stock, ABC on 42 products |
| IN3 | Credit warning on orders: over the limit with this order, or invoices past terms (so-credit-check) | **New · Unit tested · Checked on staging** | SO-2063: £16,362.88 past terms, SO-2061 and SO-2055 listed |
| IN4 | Ready to dispatch on the order list: reserved, not on hold, paid or on account (wh-ready) | **New · Unit tested** | None on staging qualify (no stock reserved) |
| IN5 | Credit control: invoiced orders with no payment recorded (acc-unpaid) | **New · Checked on staging** | 12 orders, £49,985.39 (matches the audit) |
| IN6 | App release (PR #101) | **Deployed · verified on live** 29 Nov 2026 (Vercel check green; live cache `pool-shed-v1.102.0-insights-r1`; new and changed files and the home page byte-identical to the tested build) | Data unchanged: 35 orders, 26 POs, 25 customers, 17 suppliers, 6,837 products |

---

## Sales and purchase fulfilment, Brightpearl-style · v1.101.0 · branch `fulfilment-flow`

Owner: go through SO fulfilment and the PO process and make it Brightpearl-like and top end; then "Build 1–12". Found by running one order end to end on staging in a sandbox (saving switched off in the tab; nothing reached the database).

| # | Change | Status | Evidence |
|---|---|---|---|
| FF1 | Receiving books every PO line: unique receipt line IDs; exact line first, old product keys to the next line still due | **Bug fixed · Checked on staging** | Before: second Starter Kit and Hypochlorite lines for SO-2069 prefilled 1 of 2 and booked nothing. After: 9 lines received in full, SO-2069 got 2+2+3 reserved |
| FF2 | Order next step and card follow reserved / noted / shipped / on-order stock | **Bug fixed · Checked on staging** | Create goods-out note (15) → GN-0055: Print / Mark packed / Ship → "7 units waiting for stock" → after receipt "Create goods-out note (7 units)" |
| FF3 | One customer email prompt per goods-out note | **Fixed · Checked on staging** | Pick then pack without answering: one line, "is packed" |
| FF4 | PO and SO numbers one above the highest ever issued | **Bug fixed · Unit tested** | |
| FF5 | Order list: no PO words as SO statuses (list and chips), Nothing to ship, x of y shipped, Payment column | **Changed · Checked on staging** | |
| FF6 | New Sales Order: customer first; empty orders offered for deletion | **Changed · Checked on staging** | Chooser opened, nothing created until a customer was picked |
| FF7 | Picking a product adds it with the quantity shown; Enter adds the top match | **Changed · Checked on staging** | |
| FF8 | Ship: despatch date, parcels, weight; delivery note print | **New · Checked on staging** | GN-0055: 2 parcels, 18.5 kg, DPD, tracking saved; delivery note generated |
| FF9 | To order Create PO opens the new PO | **Changed · Checked on staging** | |
| FF10 | Bulk Print pick lists and Ship… on the order list (packed notes only) | **New · Checked on staging** | Bulk Fulfil → Print pick lists → bulk Ship: SO-2069 fully shipped |
| FF11 | Bell groups everyday updates per order per day (warnings never grouped) | **Changed · Checked on staging** | 13 updates for SO-2069 shown as one entry |
| FF12 | PO steps follow the account: proforma Proforma invoice → Paid → Received; credit Received → Invoiced → Paid | **Changed · Checked on staging** | PO-1053 (proforma) and PO-1079 (credit) |
| FF13 | Invoice what has shipped so far (per goods-out note) | **Not built: needs a change to the accounts database on live; owner's decision** | |
| FF14 | App release (PR #100) | **Deployed · verified on live** 29 Nov 2026 (Vercel check green; live cache `pool-shed-v1.101.0-fulfilment-r1`; all 17 changed scripts and app.css byte-identical to the tested build; home page identical) | Data unchanged by the release: 35 orders, 26 POs, 25 customers, 17 suppliers, 6,837 products. Credit POs gained an Invoiced step (an addition beyond item 12, flagged to the owner) |

---

## Suppliers like Customers, proforma and credit accounts, PO like the SO · v1.100.0 · branch `suppliers`

Owner: supplier add like Customers; PO like the SO, Brightpearl-style but better; above all, monitor proforma and credit accounts. Then: make Customer and Supplier search work properly, and give suppliers categories and areas so trades used on a job (for example a tree surgeon) can be found again for jobs nearby. Findings (live, read-only): 17 suppliers, 7 proforma (all showing "Net 30"), 10 credit, 2 with a credit limit; 3 POs have payments, none have a supplier invoice recorded; the supplier screen was one long page with a pop-up form; the PO title row was built but hidden by a global style.

| # | Change | Status | Evidence |
|---|---|---|---|
| SU1 | `supplier-account.js`: account engine. Proforma stages per sent PO, to pay, paid awaiting goods, late goods, overpaid; credit owed (billed or received-not-billed), on order, limit used, ageing, due dates from goods-in date or invoice plus terms, overdue; drafts kept off the account; impact of sending a draft; record proforma, supplier invoice and payment (logged on the PO) | **New · Unit tested** | `test-suppliers-v1100` |
| SU2 | `suppliers.js`: directory and record with tabs like Customers; five-step setup for new and edit (keeps all existing fields, rename follows through) | **New · Checked in a real browser on staging** | 17 suppliers, filters Proforma 7 / Credit 10; Carro Pools account: PO-1053 waiting for proforma (£48,132.88); setup steps and Proforma/Credit choice; nothing saved to staging |
| SU3 | PO: title row shown like the SO; tiles replaced by a money strip with the supplier account and its buttons | **New · Checked on staging** | PO-1053: Proforma steps, "Waiting for proforma invoice · £48,132.88 to pay" |
| SU4 | `smart-search.js` and `customer-search.js`: any words in any order, word starts, phones and postcodes without spaces, one typo or swapped letters forgiven, ranked; the Customers search now hides non-matches (a style had kept every card visible) and shows a count | **Fixed and improved · Checked on staging** | Customers: surname then first name, postcode without space, a typo and the last six digits of a phone each found the one right customer; no-match message shown |
| SU5 | Supplier categories (products and trades, plus your own), areas covered, Jobs & areas tab (jobs from POs linked to a job, with town and postcode, plus Log a job with a rating); category / trades / products filter; all searchable | **New · Unit tested · Checked on staging** | Directory search "aquaflx" (typo), "01722 328" (phone) and "carro orders" each found the right supplier; Jobs & areas for one supplier showed a job in Worcester from PO-1069; category and area entry checked, nothing saved to staging |
| SU6 | App release (PR #99, both commits) | **Deployed · verified on live** 29 Nov 2026 (Vercel check green; live cache `pool-shed-v1.100.0-suppliers-r1`; `supplier-account.js`, `suppliers.js`, `smart-search.js`, `customer-search.js` served; PO account strip in `purchase-workspace.js`) | Data unchanged by the release |

---

## Azzy explains the page (free built-in guide), and premium sign-in · v1.99.0 · branch `azzy`

Owner: make Azzy the best possible helper to understand and fast-track things without leaving the page; redo the sign-in page in the new colourway; it must be free. Finding: Azzy's language "brain" is a local Ollama model that Vercel cannot reach, so live Azzy runs on its rule-based answers, and it does not know which page you are on. A Claude-based brain was built first and then taken out at the owner's request (no running cost); no paid service or new package ships.

| # | Change | Status | Evidence |
|---|---|---|---|
| AZ1 | `public/azzy-guide.js`: built-in guide, runs in the browser. "Explain this page" for every main list and for open sales orders, POs, products, Import stock counts and Fill gaps, with the headline figures on screen, steps, tips and next questions; step-by-step "How do I…" answers; record questions still go to Azzy's server | **New · Unit tested · Checked in a real browser on staging** | `test-azzy-guide-v199` (every follow-up it offers is itself answered); staging: To order, Purchase orders, Sales orders, Catalogue, Import stock counts, Fill gaps, a PO (PO-1053: "Right now: £40,110.73 net"), a sales order and the product editor all recognised |
| AZ2 | Panel: guide answers first (works even when the Azzy server is unreachable), "Explain this page" first suggestion, bold and bullets (text nodes only), docked on the right with no dimming on desktop, shell-gradient header, message list scrolls above the suggestions (they overlapped), hidden on the sign-in page | **New · Checked on staging** | |
| AZ3 | Sign-in page restyled (`84-login-premium.css`), markup and sign-in behaviour unchanged | **New · Checked on staging at desktop and phone size** | Footer no longer overlaps the card on phones |
| AZ4 | Staging note: the scratch staging server and its config were cleared by the machine between sessions; rebuilt from the local env file (staging project only) | **Resolved** | |
| AZ5 | App release (PR #98) | **Deployed · verified on live** 29 Nov 2026 (Vercel check green; live cache `pool-shed-v1.99.0-azzy-r1`; `azzy-guide.js` and the sign-in styles served) | No release-time data changes; staff activity on 26 Nov before the release: 35 orders, 26 POs, 6,837 products, 39 stock rows |

---

## Fill the gaps in product data · v1.98.0 · branch `product-data`

Owner: fill in missing prices, costs, barcodes and images (audit recommendation). Finding on staging (a copy of live): 6,839 products; 185 are one-off custom items from orders; of the rest 259 have no RRP, 305 no cost, and none have a barcode or an image.

| # | Change | Status | Evidence |
|---|---|---|---|
| PD1 | `product-data.js` Fill gaps page: counts per gap (one-off custom items left out unless included); spreadsheet editing with paste fill-down, live margin, barcode check digit and duplicate check, RRP from cost at a chosen margin | **New · Checked in a real browser on staging** | 50 per page of 259 missing RRP; "Fill these RRPs" at 40% filled 13; three costs pasted down a column, saved, then undone back to empty |
| PD2 | Supplier price list: paste or CSV, matched by supplier code (that supplier's own first), SKU or barcode; fill gaps or update; supplier offer cost follows; preview flags 20%+ price changes and margins under 15% | **New · Unit tested · Preview checked on staging** | `test-product-data-v198`; staging preview: 3 of 4 rows matched, RRP £55.00 → £12.99 flagged (-76%) |
| PD3 | Images by file name (SKU, barcode or supplier code, -2 for extras), main image or gallery, uses the existing secure product media upload | **New · Matching checked on staging · Upload not testable on the local staging copy (no upload server)** | 4 files: 2 matched (main and gallery), an unknown name and a PDF listed; upload failed cleanly with nothing changed |
| PD4 | Every save is recorded in Recent changes with undo while the values are unchanged since | **New · Unit tested · Checked on staging** | |
| PD5 | App release (PR #97) | **Deployed · verified on live** 24 Nov 2026 (Vercel check green; live cache `pool-shed-v1.98.0-product-data-r1`; `product-data.js` served) | Data unchanged: 6,837 products, 30 orders, 26 POs, 37 stock rows. Bulk image upload to be tried first on live by the owner |

---

## Stock count import from a spreadsheet · v1.97.0 · branch `stock-import`

Owner: get real stock counts in from a spreadsheet (audit recommendation). Finding: live holds only 17 units of stock across 6,837 products; the existing count process works one location at a time by hand.

| # | Change | Status | Evidence |
|---|---|---|---|
| SI1 | `stock-import.js`: paste (tab-separated) or CSV; headings recognised; match by SKU, barcode, supplier code (product or supplier price list), name; duplicates added together; held locations (Quarantine, Receiving, Returns Hold) never targeted | **New · Unit tested** | `test-stock-import-v197` |
| SI2 | Preview with now / after / change, flagged rows that stay at the reserved quantity, rows not imported (downloadable); set or add; confirm dialog | **New · Checked in a real browser on staging** | 6 pasted rows: 2 products matched (one on two rows added together), 1 not found, 1 service skipped |
| SI3 | Apply records one stock movement per change with the import reference; undo only when the stock has not moved since; undo is itself recorded (history kept) | **New · Checked on staging** | SI-20261124-QZTH: 0 → 1 for two products, then undone back to 0; four movements kept; saved for team after a reload |
| SI4 | App release (PR #96) | **Deployed · verified on live** 24 Nov 2026 (Vercel check green; live cache `pool-shed-v1.97.0-stock-import-r1`; `stock-import.js` served) | Data unchanged: 6,837 products, 30 orders, 26 POs, 37 stock rows; no imports run on live yet |

---

## Bundles: one engine, built in the product editor · v1.96.0 · branch `bundles`

Owner: rebuild the bundle engine (audit recommendation 3). Concept approved. Findings: six files handled bundles with different rules; one (bundle-sales-intelligence) was switched off and unreachable; parts showed on orders as separate £0 lines; orders from quotes put cost on the bundle line and the parts; bundles priced at RRP only; catalogue showed "Not stocked"; no bundles on live yet.

| # | Change | Status | Evidence |
|---|---|---|---|
| BX1 | `bundles.js`: one definition, parts, parts cost and price per price list, can make (and the limiting part), add to order, quantities that follow (spare reservations released), tidy orphan parts | **New · Unit tested** | `test-bundles-v196` |
| BX2 | Product editor: "Sell as a bundle", parts list with search, can make, price per price list or parts total less %, margins | **New · Checked in a real browser on staging** | Test bundle: part search added Calc-Chlor Pods; "Can make 3" with Pool Starter Kit limiting it; RRP £99 saves £40.35 (29%), margin 46%; trade £84 margin 36%; saved with parts cost £53.57 |
| BX3 | Sales order lines: one bundle line with badge and "x of y parts reserved", parts folded underneath with their status; parts reserve on their own line (found on staging: older allocation picks the first line for a product, so parts sharing a product with another line were never reserved) | **New · Fixed during the check · Checked on staging** | SO-2067: bundle at £99 × 2, quantity 1 → 2 moved the parts, then "3 of 3 parts reserved"; test bundle, order lines and test stock removed afterwards |
| BX4 | Catalogue badge and can make; To order "Part of … for SO-…" | **New · Unit tested** | |
| BX5 | One money rule: bundle line carries price and cost; quotes' parts no longer carry cost; monthly pack counts the bundle once | **Fixed** | |
| BX7 | Staging note: the v1.95 receiving test had saved to the staging database, and the attempted put-back was refused (receipt history is permanent by design), which left one browser unable to save. Staging reloaded from its database; the £0 replacement line removed and test return PR-00002 cancelled; PO-1053 on staging keeps the test delivery (23 of 25). Live was never affected | **Resolved** | |
| BX8 | App release (PR #95) | **Deployed · verified on live** 24 Nov 2026 (Vercel check green; live cache `pool-shed-v1.96.0-bundles-r1`; `bundles.js` served; retired intelligence file 404) | Data unchanged apart from owner activity: at 09:11 three of the empty orders created on 23 Nov (SO-2065, SO-2066, SO-2067, no lines) were deleted; 30 orders, 17 units of stock, 6,837 products, 26 POs |
| BX6 | Retired the switched-off bundle intelligence layer (file, script, cache entry, its styles); its two tests now check the new engine | **Removed** | |

## Receive deliveries on the PO, and one "To order" list · v1.95.0 · branch `po-receiving`

Release 2 of 2 of the approved purchasing concept: top-end receiving with damage handling, and knowing exactly what to order.

| # | Change | Status | Evidence |
|---|---|---|---|
| RX1 | Receive delivery panel on the PO: still-to-come filled in; arrived, damaged, wrong item; "goes to" per line; books in through the existing `warehouseBookDelivery` (accepted to the shelf with FIFO reservation, damaged to Quarantine, wrong item recorded) | **New · Checked in a real browser on staging** | PO-1053: 1 damaged and 1 line not delivered: 5 booked in, 2 reserved for a waiting order, 1 to Quarantine, received 17 → 23 of 25 |
| RX2 | Damage decisions: replacement (£0 line, still to come, keeps the sales order link), credit (Quarantine to Returns Hold, supplier return raised), write off | **New · Checked on staging** | Credit raised PR-00002 for £344.16; replacement added a £0 line; staging put back afterwards |
| RX3 | Purchasing › To order: kept stock below reorder point, customer orders short after free and on-order stock, custom items not on a PO; supplier groups, editable quantities, supplier picker and "Not bought in" for custom items, Create PO (linked to the sales order), Export report | **New · Checked on staging** | 29 lines (1 reorder, 5 customer orders, 23 custom items); first draft listed 126 because old invoiced orders never recorded shipping, so invoiced and ready-to-invoice orders are now treated as delivered |
| RX4 | "Book delivery" wording now "Receive delivery" everywhere on the PO | **Updated** | |
| RX5 | Release test | **New · Unit tested** | `test-po-receiving-v195` |
| RX6 | Menu: Purchasing shows To order first; the old Reorder list entry points to To order; `test-navigation-v166` updated for that | **Checked on staging** | Purchasing › To order opens and is highlighted |
| RX7 | App release (PR #94) | **Deployed · verified on live** 24 Nov 2026 (Vercel check green; live cache `pool-shed-v1.95.0-receiving-r1`; `po-receive.js` served) | No saves since 23 Nov 22:05: 33 orders, 17 units of stock, 6,837 products, 26 POs (all still Draft - Review until the list is opened on v1.94 or later), 1 supplier return |

## Purchase orders lined up, and a tidier PO page · v1.94.0 · branch `po-list`

Owner (screenshot): the purchase order list needs to align better; inside a PO the custom add looks randomly placed; make it like sales orders, best of Shopify and Brightpearl, with a top receiving process, damage handling, and knowing exactly what to order. Concept approved; release 1 of 2. Live finding: all 26 POs still "Draft - Review" although 17 units are booked in (so Goods in said nothing was waiting); no PO line linked to a sales order.

| # | Change | Status | Evidence |
|---|---|---|---|
| PO1 | List: one line per PO, aligned columns, received bar, expected date with late or date passed, payment, total, ⋯ menu (Open, Receive delivery, Email / print, Delete only when safe) | **New · Checked in a real browser on staging** | Screenshot; saved views bar and bulk export still attach |
| PO2 | Tabs (All, Drafts, Sent, Arriving, Part received, To pay, Closed), search as you type, chips for supplier, expected, payment, linked to | **New · Checked on staging** | Counts: Drafts 25, Part received 1 |
| PO3 | Status from facts, and the stored status brought into step when goods are booked in (never for cancelled or on hold; drafts with nothing received stay drafts) | **New · Checked on staging** | PO-1053 moved from Draft - Review to Part Received on its own. On live this changes only POs with goods booked in |
| PO4 | PO page items: one add bar with "or add a custom item" beside it; supplier code under the item name (CUSTOM codes no longer repeated); For pill; received bar | **New · Checked on staging** | Custom form opens under the bar |
| PO5 | "Delete PO" styled as a quiet red-text button, never the main action | **Fixed** | Kit rule excludes it |
| PO6 | Old styles for the replaced parts removed; release test | **New · Unit tested** | `test-po-list-v194` |
| PO7 | Older tests updated: `test-purchase-order-filters-v152` checks the new list (tab plus filters; headline totals over every open PO); `test-overhaul-wording-v185` size line moved to the 1.12 MB hygiene budget | **Updated** | Both pass |
| PO8 | App release (PR #93) | **Deployed · verified on live** 24 Nov 2026 (Vercel check green; live cache `pool-shed-v1.94.0-polist-r1`; new list code served) | Data unchanged apart from owner activity on 23 Nov (P-1374 set to keep in stock at 22:04; PO-1079 created and deleted at 22:05). PO statuses move when the list is first opened on the new version |

## One-page product editor · v1.93.0 · branch `product-editor`

Owner-approved concept, release 3 of 3: Shopify-style one-page product editing with Brightpearl's stock and supplier detail.

| # | Change | Status | Evidence |
|---|---|---|---|
| PE1 | One-page editor replaces the nine-tab record for everyday editing: name and description (family rename applies to every variant), image upload, variants grid, pricing with margins, barcode, MPN, unit; status, category, brand, type, supplier, supplier code, lead time, minimum order; stock and reordering; 90-day sales | **New · Checked in a real browser on staging** | 200g Chlorine Tablets family opened with its 4 variants |
| PE2 | Changes held until Save (or Ctrl+S) on a floating bar with a count; Discard; SKU must be unique and not empty | **New · Checked on staging** | Trade edit and a pasted cost column showed "5 unsaved changes"; Save wrote them; products put back afterwards |
| PE3 | Paste a column from Excel into the grid: fills downwards; margins recalculate | **New · Checked on staging** | Pasted 10/20/30/40 into Cost: margins 55.9%, 63.1%, 71.6%, 84.8% |
| PE4 | Keep in stock with reorder at / order up to, suggested from the last 90 days | **New · Checked on staging** | Switching on shows the levels |
| PE5 | Supplier price record kept in step on save, but only the fields edited: found on staging that the full record's old sync overwrote the supplier's lead time with a blank (5 days became 0); the editor no longer does, and shows the supplier's lead time when the product has none | **Fixed before release · staging records put back** | Lead time field shows 5 |
| PE6 | "All fields" opens the full record; Back returns to the new catalogue | **Checked on staging** | |
| PE7 | Old catalogue table retired (functions and about 4 KB of styles); `test-catalogue-paging-v167`, `test-product-hub-visual-guard-v111` and `test-product-hub-command-v111` now check the new list and editor | **Updated** | Both pass |
| PE8 | Release test | **New · Unit tested** | `test-product-editor-v193` |
| PE9 | App release (PR #92) | **Deployed · verified on live** 23 Nov 2026 (Vercel check green; live cache `pool-shed-v1.93.0-editor-r1`; `product-editor.js` served) | Data unchanged since 21:27: 33 orders, 17 units of stock, 6,837 products, 26 purchase orders |

## New catalogue list, with reordering built in · v1.92.0 · branch `catalogue-list`

Owner: catalogue looked horrendous; wanted best of Shopify and Brightpearl, easy to edit; add reorder thresholds, a "needs ordering" tag, a report export, a kept-in-stock mark that is not the sales order ★, and ordering plus emailing a PO in a few clicks. Concept approved before building; release 2 of 3. Correction to the concept: the catalogue holds 5,344 products (517 families with variants, 1,838 variants between them, and about 4,800 single products), 6,662 variants in all.

| # | Change | Status | Evidence |
|---|---|---|---|
| CL1 | Catalogue list: one row per family, variants fold out; status, free stock colour, reorder levels, price range, margin, supplier, category; sort by heading; 50 per page | **New · Checked in a real browser on staging** | Search "chlorine tablets" listed 27 products; the 200g family opened to 2kg, 5kg, 10kg and 25kg; draws in about 0.6 s |
| CL2 | Tabs (All, Active, Draft, Needs attention, Kept in stock, Needs ordering, Archived), search across name, SKU, barcode and supplier code, filter pills for category, supplier, brand and stock | **New · Checked on staging** | Tab counts shown; filters narrow the list |
| CL3 | ◆ kept-in-stock mark and "Needs ordering" tag with how many to order, from the existing replenishment rules (reorder point, order up to, stock on order, orders waiting) | **New · Checked on staging** | Kept product at 0 ≤ 7 shows order 21 |
| CL4 | Needs ordering view by supplier with editable quantities, Create PO (opens the draft, next step Approve then Send to supplier), Create all, Export report | **New · Checked on staging** | PO created with 21 units and opened at "Approve order"; test PO removed afterwards |
| CL5 | Bulk changes: category, supplier, prices by %, keep in stock with levels, archive or restore, export | **New · Checked on staging** | Bulk bar and dialogs open; logic unit tested |
| CL6 | Style budget raised to 1.12 MB (hygiene) and 1.11 MB (v1.85 ceiling) for the new shell and catalogue; the old catalogue table is retired with the product editor in the next release | **Updated** | Both tests pass |
| CL7 | Release test | **New · Unit tested** | `test-catalogue-list-v192` |
| CL8 | App release (PR #91) | **Deployed · verified on live** 23 Nov 2026 (Vercel check green; live cache `pool-shed-v1.92.0-catalogue-r1`; `catalogue-list.js` served) | Data unchanged since 21:27: 33 orders, 17 units of stock, 6,837 products, 26 purchase orders. v1.89 clean-up confirmed on live at 21:25 (108 non-stock allocations cleared; only those 28 orders saved) |

## A more premium look across the app · v1.91.0 · branch `premium-look`

Owner: the system still looks dated; the logo sits on a white background; wants a professional gradient, premium "Apple product" look. Approved concept (menus, catalogue list, product editor, reordering) shown first; this is release 1 of 3.

| # | Change | Status | Evidence |
|---|---|---|---|
| PL1 | Menu bar gradient (tokens `--shell-grad-*`), logo on a glass tile (the logo file is transparent; the white square was styling), icons per menu area, glass highlights, gradient "+ New" | **New · Checked in a real browser on staging** | Home, Orders, a sales order, Purchase orders; light and dark |
| PL2 | Frosted, sticky top bar on every page; Home's separate dark top bar brought in line | **New · Checked on staging** | Home and Orders screenshots |
| PL3 | Main page buttons use the brand gradient; system font | **New · Checked on staging** | Order and purchase order pages |
| PL4 | Fixes: dark-mode switch showed "☀ is not available on this screen yet"; dark breadcrumb sat in a coloured box | **Fixed** | Catch-all click message skips the switch |
| PL5 | Release test | **New · Unit tested** | `test-premium-shell-v191` |
| PL6 | Older tests updated: menu labels now sit beside an icon (`test-frame-v155`); app.css ceiling in `test-overhaul-wording-v185` moved from 1,085,000 to 1,095,000 bytes for the new shell (about 6 KB; the overall 1,100,000 budget is unchanged) | **Updated** | Both pass |
| PL7 | App release (PR #90) | **Deployed · verified on live** 23 Nov 2026 (Vercel check green; live cache `pool-shed-v1.91.0-premium-r1`; new styles served) | No saves since 20:44; v1.89 clean-up still waiting for a page on the new version |

## Fulfilment tab rebuilt: goods-out notes like Brightpearl · v1.90.0 · branch `fulfilment`

Owner: redo the order's Fulfilment (Print · Pick · Pack · Ship) like Brightpearl; could not see it working once items were in stock and allocated. Finding: the tab showed four totals and an empty notes box; its "Open fulfilment" button only said "Tick one or more product lines first" (no lines to tick on that tab); the Fulfil button opened a pop-up with nothing ticked and columns running off the side, and notes were then worked on a separate page.

| # | Change | Status | Evidence |
|---|---|---|---|
| FT1 | Fulfilment tab: every item with ordered, allocated, on notes, shipped and a plain status; Allocate per line when free stock exists; "Order from supplier" when there is none; custom and delivery lines shown as "No stock needed" | **New · Tested in a real browser on staging** | Test order with stock for two items: statuses Allocated: ready, No free stock, No stock needed |
| FT2 | "Create goods-out note (N units)" puts everything allocated on one note; "Choose quantities" keeps the part-shipment chooser; the order's Fulfil button does the same and opens the tab | **New · Tested on staging** | GN created with the 3 allocated units; lines show "On goods-out note" |
| FT3 | Goods-out note cards: Printed → Picked → Packed → Shipped, next step as a button (Print picking list / Mark picked / Mark packed / Ship…), undo picked or packed, print again, cancel an unshipped note, open the full note | **New · Tested on staging** | Picked, packed, shipped by "Our van": steps all done, shelf 5→3 and 4→3, order Part Shipped; staging put back |
| FT4 | Ship asks how it is going (collecting, our van, courier, post) with optional courier and tracking, then uses the existing shipping rules | **New · Tested on staging** | Shipped note reads "Shipped … by aaron · Our van" |
| FT5 | Release test | **New · Unit tested** | `test-fulfilment-tab-v190` |
| FT6 | App release (PR #89) | **Deployed · verified on live** 23 Nov 2026 (Vercel check green; live cache `pool-shed-v1.90.0-fulfilment-r1`; `fulfilment-tab.js` served and loaded by the page) | No saves since 20:44 (before the release); v1.89 clean-up still waiting for a page on the new version |
| — | Clean-up check from v1.89 (custom and delivery allocations) | Pending | Waiting for a page running v1.89 or later to load on live |

## Stock connected to sales: ship when invoiced · v1.89.0 · branch `stock-flow`

Owner: make sure stock allocation is the best process and all connected; custom orders should not hold an allocation. Owner chose "ship when invoiced" for normal phone and counter orders. Audit of live data (read only): no stock reserved on any order, none of the 134 units on invoiced or ready-to-invoice orders recorded as shipped, invoicing did not take stock off, all 108 custom and delivery lines marked "allocated" for their full quantity, 17 units of stock recorded in total.

| # | Change | Status | Evidence |
|---|---|---|---|
| SF1 | Invoicing (local and ledger) ships what has not shipped: stock off the shelf from free stock after releasing the order's own reservation, never quarantine, receiving or returns hold; a locked shipped goods note kept for returns and credits; open pick notes replaced; shortfall shipped and noted on the order | **New · Tested in a real browser on staging** | Test stock of 5, 2 sold and reserved, invoiced: shelf 3, nothing reserved, goods note shipped, order Completed; lines with no shelf stock noted; staging put back |
| SF2 | Non-stock lines (custom, delivery, not stock-controlled) hold no allocation; existing ones cleared automatically on first load (one save) | **Fixed · Tested on staging** | 112 non-stock lines on staging cleared; allocating one holds nothing |
| SF3 | Stock reserved as soon as an item is added or its quantity raised, when free stock exists; order status not changed | **New · Tested on staging** | Added 2: reserved 2, status stayed Needs Review |
| SF4 | A cancelled or completed order gives its reserved stock back (any route to Cancelled) | **Fixed · Tested on staging** | Cancelled: line and shelf reservation back to 0 |
| SF5 | Order progress and "all shipped" count stock lines only, so orders with a custom line or delivery charge can reach Shipped and Completed | **Fixed · Tested on staging** | Test order with a delivery line reached Completed |
| SF6 | Order bar: "Or invoice now: the goods ship with it" beside Allocate / Pick, pack and ship | **New · Tested on staging** | Link shown on an unallocated order |
| SF7 | Release test | **New · Unit tested** | `test-stock-flow-v189` |
| SF8 | App release (PR #88) | **Deployed · verified on live** 23 Nov 2026 (Vercel check green; live cache `pool-shed-v1.89.0-stockflow-r1`; `stock-flow.js` served and loaded by the page) | Data unchanged at release (last save 19:46, before it). The one-time clear of the 108 custom and delivery line allocations runs when staff next open the app; to be confirmed |
| — | Not in this release: recording which shelf each reservation came from (one warehouse bin in use today); opening stock import | Proposed | Needs real stock counts first |

## Favourite products and Quick add under the search · v1.88.0 · branch `favourites`

Owner: on a sales order's product catalogue panel, add star favourites that come top of the search, and move Quick add from the top of the order (clunky there) to the search.

| # | Change | Status | Evidence |
|---|---|---|---|
| FV1 | Star on every search result; starred products come first when they match (an exact SKU or barcode match stays first); clicking into the empty search lists favourites. Stored on the product (`salesFavourite`), so the whole team shares one list | **New · Tested in a real browser on staging** | Starred a product: it moved to the top with a filled star and a confirmation; empty search showed "★ Favourites"; star removed afterwards |
| FV2 | Quick add moved under the product search: favourites first, then the most often sold, with the SKU shown where two names match; removed from the order header and the hidden "Try:" row | **Tested in a real browser on staging** | A favourite button added one line to a test order; line removed afterwards |
| FV3 | Results list anchored under the search box (an older script placed it against the window, so the page frame pushed it off to the right) | **Fixed · Tested in a real browser on staging** | List now starts at the search box's left edge, stars visible |
| FV4 | Release test | **New · Unit tested** | `test-favourites-v188` (ranking: favourites first, exact SKU still first, empty search lists favourites) |
| FV5 | App release (PR #87) | **Deployed · verified on live** 23 Nov 2026 (Vercel check green; live cache `pool-shed-v1.88.0-favourites-r1`; new search file served) | Last save before the release was normal staff use (19:46, release live 20:04); no product starred yet |

## A tidier customer box on sales orders · v1.87.0 · branch `customer-box`

Owner feedback on v1.86 (screenshot): the customer box on a sales order did not look user friendly. The picker had been built for a wide page and was now inside the small customer card: a repeated "Customer" heading, a squashed search field with a misleading "⌘K" badge, a "currently linked" line repeating the card, and a results list clipped by the card.

| # | Change | Status | Evidence |
|---|---|---|---|
| CB1 | One search line ("Change customer…" and "+ New customer") under the customer's name; repeated heading, badge and linked line removed, with their unused styles | **Fixed · Tested in a real browser on staging** | Screenshot of SO card; no old parts in the page |
| CB2 | Results drop down over the page (the card was clipping them) and are wide enough to read; plainer wording; Esc closes | **Fixed · Tested in a real browser on staging** | Typing "th" listed 3 customers over the order lines; a nonsense name showed "No customer found" with "+ Add customer" |
| CB3 | Release test | **New · Unit tested** | `test-customer-box-v187` |
| CB4 | App release (PR #86) | **Deployed · verified on live** 23 Nov 2026 (Vercel check green; live cache `pool-shed-v1.87.0-customerbox-r1`; new picker file served) | Data unchanged |
| QA5 | v1.86 app release (PR #85) | **Deployed** 23 Nov 2026 | Merged; this release follows it |

## Add a customer or supplier from the order · v1.86.0 · branch `quick-add`

Owner: improve adding the customer and supplier when setting up a sales order or purchase order. Finding: a search-as-you-type customer picker with "+ Add customer", a short side panel and a duplicate check already existed, but had silently stopped appearing when the order's customer card was redesigned (it looked for the old card's markup), so orders showed a plain list; purchase orders had a plain supplier list with no way to add one.

| # | Change | Status | Evidence |
|---|---|---|---|
| QA1 | Sales order customer card uses the search picker again (and it is wired whenever it appears, as the new page no longer calls the old set-up step) | **Fixed · Tested in a real browser on staging** | Typing a surname listed the matching customer; an unknown name showed "+ Add customer" |
| QA2 | "+ Add customer" side panel: name pre-filled, duplicate warning on email or phone with "use this customer", created and attached to the order with its delivery address; price list follows the customer type | **Tested in a real browser on staging** | New test customer created and attached to a new order with the address entered; an order linked to another customer's project correctly kept its customer; test order and customer removed |
| QA3 | Purchase order supplier list ends with "+ New supplier…": short in-app form (name, orders email, phone, contact, account number, payment terms, lead time), duplicate check on name, email or account number, created like the full supplier form and put on the order | **New · Tested in a real browser on staging** | Existing name caught; new supplier created with Net 14 and 5 days and put on PO-1052; put back and removed afterwards |
| QA4 | Release test | **New · Unit tested** | `test-quick-add-v186` |

## Overhaul phase 5: wording and style trim · v1.85.0 · branch `overhaul-5`

| # | Change | Status | Evidence |
|---|---|---|---|
| OW1 | Plain English: every menu page crawled on staging for jargon (command, operational, governance, authority, canonical, KPI, controlled…); 67 visible phrases replaced where the exact phrase appears in the code (labels and descriptions only; internal identifiers untouched); typographic apostrophes inside quoted strings | **New · Tested in a real browser on staging** | 74 occurrences across 15 files; every changed file passes a syntax check; `test-overhaul-wording-v185` stops the phrases coming back |
| OW2 | Style trim: 735 declarations removed (about 20 KB) that a later rule for exactly the same selector, in the same media context, always overrode (never relying on a value some browsers might not understand); app.css 1,103,884 → 1,076,749 bytes; budget back to 1,100,000 | **New · Tested in a real browser on staging** | Every menu page in light and dark mode plus a sales order, purchase order, product, project and the quote editor compared element by element, old stylesheet against new |
| OW3 | Tests that checked old wording or the always-overridden lines updated to the wording and values that apply (project table scrolls at 1,060px; order lines at 1,440px) | **Changed** | `test-analytics-command-workspace-v117`, `test-fulfilment-command-workspace-v113`, `test-production-readiness-workspace-v120`, `test-supplier-command-workspace-v115`, `test-dashboard-data-fit`, `test-sales-order-quantity-layout-v158` |
| OW4 | Release log for v1.84 (PR #83) | **Deployed · verified on live** | Live cache `pool-shed-v1.84.0-overhaul4-r1`; data unchanged |
| OW5 | App release (PR #84) | **Deployed · verified on live** 23 Nov 2026 (Vercel check green; live cache `pool-shed-v1.85.0-overhaul5-r1`) | Data unchanged |

## Overhaul phase 4: flows · v1.84.0 · branch `overhaul-4`

Finding: about 55 browser confirm boxes and 30 browser prompts; the daily ones were a reason prompt followed by a second confirm (sales and purchase order line removal, purchase order and payment deletion), three prompts on every My work action, and up to four prompts in a row on supplier returns. The next-step buttons from phases 1 and 3 already guide the order flows; this phase removes the interruptions and adds keyboard use.

| # | Change | Status | Evidence |
|---|---|---|---|
| OF1 | In-app dialog (`ps-dialog.js`): several questions in one box, required answers checked, Enter/Esc, focus kept inside and returned; text escaped | **New · Tested in a real browser on staging** | Snooze showed four choices; Esc cancelled with the task unchanged; an empty "waiting for" was pointed out; found and fixed: the information box (no Cancel button) did not wire Esc |
| OF2 | Sales and purchase order line removal: one dialog (what happens + reason) instead of prompt then confirm | **New · Tested in a real browser on staging** | SO-2067 and PO-1078: dialog shown, cancel left the lines unchanged |
| OF3 | My work: waiting reason and snooze choices in dialogs; Mark done without a note box; approvals in dialogs | **New · Tested in a real browser on staging** | As OF1 |
| OF4 | Supplier returns (authorise, sent back, credit with reference and amount together, correction, cancel) and deleting a purchase order, a customer payment or a supplier payment: one dialog each | **New · Unit tested** | `test-overhaul-flows-v184` |
| OF5 | Keyboard shortcuts (`ps-shortcuts.js`) and a shortcuts sheet (?) ; next-step buttons show "Ctrl+Enter" | **New · Tested in a real browser on staging** | ? showed 13 shortcuts; G then O opened Sales orders; N opened New; Esc closed it; / focused the order search |
| OF6 | Release log for v1.83 (PR #82) | **Deployed · verified on live** | Live cache `pool-shed-v1.83.0-overhaul3-r1`; data unchanged |
| OF7 | App release (PR #83) | **Deployed · verified on live** 23 Nov 2026 (Vercel check green; live cache `pool-shed-v1.84.0-overhaul4-r1`) | Live serves `ps-dialog.js` and `ps-shortcuts.js`; data unchanged |

## Overhaul phase 3: record pages · v1.83.0 · branch `overhaul-3`

Finding: the sales order already had the target pattern (progress line and one next-step button, v1.53); the purchase order had status, health and summary cards but no progress line or next step; line thumbnails existed on both but showed "PB" letters even where a picture existed (purchase orders could not show secure pictures at all); the six record headers each had their own look, the supplier's a dark banner.

| # | Change | Status | Evidence |
|---|---|---|---|
| OR1 | Purchase order progress line and next step (`purchase-order-flow.js`), using the existing status picker, Email / Print, Book delivery and Cost & payments; statuses that do not exist are never set | **New · Tested in a real browser on staging** | PO-1052: Drafted done, Approved current; "Approve order" set Ready to Order and the next step became "Send to supplier"; status put back afterwards |
| OR2 | Line pictures on sales and purchase orders through the shared picture helper (secure pictures included); icon fallback: box, tool for custom lines, van for delivery | **New · Tested in a real browser on staging** | Custom lines on PO-1052 show the tool icon |
| OR3 | One light header card (same border, corners, padding and title size) for sales orders, purchase orders, customers, products, projects and suppliers; supplier banner no longer dark | **New · Tested in a real browser on staging** | All six opened in light and dark mode: no unreadable text (flags were a checker limitation with newer colour formats; inspected by hand) |
| OR4 | Sales order flow bar colours from the palette (it had fixed teal, orange and dark-mode overrides) | **Changed · Unit tested** | `test-overhaul-records-v183` |
| OR5 | Stylesheet budget raised 1,100,000 → 1,150,000 bytes for the overhaul styles; trimming the old compatibility file is planned for phase 5 | **Changed** | `test-css-hygiene-v177` |
| OR6 | Staging only: removed an empty test order (SO-2068) created during earlier staging checks | **Housekeeping** | Live untouched |
| OR7 | Release log for v1.82 (PR #81) | **Deployed · verified on live** | Live cache `pool-shed-v1.82.0-overhaul2-r1`; data unchanged |
| OR8 | App release (PR #82) | **Deployed · verified on live** 23 Nov 2026 (Vercel check green; live cache `pool-shed-v1.83.0-overhaul3-r1`; the deployment took about 7 minutes) | Live serves `purchase-order-flow.js`; data unchanged |

## Overhaul phase 2: lists · v1.82.0 · branch `overhaul-2`

| # | Change | Status | Evidence |
|---|---|---|---|
| OL1 | Product Groups: search (name, code, product, supplier) and 24 groups per page | **New · Tested in a real browser on staging** | 520 groups → 24 shown, 63 buttons instead of 1,550; "chlorine" found 25 groups and kept the cursor in the box; opens in 30 ms |
| OL2 | Catalogue Health and Imports: the two product-screen overrides built the full grouped list of all products (with stock, 20,517 stock lookups) on every visit and threw it away; now only built when it is the page shown | **Fixed · Tested in a real browser on staging** | Health 2,242 ms → 79 ms; Imports 1,838 ms → 38 ms; Catalogue, Pricing and Products unchanged |
| OL3 | Catalogue Health: 100 issues at a time with "Show the next 100"; its search, issue filter and inline Save were never wired by the override that draws it; now wired | **Fixed · Tested in a real browser on staging** | "Showing 100 of 754 issues"; searching "chlorine" → 30 issues (before: search did nothing) |
| OL4 | My work: one compact row per task (priority, title, one-line summary, due and age, Open, Mark done, "…" for Claim/Start/Mark as waiting/Snooze); the old card styles removed | **New · Tested in a real browser on staging** | 24 rows; the "…" menu opens with the four actions |
| OL5 | One-off tidy of the "refreshed" history entries left by the v1.81-fixed My work bug (keeps every real event and each task's latest refresh); saved with the next real change | **New · Unit tested** | Staging: 943 of 1,008 history entries were "refreshed"; `test-overhaul-lists-v182` |
| OL6 | Initials avatars beside customers (sales orders) and suppliers (purchase orders); row Delete buttons plain red text | **New · Tested in a real browser on staging** | 12 and 26 avatars; PO table columns still line up (10/10) |
| OL7 | Release test | **New · Unit tested** | `test-overhaul-lists-v182` |
| OL8 | Release log for v1.81 (PR #80) | **Deployed · verified on live** | Live cache `pool-shed-v1.81.0-overhaul1-r1`; data unchanged |
| OL9 | App release (PR #81) | **Deployed · verified on live** 23 Nov 2026 (Vercel check green; live cache `pool-shed-v1.82.0-overhaul2-r1`) | Live serves the lazy product list; data unchanged |

## Overhaul phase 1: foundations and Home · v1.81.0 · branch `overhaul-1`

Owner: audit every page and process; the look is odd from mixed authors, pages carry a lot of information yet look bare; overhaul it. Audit (118 menu pages on staging): text under 11px on 74 pages (4,728 pieces), 38 buttons per page on average, Core stock 101 coloured buttons, My work six buttons per task, Home showing the same to-dos twice with two greetings and a dark band, Product Groups drawing 1,550 buttons, capital "eyebrow" labels and jargon, and one serious bug (product pages stuck on Imports). Plan agreed: five phases (foundations and Home; lists; record pages; processes; wording), each with a richer look (icons, figures with a direction, grouped cards, status timelines, pictures).

| # | Change | Status | Evidence |
|---|---|---|---|
| OV1 | Fixed: product pages stuck on the import screen after visiting Imports (mode now cleared when leaving Imports or Catalogue Health) | **Fixed · Tested in a real browser on staging** | Before: Products, Core stock and Catalogue all showed "Import Product Catalogue" after Imports. After: Core stock shows Core stock |
| OV2 | Fixed: My work saved every minute and added a history entry to every open task each scan; unchanged tasks are now left alone and a scan saves once only if a task changed | **Fixed · Unit tested** | Action authority and My work tests pass |
| OV3 | Text floor 12px: design tokens (micro 10→12, label 11→12), every px, rem and em size below 12px (base 14px) raised | **New · Tested in a real browser on staging** | All 109 menu pages compared with the old and new stylesheet on the same page: text under 12px 6,692 → 0; nothing wider, nothing newly cut off |
| OV4 | One coloured main button per page: buttons in table rows, list items and cards use the plain style (new look only); capital labels become quiet sentence-case labels | **New · Tested in a real browser on staging** | Coloured buttons 290 → 59 across the pages (at most 2–3 per page) |
| OV5 | Icon set (`ps-icons.js`) and the new Home: greeting, three figures with a direction, To do with icons and one button each, Recent; old dark band and duplicate side cards hidden with the new look | **New · Tested in a real browser on staging** | Home showed 6 to-dos with singular wording ("1 core stock line to reorder"); dark mode: no unreadable text on Home, My work, Purchase orders |
| OV6 | Colours from the palette in Core stock (its figures were hard to read in dark mode), Contracts, Monthly pack, Profit, Vans, Van stock, Web orders and the customer email prompt; number plate and signature pads keep their fixed colours on purpose | **Fixed · Checked on staging** | Core stock figures readable in dark mode |
| OV7 | Tests that pinned the old Home and wording updated; standalone stylesheet copies re-synced; release test | **Changed** | `test-frame-v155`; new `test-overhaul-foundations-v181` |
| OV8 | Release log for v1.80 (PR #79) | **Deployed · verified on live** | Live cache `pool-shed-v1.80.0-remind-r1`; data unchanged |
| OV9 | App release (PR #80) | **Deployed · verified on live** 22 Nov 2026 (Vercel check green; live cache `pool-shed-v1.81.0-overhaul1-r1`) | Live serves `ps-icons.js` and the new Home; data unchanged |

## Payment reminders · v1.80.0 · branch `payment-reminders`

Owner: quicker everyday use, third of three. Finding: Credit control showed aged debtors from the ledger with "Record payment", but no list of what to chase or any reminder history. Emails from Pool Shed stay switched off (owner's decision), so reminders open in the user's own email app.

| # | Change | Status | Evidence |
|---|---|---|---|
| PR1 | Chase list on Credit control: overdue invoices oldest first, days late, owed, last chased (stage, date, who), next reminder | **New · Tested in a real browser on staging** | INV-2051 and INV-2049 listed, 1 day late each |
| PR2 | Reminder wording by stage (friendly, second over 14 days or after one, final over 44 days or after two), editable; bank details and reference when set; "Open in my email" (mailto, only with a customer email), "Copy", invoice PDF | **New · Tested in a real browser on staging** | Friendly reminder for INV-2051 addressed to the customer's email with the right amount and dates; the email app was not opened (staging holds copies of real customers) |
| PR3 | "Mark as chased" stores {invoice, stage, date, who, amount} in the workspace (`paymentReminders`); the next reminder steps up | **New · Tested in a real browser on staging** | After marking, the row showed "Friendly reminder 22/11/2026 · aaron" and the next was "Second reminder"; test entry removed |
| PR4 | Late amounts styled (the `si-bad` style was never defined); release test | **New · Unit tested** | `test-payment-reminders-v180` |
| PR5 | Release log for v1.79 (PR #78) recorded | **Deployed · verified on live** | Live cache `pool-shed-v1.79.0-views-r1`; data unchanged |

## Saved list views and bulk export · v1.79.0 · branch `saved-views`

Owner: quicker everyday use, second of three. Finding: Sales › Orders already had bulk actions (status, allocate, fulfil, invoice, delete); purchase orders and the catalogue had none; no list could keep a set of filters. Approach: a view records each list's own filter controls and restores them the way a person would, so the lists themselves are untouched. Bulk status changes on purchase orders were left out on purpose (they drive receiving and stock).

| # | Change | Status | Evidence |
|---|---|---|---|
| SV1 | Views bar on sales orders, purchase orders and the catalogue; team views stored with the workspace (`savedViews`); highlight when the list matches; same name updates; delete asks first; missing filter options skipped | **New · Tested in a real browser on staging** | Sales orders: "Short stock" saved (3 of 12), cleared, re-applied (3 again, highlighted). Purchase orders: "Needs review" saved and highlighted. A view survived a reload and was in the staging database. Test views removed afterwards |
| SV2 | Tick-boxes and "Export selected" (CSV, spreadsheet formulas neutralised) on purchase orders and the catalogue; ticks kept across filter changes | **New · Tested in a real browser on staging** | 2 POs ticked: bar showed "2 purchase orders selected"; export rows matched (PO-1052 £215.56 net); 100 catalogue rows got tick-boxes |
| SV3 | Release test | **New · Unit tested** | `test-saved-views-v179` |
| SV4 | App release (PR #78) | **Deployed · verified on live** 22 Nov 2026 (Vercel check green; live cache `pool-shed-v1.79.0-views-r1`) | Live serves `saved-views.js`; data unchanged |

## Jump to anything · v1.78.0 · branch `jump-to`

Owner: quicker everyday use. First of three (jump to anything, saved views and bulk actions, payment reminders). Finding: the top search already found orders, POs, products, customers, projects, stock locations, delivery notes and suppliers, and Ctrl+K only focused it; it did not cover pages, quotes or "new" actions.

| # | Change | Status | Evidence |
|---|---|---|---|
| JT1 | Ctrl/Command+K box (and "Jump to…" in the menu): pages from the menu (only those the role can open), records from the existing search plus quotes, "New …" actions; exact reference first, then people, quotes, projects, orders, POs, products; at most 5 per kind; old one-off products left out; last 8 opened shown when empty | **New · Tested in a real browser on staging** | "invoices" found the page; "SO-2063" + Enter opened that order; "thorp" listed the customer, quote Q-2026-0002 (Enter opened it in the editor), project and orders; "new quote" offered the action; search took about 1 ms per keystroke |
| JT2 | Release test | **New · Unit tested** | `test-jump-to-v178` |
| JT3 | App release (PR #77) | **Deployed · verified on live** 22 Nov 2026 (Vercel check green; live cache `pool-shed-v1.78.0-jump-r1`) | Live serves `jump-to.js`; data unchanged |

## Old styles removed · v1.77.0 · branch `css-cleanup`

Owner: remove the old styles now the new look is everywhere. Finding: fixed colours were already almost gone (22 outside the palette); the problem was size and duplication: app.css 1.19 MB, of which the design kit repeated a 260-character list of screen ids 220 times.

| # | Change | Status | Evidence |
|---|---|---|---|
| CS1 | Removed 391 rules (and trimmed 80 selector lists) whose class or id appears nowhere in the app's code; classes built from a prefix ("pill-"+tone) are kept | **New · Tested in a real browser on staging** | Every menu page (109) in light and dark, plus a sales order, purchase order, customer, product and the quote editor: the computed style of every visible element compared with the old and new stylesheet on the same page. All identical (one Home reading caught a colour fade; identical once settled) |
| CS2 | Design kit rules use `.ps-kit-scope:not(#ps-kit-none)` instead of the list of 17 screen ids: same strength in the cascade; only the menu code marks a screen | **New · Tested in a real browser on staging** | Same comparison as CS1. Kit file 105 KB → 43 KB; app.css 1,194,756 → 1,081,798 bytes |
| CS3 | Last fixed colours moved to the palette (save-status dots, supplier banner, super-admin badge with a new --color-special in light and dark); status borders darken with "black" | **New · Checked on staging** | Supplier profile banner unchanged in light; follows dark mode |
| CS4 | Build check `test-css-hygiene-v177`: fails on rules for unused classes, fixed colours outside 00-color-tokens.css, app.css over 1,100,000 bytes, or the long kit selector | **New · Unit tested** | Tried with a dummy rule `.never-used-class-xyz{color:#123456}`: both problems reported, build stopped |
| CS5 | Look tests updated for the short kit selector | **Changed** | `test-look-sales-v170`, `test-look-all-v176` |
| CS6 | Older tests that named rules for classes no longer used now check those rules only while the app still uses the class; the runtime check no longer requires `.ci-search-backdrop` (element no longer created); the two standalone copies (`quote-studio.css`, `finance-command.css`) re-synced with their modules | **Changed** | `test-project-workspace-v143`, `test-cross-page-uniformity`, `test-project-360-visual-guard-v110`, `test-supplier-command-visual-v115`, `test-sales-order-detail-v162`, `validate-runtime`. Every test in the repo compared with main: no new failures |
| CS7 | Found by the contrast test: the supplier banner's main button would have been dark on dark in dark mode after the colour swap; now light text-colour background in both themes | **Fixed before release** | `test-theme-semantic-contrast-v124` passes |
| CS8 | App release (PR #76) | **Deployed · verified on live** 22 Nov 2026 (Vercel check green; live cache `pool-shed-v1.77.0-css-r1`) | Live app.css 1,081,788 bytes with the short kit selector; data unchanged |

## The new look everywhere · v1.76.0 · branch `look-rest`

Owner: roll the look out to the remaining areas. Approach: switch every area on, then check every menu page against the old look on staging and fix what got worse.

| # | Change | Status | Evidence |
|---|---|---|---|
| LK1 | Design kit on every area (17 screens); engineer and barcode screens and the quote editor excluded | **New · Tested in a real browser on staging** | All 100 menu pages opened with the look on and off and compared for overflow and unreadable text; 3 flagged: the customer record (a reading taken mid-draw; readable on inspection) and Stock › Imports / Catalogue Health (13px wider) |
| LK2 | Underlined tabs on purchase order, supplier, project, product and customer records | **New · Tested in a real browser on staging** | Purchase order and customer tabs: open tab in the brand colour, others plain |
| LK3 | Stock › Imports history column fits its cards (an old overflow) | **New · Tested in a real browser on staging** | Imports and Catalogue Health overflow 0 (was 41 before the look, 54 with it) |
| LK4 | Dark mode | **Tested in a real browser on staging** | Invoices, Company settings, Stock levels, Today's work, Reports overview, Vans and Projects: no unreadable text |
| LK5 | Two pilot tests that pinned "not converted yet" updated | **Changed** | `test-look-pilot-v169`, `test-look-sales-v170`; new `test-look-all-v176` |
| LK6 | App release (PR #75) | **Deployed · verified on live** 22 Nov 2026 (Vercel check green; live cache `pool-shed-v1.76.0-look-r1`) | Live serves the kit on every area and the Imports fix; data unchanged |

## Quote Studio custom HTML · v1.75.0 · branch `quote-html`

Release E, the last of four. Owner: HTML blocks plus a full HTML page, scripts removed, Pool Shed filling in price, choices and Accept.

| # | Change | Status | Evidence |
|---|---|---|---|
| HT1 | Shared cleaner (`quote-html-safe.js`): allow-list of content tags; scripts, frames, forms, buttons, SVG and similar dropped with their content; no on… handlers, data- attributes or ids starting pc/ps/be/qs; links and pictures https only (plus mailto/tel and inline images); risky CSS removed; new-tab links get noopener | **New · Tested in a real browser on staging** | A payload with script, onclick, onerror, javascript: links, iframe, form, svg, @import and a clashing id came out with all of them removed and the safe parts kept (18 checks) |
| HT2 | Custom HTML section and Full HTML page (Theme) with word placeholders (inserted as text) and live parts (the page's own HTML); cleaned when published and again when shown; older published versions unaffected; accept button added if left out | **New · Tested in a real browser on staging** | On Q-2026-0002: an HTML section showed the customer's name and total, with its script and onclick gone; a full page with a style block and {{pool_specs}} showed 2 live choices, and picking one changed {{total}} from £5,100 to £4,794; switched back off afterwards |
| HT3 | Release test | **New · Unit tested** | `test-quote-html-v175` |
| HT4 | App release (PR #74) | **Deployed · verified on live** 22 Nov 2026 (Vercel check green; live cache `pool-shed-v1.75.0-html-r1`) | Live serves `quote-html-safe.js` and the proposal page loads it; data unchanged. Quote Studio releases B to E complete |

## Quote Studio customer experience · v1.74.0 · branch `quote-customer-experience`

Release D of four. Owner: show the bank details, and send a Xero request for the deposit, custom per project. Finding: typed signatures, the separate signing page and questions per option already existed; after accepting, the customer only saw "we will issue the request separately"; the server worked out the accepted deposit as a percentage only, ignoring fixed and full-payment quotes.

| # | Change | Status | Evidence |
|---|---|---|---|
| CX1 | Thank-you page after acceptance: version and signer, deposit due now, bank details and reference, next steps, PDF copy, ask a question; "Accepted" bar on later visits | **New · Tested in a real browser on staging** | Customer page loaded with a mocked accepted answer: deposit £7,830, bank rows and reference Q-2026-0002 shown; banner on the main page |
| CX2 | Server sends the payment details only once accepted (bank details only when sort code and account number are set; never the whole invoice profile); the deposit follows the quote's own rule (percentage, fixed, full or none) from the customer's final choices | **New · Unit tested** | `test-quote-customer-v174` (30% £3,600, 50% £6,000, fixed £2,500, full £12,000, none £0 on £10,000 + VAT; older versions keep their percentage) |
| CX3 | "Save PDF" (printable copy without buttons and bars), "Ask a question" in the bottom bar, larger bottom-bar text, phone layout of the bar | **New · Tested in a real browser on staging** | Phone view in the editor: total and button on their own lines, nothing cut off |
| CX4 | Deposit invoice still raised by staff in one click (v1.71) and sent to Xero once linked; no automatic Xero request on acceptance (needs Xero linked and a server-side invoice function, a database change for later) | **Unchanged · noted** | |
| CX5 | App release (PR #73) | **Deployed · verified on live** 22 Nov 2026 (Vercel check green; live cache `pool-shed-v1.74.0-customer-r1`) | Live serves the thank-you payment view; the quote server refuses an invalid link (404); data unchanged |

## Quote Studio pool specs · v1.73.0 · branch `quote-spec-configurator`

Release C of four. Owner: choice groups per template, each choice with photo, description, price and cost, from the catalogue or typed in, adjustable per quote with a live price; accepted choices flow into the project, sales order and purchasing. Finding: catalogue choices already flowed into the sales order, project materials and draft purchase orders; typed-in choices reached the sales order with a blank product.

| # | Change | Status | Evidence |
|---|---|---|---|
| QS1 | Each choice in the editor: photo, name, description, highlights, badge, price, quantity, cost, live margin (coloured), supplier for typed-in choices, reorder; group shows the starting total | **New · Tested in a real browser on staging** | On Q-2026-0002: highlights showed on the customer card; a choice priced £3,995 and picked by the "customer" made the total £4,794 inc. VAT; the settings panel fits at 1,483 px wide after a fix |
| QS2 | Catalogue search in each group (name, code or supplier code, 8 results, one-off records never offered) adds the product with its details | **New · Tested in a real browser on staging** | "heat pump" returned 8; the first was added with its code and supplier (it has no price in the catalogue, so it came in at £0 as expected) |
| QS3 | "Save as a template" in the editor; "Copy a group from a template" copies a group with fresh ids and its pictures | **New · Tested in a real browser on staging** | Saved a template, copied its group in, then removed both |
| QS4 | Typed-in choices become sales order lines with the CUSTOM code and their own name (v1.71 stand-in); no draft purchase order or material line unless a supplier is named. Same rule in the app and on the server (customer accepting online) | **New · Unit tested** | `test-quote-specs-v173`. Quotes already accepted are unchanged |
| QS5 | App release (PR #72) | **Deployed · verified on live** 22 Nov 2026 (Vercel check green; live cache `pool-shed-v1.73.0-specs-r1`) | Live serves the catalogue search and template group copy; data unchanged |

## Quote Studio brochure editor · v1.72.0 · branch `quote-studio-editor`

Owner: Quote Studio should build a professional brochure quote the way Shopify builds a website, easy to use, with customers choosing their pool specs. This is release B of four (B editor, C pool spec configurator, D customer experience, E HTML). Approach: the editor shows the customer's real proposal page in a frame and edits it in place, so what staff see is exactly what the customer gets. Older published versions keep their fixed section order; only new versions (marked `brochure:1`) follow the list.

| # | Change | Status | Evidence |
|---|---|---|---|
| QE1 | Quotes open on a three-panel editor: sections (drag to reorder, hide, add from a library of 14), the live customer page (desktop, tablet, phone; click any words to change them), and settings for the selected section; theme (style, heading font, brand colour, name); autosave and undo | **New · Tested in a real browser on staging** | On Q-2026-0002: title typed in the panel showed in the page; words typed in the page showed in the panel; a Timeline added, dragged after Investment, saved; a choice priced £4,250 and chosen made the customer total £5,100 inc. VAT; undo reverted the last change; brand colour and font reached the page; no console errors |
| QE2 | Customer page: sections follow the list; new section types (intro letter, gallery, text and picture, timeline, reviews, questions and answers, terms); the hard-coded headings are now editable with the same defaults | **New · Unit tested** | `test-quote-editor-v172`. Published versions before v1.72 render as before |
| QE3 | The customer page may be framed by Pool Shed itself only (X-Frame-Options SAMEORIGIN, frame-ancestors 'self'; was DENY/'none'); edit mode needs a staff preview inside a frame and only answers messages from the same site; settings paths are checked (no constructor/prototype/__proto__) and accepted quotes are read only | **New · Unit tested** | `test-quote-editor-v172` |
| QE4 | Two old tests pinned the old behaviour (no per-quote colour, file version 1.45.1); updated to check that only a checked #rrggbb colour reaches the page and that a version is present | **Changed** | `test-quote-command-v138`, `test-quote-portal-v131` |
| QE5 | App release (PR #71) | **Deployed · verified on live** 22 Nov 2026 (Vercel check green; live cache `pool-shed-v1.72.0-editor-r1`) | Live serves `quote-brochure-editor.js` and the editor styles; `/proposal` sends X-Frame-Options SAMEORIGIN; data unchanged |

## One code for custom items, deposits per quote and project · v1.71.0 · branch `custom-lines`

Owner: custom items should all be one product code, not a product per one-off item; deposits need to be custom per project (50% when the supplier needs it, 30% other times), with a Xero request for the amount. Finding: 26 places find an order line by its product and 67 places show a line by looking up its product, which is why each custom line had its own product record. Rather than rewiring all of them, each custom line keeps a private reference and product() returns a stand-in built from the line (code CUSTOM or SHIPPING). Same result for the owner, far less risk.

| # | Change | Status | Evidence |
|---|---|---|---|
| CI1 | createNonStockProduct no longer adds records; product() returns a stand-in from the line (code CUSTOM / SHIPPING, the line's name, price and cost); the start-up repair step skips one-off ids; old one-off records hidden from Stock levels | **New · Tested in a real browser on staging** | Two custom lines added to SO-2063: the product count stayed at 6,839, both show CUSTOM with their own names, and the server invoice preview named and priced them correctly (£95, £40). Found and fixed on the way: the repair step was recreating "Recovered product" placeholders |
| CI2 | Quote deposit: "Raise deposit invoice" creates a ledger deposit invoice for the quote's own amount (against its sales order, or the project when billed by stage), replacing the old Xero queue that needed a Xero contact | **New · Unit tested** | `test-custom-items-v171` |
| CI3 | Project invoice stage: "or % of the agreed value" fills in the amount and names it "50% deposit" | **New · Unit tested** | Build gate passes. No database change |
| CI4 | App release (v1.69 + v1.70 + v1.71 together, PR #70) | **Deployed · verified on live** 22 Nov 2026 (Vercel check green; live cache `pool-shed-v1.71.0-custom-r1`) | Live serves the design kit (module 68) and the one-off product stand-in; data unchanged |

## Sales on the new look · v1.70.0 · branch `look-sales`

| # | Change | Status | Evidence |
|---|---|---|---|
| LS1 | Whole Sales area on the kit (orders list and order page, quotes list, contracts, web orders, returns); kit rules anchored to screen ids so they outrank the older class rules | **New · Tested in a real browser on staging** | Order SO-2063 shown with the record layout. On a 1,512 px screen the cards sit in a row and the lines table fits with nothing clipped (forced minimum widths cleared). On 1,680 px and up the cards move to a right-hand column |
| LS2 | Order page: duplicate Invoice button gone; progress current step in the brand colour; underline tabs; compact "+" add row; commercial check card hidden | **New · Tested in a real browser on staging** | Before and after screenshots |
| LS3 | Quotes list inside the app (menu and title kept; Quote Studio's back button, tab row and banner hidden, its buttons kept); quote editor untouched and full-screen | **New · Tested in a real browser on staging** | Editor opened full-screen with its own styles (kit rules exclude `.qs-studio-root`) |
| LS5 | Order value bottom right like an invoice (Net, VAT, Total inc VAT, Paid, Balance due, then Take / Record payment), catalogue search to its left; stacks on narrow screens | **New · Tested in a real browser on staging** | Screenshot of SO-2063 |
| LS4 | One-line description per Sales page instead of the section's old subtitle | **New** | `test-look-sales-v170`; pilot test updated (order pages now included, PO pages not yet); build gate passes. No database change |

## Look pilot · v1.69.0 · branch `look-pilot`

Audit: 3,057 `!important` overrides, 93 hard-coded colours, 112 corner styles, 181 text sizes, 29 button and 26 badge designs, 14 add-ons with their own styles. The pilot proves one kit on three pages before any rollout.

| # | Change | Status | Evidence |
|---|---|---|---|
| L1 | Design kit `system/68-pool-shed-kit.css` (loaded last), built on the existing tokens (`--color-*`, `--ps-*`); no new hard-coded colours | **New · Tested in a real browser on staging** | Orders, Purchase orders and Products: banners gone, figure cards unified (Products' dark strip and Purchasing's blue band became white cards), round filters, compact table buttons, status colours from Settings kept, Delete red, name links plain. Dark theme correct after moving the kit's names off `:root` (the app sets the theme on `<body>`) |
| L2 | Kit only on those three list pages; "New look: on/off" switch in the menu | **New · Tested** | `test-look-pilot-v169` (scoping, switch, no hex colours, kit last); build gate passes. No database change |

## Speed · v1.68.0 · branch `speed`

Audit on staging (owner: "I need everything a lot faster"): most pages redrew in 0.1–0.25 s, but Reorder list took 6.3 s, Reports 1.1–2.5 s, Products 2.1 s, Stock levels up to 2.6 s, Suppliers up to 3.4 s and My work 0.7 s. The cause, measured function by function, was full-list searches for every product: the app's product lookup, supplier prices (6,800 × 6,800), and the supplier price check that runs three times per draw. My work also rescanned and saved on every redraw.

| # | Change | Status | Evidence |
|---|---|---|---|
| S1 | Lookups built once per screen draw (product engine: supplier offers, inbound, demand, restock rules, the full reorder list; Reports, supplier and inventory engines: product and customer lookups), reset at the start of every draw and after the task; the app's product lookup indexed, falling back to a full search; supplier price check uses a set | **New · Tested in a real browser on staging** | Every page in the menu redraws in at most 0.57 s (median 0.15 s). Reorder list 6.3 → 0.2 s, Products 2.1 → 0.2 s, Suppliers → under 0.2 s, Reports 2.5 → about 0.55 s. Same figures as before (needs ordering 1 / £391.23, catalogue issues 6878, 21 units suggested) |
| S2 | Stock levels: 100 at a time, products holding stock first; Movements lookups indexed | **New · Tested in a real browser on staging** | "Showing 1–100 of 6,839 (16 holding stock, listed first)"; page 2 works; 2.6 → 0.2 s |
| S3 | My work rescans its sources at most once a minute (it rescanned and saved on every redraw); "… opened." message removed from menu clicks | **New · Tested** | My work 0.7 → 0.15 s |
| S4 | Tests | **New** | `test-speed-v168` (same answers with the lookups; 3,000 products in well under a second; reset picks up changes; source guards); existing engine tests pass; build gate passes. `test-supplier-command-engine-v115` (not in the gate) already failed before this change. No database change |
| S5 | App release | **Deployed · verified on live** 22 Nov 2026 (Vercel check green; live cache `pool-shed-v1.68.0-speed-r1`) | Live serves the faster engines; data unchanged |

Not in this release: loading rarely used parts only when first opened (82 scripts, 3.4 MB load on every visit), and the CSV import loops that look products up by SKU row by row.

## Faster Catalogue page · v1.67.0 · branch `catalogue-speed`

| # | Change | Status | Evidence |
|---|---|---|---|
| K1 | Catalogue draws 100 products at a time (it drew all ~6,800, about 10 s on staging); Previous / Next with "Showing x–y of n"; search, filters and sort still cover every product and go back to page 1 | **New · Tested in a real browser on staging** | Draws 100 of 6,662 rows; opening Catalogue from Home went from about 10 s to about 2 s; redraws and page changes 0.15–0.75 s; search "chlorine" found 215 across the whole catalogue, and clearing it brought all 6,662 back. `test-catalogue-paging-v167`; existing Product Hub tests pass; build gate passes. No database change |
| K2 | App release | **Deployed · verified on live** 22 Nov 2026 (live cache `pool-shed-v1.67.0-catalogue-r1`) | The first deploy attempt failed: the pager styles were in the generated app.css, which the CSS build overwrites. They were moved to `system/46-product-hub-command.css` and both checks passed. Live serves the pager code and styles; data unchanged |

## Navigation and page tidy-up · v1.66.0 · branch `navigation`

Owner: the navigation, the flow and the placement of tabs and buttons were not good. Audit on staging: 17 sections and about 100 pages; 8 things listed in two places (suppliers, counts, transfers, vans, invoices, credits, reorder list, approvals); three different kinds of menu (side menu, Accounts' 18 in-page buttons, Reports' 13-tab row); old internal names as page titles ("Inventory Tracker", "Data Insights", "Finance Command"); titles repeated in page banners; "Back to Dashboard" everywhere.

| # | Change | Status | Evidence |
|---|---|---|---|
| N1 | Side menu: 11 areas with at most 7 pages each, every page in one place, the rest under each area's "More"; sections added later still show; the menu follows each person's permissions; "Classic menu" kept | **New · Tested in a real browser on staging** | Every main page opened from the menu with the right title and highlight, mostly in about 0.6 s. "Reorder list" highlights Purchasing (it opens the stock replenishment screen). "Catalogue" (draws all 6,800 products, about 10 s) moved under More. Classic switch works both ways |
| N2 | One title per page ("Area › Page"); Back to Dashboard, repeated banner titles, Accounts' button block, the Reports and Quote Studio tab rows hidden; van reminder banner on Home only; Orders list without the duplicate count boxes | **New · Tested in a real browser on staging** | Accounts home: one title, and work starts at the top. Orders: the list starts about 100 px higher. No console errors |
| N3 | "+ New" at the top of the menu: sales order, quote, customer, purchase order, product, contract, project | **New · Tested in a real browser on staging** | Contract opened the new contract form; the quote and product start buttons and the order functions were found |
| N4 | Tests | **New** | `test-navigation-v166` (every existing page reachable, each listed once, at most 7 per area, aliases, + New, tidy-up rules); `test-frame-v155` updated for the new menu. Build gate passes. No database change |
| N5 | App release | **Deployed · verified on live** 21 Nov 2026 (Vercel check green; live cache `pool-shed-v1.66.0-nav-r1`) | Live site serves the new menu (`back-office-frame.js` v1.66.0); data unchanged |

## Ready for the web shop (any platform) · v1.65.0 · branch `webshop-ready`

Owner: the website is not built yet, so everything is ready to connect whichever platform is chosen. It starts switched off.

| # | Change | Status | Evidence |
|---|---|---|---|
| W1 | Migration 035: shop settings (secret never readable by staff), web orders received once, dispatch outbox, stock feed (sell-online products, warehouse stock less allocations) | **New · Proven on staging (rolled back), then applied on staging** | `scripts/ops/test-035-web-shop.sql`, 18 checks: starts off; can't switch on without a secret; short secret refused; secret never returned; Sales can't open settings but can list orders; Warehouse can't; same order twice makes one row (payment updated); no lines refused; ignore needs a reason; no double import; can't ignore an imported order; outbox only for web orders; test order; stock feed counts warehouse stock less allocations and leaves vans out; receive and stock functions are server-only |
| W2 | Server (`api/media.js`, no new function): `shop-order` (Shopify and WooCommerce webhooks, or any site signing with the secret) and `shop-stock` (Bearer secret); refused while switched off | **New · Unit tested** | `test-web-shop-v165`: signatures (right, wrong, body changed, unsigned, no secret); Shopify with VAT included, a discount and delivery; WooCommerce; generic. Prices before VAT per line after discounts |
| W3 | Sales → Web Orders (customer matched by email or created, SKUs checked, custom lines only when ticked, delivery line, payment if paid, one click or all ready); Settings → Web Shop (switch, platform, secret, the two addresses, test order, sell-online marking, catalogue check, outbox); dispatch updates queued on ship, part ship and collection | **New · Tested in a real browser on staging** | Test order sent from Settings, then created as SO-2067 for a new customer: 2 stock lines, delivery and payment £195.36. The server priced it at £162.80 before VAT, matching the web order |
| W4 | App and database release | **Deployed · verified on live** 21 Nov 2026 (035 applied after a schema backup; rolled-back live checks 18/18; Vercel check green; live cache `pool-shed-v1.65.0-webshop-r1`) | Live: the order and stock addresses both answer 503 "switched off" (nothing stored, 0 shop orders); data unchanged; switched off until the owner turns it on |

## Monthly management pack · v1.64.0 · branch `monthly-pack`

Finding: Reports already had a "Monthly Management Pack" card, but it only exported the report builder's current view. The new pack is a real page; the card now opens it.

| # | Change | Status | Evidence |
|---|---|---|---|
| M1 | Reports → Monthly Pack: any of the last 13 months. Sales and profit from delivered or invoiced orders, against last month and the same month last year, with a six-month trend. Best customers and best sellers. "Worth a look" list. Money from the ledger (finance roles only) plus what is owed from before the ledger. Stock value at average cost by place (each van listed). Purchasing, quotes, projects and contracts. Print or save as PDF (A4 print layout); CSV | **New · Tested in a real browser on staging** | Staging October 2026 drew in full: 13 orders, 47.0% margin, best customers and sellers, ledger money with the largest balances, and "worth a look" flagged 3 orders missing a cost, 1 core line to reorder and 1 low-margin project. Stock showed £0, which is correct for staging, where all positive stock rows are custom charges (not stock) |
| M2 | Tests | **New** | `test-monthly-pack-v164`: month maths and the default month, comparisons, stock by place (vans, negative bins ignored, no-cost lines counted), purchasing (drafts and cancelled excluded), quotes, contracts, ledger money (invoices less credits, receipts, aged buckets, overdue bills), money shown to finance roles only. Analytics tests still pass; build gate passes. No database change |
| M3 | App release | **Deployed · verified on live** 21 Nov 2026 (Vercel check green; live cache `pool-shed-v1.64.0-pack-r1`) | Live site serves `monthly-pack.js` at v1.64.0 with Reports → Monthly Pack; data unchanged since the v1.63 check |

## Contracts · recurring maintenance and repeat orders · v1.63.0 · branch `contracts`

Finding: Sales → Subscriptions already existed (repeat orders), but it only repeated stock products, so service lines were dropped. It counted in days rather than calendar months and created one order at a time. Live has none, so the same records are upgraded in place. Owner decisions: billing is per contract (fixed fee or per visit); due contracts are listed and created with one click, never automatically.

| # | Change | Status | Evidence |
|---|---|---|---|
| C1 | Sales → Contracts (old menu name still opens it): maintenance (fixed fee in advance or arrears, or per visit) or repeat order; service and product lines at the agreed price (customer discount not applied); weekly to yearly on the calendar; start, end, renewal, site and PO | **New · Tested in a real browser on staging** | Contract saved for a staging customer with a 5% discount; listed as due today; "Create 1 order" made an order straight to Invoice Ready with the period on the line; the server's invoice preview showed the full contract price with no discount |
| C2 | One click for everything due; the same period is never created twice; contracts stop after their end date; pause, resume, end; renewals in 60 days with a price change; monthly and yearly value; Home tile "contracts due" | **New · Unit tested** | `test-contracts-v163`: month-end and leap-year dates, arrears labels, older day-based subscriptions still create orders, a second order for the same period is refused, an ended contract creates nothing, a 5% renewal moves the line and its charge product; nothing runs on a timer. Build gate passes. No database change |
| C3 | App release | **Deployed · verified on live** 21 Nov 2026 (Vercel check green; live cache `pool-shed-v1.63.0-contracts-r1`) | Live site serves `contracts.js` at v1.63.0 with Sales → Contracts. Data fingerprint changed once since v1.62: on 21 Nov at 20:08 the owner's session (the post-020 live check) saved the 9 purchase-order status settings with `remindDays: 0` added (the v1.55 "no reminder" default). No other records changed; earlier values are in `ps_record_history` |

## Phase 3.4 finish · every read through the role rules (020 + 034) · v1.62.0 · branch `close-direct-reads`

Finding (live, read-only): besides the raw workspace table that 020 closes, 41 tables and views from the first design (products, sales_orders, purchase_orders, suppliers, quotes, stock and more) were open to any signed-in user to read and change, and 8 of them to anonymous visitors. Pool Shed has never used them. They are empty apart from a few setting and log rows, and no app or server code touches them. One app feature still read the raw table: the iPad Pool Audit handover check.

| # | Change | Status | Evidence |
|---|---|---|---|
| L1 | Migration 034: `ps_record_get` (one record, same role rules as the app load); first-design tables closed to signed-in and anonymous users, nothing dropped; exact rollback recorded from live grants (`034-rollback.sql`) | **New · Proven on staging (rolled back), then applied on staging** | `scripts/ops/test-034-lock-direct-access.sql`: Admin product has cost; Warehouse same product without cost; Engineer refused an unassigned job; no user refused; old products read and sales_orders write refused; raw workspace refused; change stamp, user profiles and the app load still work; anonymous view refused |
| L2 | App: the Pool Audit handover check reads the audit through `ps_record_get` | **New · Tested in a real browser on staging** (020 + 034 on) | Staging loaded normally with raw reads refused. Handover passed for both audits without photos; audits with photos stopped only at the server photo check, which has no local `/api`. `test-commercial-audits-v146` updated, new `test-locked-reads-v162`, build gate passes |
| L3 | 020 on live | **Deployed · verified on live** 21 Nov 2026, after the v1.62 app was live | Staff can no longer read the raw workspace data; the change stamp is still readable; the app load works. Azzy and server code are unaffected: Azzy uses `ps_workspace_load`, and server routes use the service key |
| L4 | App and database release | **Deployed · verified on live** 21 Nov 2026 (034 applied after a schema backup; rolled-back live checks 13/13; Vercel check green; live cache `pool-shed-v1.62.0-locked-r1`) | Live app in a real browser after 020: signed in, loaded and synced, no console errors; data unchanged. Staff can now be given their real roles |

## Blueprint step 7 · project stage invoices, average cost and Profit · v1.61.0 · branch `profit`

Finding: the project page already works out budget against actual (materials, linked POs, labour, tools, approved extras), but stage invoices still went to the old Xero draft queue. The Profit page only counted PO lines linked to an order, so anything sold from stock or entered as a custom line showed as 100% margin. Goods in never updated a product's cost. Not in this step: stock and cost-of-sales journals in the ledger. They wait for Xero go-live, so the books are set up once, against the chosen chart of accounts.

| # | Change | Status | Evidence |
|---|---|---|---|
| B7a | Migration 033: each stage lists its ledger invoices; a stage still billed cannot be invoiced again (credit it first); `ps_job_billing` gives one project's invoices, paid and owed (finance roles only) | **New · Proven on staging (rolled back)** | `scripts/ops/test-033-stage-billing.sql`: contract 10,500 including the approved extra; stage invoiced; second invoice for it refused; another stage still bills; full credit frees it; re-invoiced; totals 7,000 net; contract limit still applies; no user refused; numbering back to its value after the rollback |
| B7b | Project page: "Raise invoice" on a ready stage opens the Accounts invoice form on the ledger (the ready checks are kept); the stage shows its invoice number; a "Billed on the ledger" box shows agreed, invoiced, paid and owed with each invoice; close-out accepts ledger stage invoices | **New · Tested in a real browser on staging** | Test stage on a staging project: form filled from the stage, posted INV-2051 (£1,800), stage showed "INV-2051 · £1,800.00 still owed", box updated; after a reload the stage could not be picked again |
| B7c | Goods in: running average cost per product, with delivery, carriage, freight and duty lines on the PO spread by value (project charges stay on the project); the cost price is never changed; each receipt keeps unit, landed and before/after average | **New · Unit tested** | `test-profit-v161`: 4 at £120 plus £80 delivery on an £800 PO comes to £132 landed; with 2 on hand at £100 the average is £121.33; crane hire and site delivery are left out; non-stock lines are untouched. The wrapper is active in the browser |
| B7d | Accounts → Order Profit becomes Profit: by order, project, customer and month; period and "delivered or invoiced only"; stock at average cost, custom lines at their line cost, lines bought in at PO cost; a missing cost is flagged (never 100%); CSV for every view | **New · Tested in a real browser on staging** | Staging: every tab, period and filter drawn; orders with a custom line and no cost entered are flagged "check cost". Before the custom-line fix the overall margin was badly overstated (custom lines were skipped) |
| B7e | App and database release | **Deployed · verified on live** 21 Nov 2026 (033 applied after a schema backup; rolled-back live tests passed; Vercel check green; live cache `pool-shed-v1.61.0-profit-r1`) | Live site serves `profit-report.js` and `stock-costing.js` at v1.61.0; live ledger still empty, next invoice INV-2049; data unchanged |

## Blueprint step 6 · core stock and the reorder list · v1.60.0 · branch `stock-control`

Finding (live, read-only): 6,662 products count as stocked but only 18 hold any stock (17 units); none has a reorder level; 6,469 have a cost and all have a supplier. Pool Bros buys mostly to order. Existing features reused: Product Hub replenishment (projected stock with stock on order and orders waiting, pack sizes, grouped by supplier, draft POs) and automatic PO statuses from receiving. Not in this step (moved to step 7, profit): average and landed cost on goods in, and stock journals in the ledger.

| # | Change | Status | Evidence |
|---|---|---|---|
| B6a | Core Stock page (Stock → Products): keep / stop keeping each line or a whole page, sales in 90 days and 12 months, on hand, cost, reorder point and order-up-to with suggestions from sales rounded to pack size; only kept lines can need ordering | **New · Tested in a real browser on staging** | `test-core-stock-v160`. Staging: top seller (42 sold in 90 days) kept with suggested 7 / 20; it appeared on the reorder list (1 already needed by an order, 21 suggested, £391.23); 62 Water Testing lines kept in one action (1 / 2, no sales) then released. Redraw cut from 1.2 s to 0.1 s by checking only kept lines |
| B6b | Purchasing → Reorder List link; Home tile "core stock lines to reorder" (kept lines only) | **New · Tested in a real browser on staging** | Menu shows Reorder List, which opens Product Hub → Replenishment; Home showed "1 core stock line to reorder, £391 suggested". Build gate passes. No database change |
| B6c | App release | **Deployed · verified on live** 21 Nov 2026 (Vercel check green; live cache `pool-shed-v1.60.0-corestock-r1`) | Live site serves `core-stock.js?v=1.60.0`; no database change; data unchanged |

---

## Saves that cannot loop: deleting a quote saves again, and a refused change is never resent in full · v1.179.0 · deployed

21 Dec 2026: the system stopped loading. The live database ran out of memory and CPU on the smallest size (Nano) and stopped accepting connections. The owner approved moving it to Micro (same price, twice the memory) and it came back. The cause was found in the logs: one device had deleted a quote on 18 Dec and the database refused the save ("Published or accepted quote history cannot be removed"). The app retried every 30 seconds, each time also uploading the whole workspace (about 8.6 MB), for three days. Nothing from that device has been shared since 18 Dec 13:40; it is kept on the device.

Why the database refused it: every quote stores `acceptance: null` until the customer signs. The quote history guard (007) tested whether the field exists, and a JSON null is not an SQL null, so every quote looked accepted and no quote could ever be deleted (the v1.170 Delete button could never save).

| # | Change | Status | Evidence |
|---|---|---|---|
| SG1 | Database 046: quote rules rewritten as one check. A quote counts as accepted only when the customer's acceptance is recorded. A quote with versions may leave the quote list only into Deleted quotes with every version kept. Sent versions never change, except that restoring a quote whose link was switched off marks them Withdrawn. Accepted quotes and their evidence never change. | **Fixed · Tested** | `test-save-refusal-v1179` loads every database change into PGlite and saves real workspaces: draft deleted OK, quote with versions into Deleted quotes OK, versions dropped refused, accepted refused, other saves OK; the 046 rollback reproduces the old refusal. `scripts/ops/test-046-quote-guard.mjs` (read-only on live): invented cases plus each live quote moved into Deleted quotes |
| SG2 | Database 046: the quote and project history guards return at once when a save does not touch quotes or jobs, which is most saves. The project rules themselves are unchanged. | **New · Tested** | Same tests |
| SG3 | App: a change the database refuses for a safety rule (code P0001) is never resent as a full workspace upload. The user is told why once, the status bar shows "Not shared: change refused", the change stays on the device, and it is tried again (small save only) after a new edit or every 10 minutes, so a server fix is picked up. Network and other errors keep the old behaviour. | **Fixed · Tested** | `test-save-refusal-v1179` (refusal, timer ticks, 10-minute retry, new edit, success clears, full-save refusal, network errors); `test-record-saves-v149` |
| SG4 | Live database 046 | **Applied to live** 21 Dec 2026 with owner approval | Confirmed in the live database: the new check exists and both guards use it. The device save refused since 18 Dec 13:40 went through at 16:14; the deleted quote is in Deleted quotes and the refused-save retries stopped. Rollback: `database/046-rollback.sql` |
| SG5 | App release | **Deployed** via PR #191 (`fc3fec4`), 21 Dec 2026 | check-live matched `pool-shed-v1.179.0-save-guard-20949c4813` (505 files); GitHub build and live checks and Vercel succeeded; live `01-legacy-01.js` contains `workspaceRuleRefusal`. Health check afterwards: saves flowing, no sync issues, no error reports, no refused saves since 16:13 |

## A lighter shared workspace, with nothing lost · v1.180.0 · ready to release

After v1.179 the system was healthy, but every save still took about a second, because each save rewrites the whole shared workspace (about 8.5 MB). Timed read-only on live: the save safety check about 0.23 s, reading the workspace about 0.15 s, rebuilding the product list about 0.37 s when a product changes, plus writing it all back. Two things made it big without being used day to day: most products stored the same 16 blank fields (about 1.4 MB), and the undo details of the old catalogue imports (about 0.6 MB). Notifications were measured too (about 0.3 MB) and left as they are: too small to be worth moving.

| # | Change | Status | Evidence |
|---|---|---|---|
| SW1 | Products are stored without blank fields. A stored product carries `_slim`, the optional fields it never had, so the app puts back exactly the fields it had with exactly their blank values. Products still stored in full are read exactly as before. The app and database 047 hold the same fixed list of 16 fields. | **New · Tested** | `test-slim-workspace-v1180`: every case round-trips exactly (blank, older products without the fields, blank-looking values such as `null` and `"0"` kept); the app sends only genuinely edited products whether the server holds full or slim ones; app and database lists identical |
| SW2 | The undo details of finished catalogue imports move to their own table (`ps_import_batch_changes`). The import history still shows the import, and Undo fetches the details first (with a message if they cannot be loaded), then keeps them out of the workspace again. | **New · Tested** | Same test (source checks) and the PGlite run below: archived copies exact, members only |
| SW3 | The save safety check skips the stock and permanent-ledger checks when that part of the workspace has not changed (most saves). The rules are unchanged: over-allocated stock, removed or changed ledger history and duplicate ledger events are still refused. | **New · Tested** | PGlite run below |
| SW4 | Database 047 makes the change once on the server (`ps_workspace_slim`). It keeps a full copy of the workspace first, changes nothing if the record store does not match the workspace, writes the record store and the workspace together with a new change number (every device picks the change up), and does nothing if run again. Rollback `database/047-rollback.sql` puts every product and import back exactly and restores the old check. | **Ready** (needs owner approval to apply) | `test-slim-workspace-v1180` loads every database change into PGlite, slims a sample workspace, proves every product and import is exact, checks the safety rules, the members-only undo details, rollback and re-apply |
| SW5 | Dry run on a private copy of the live workspace (`scripts/ops/dry-run-047-slim.mjs`, throwaway local database, read-only on live) | **PASS** | every product exact after unslimming; app and database slim forms identical for all; both old imports archived as exact copies; every other section unchanged; a device holding the slim workspace has nothing to send; no sync problems; rollback gives back the exact workspace. Size 7.94 MB → 5.97 MB (25% smaller, compact JSON). Continuity check PASS (0 missing; its one "edited" supplier price is a pre-existing duplicate id that shows the same when live is compared with itself) |
| SW6 | App release | **Ready to release** | |
