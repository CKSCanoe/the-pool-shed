// v1.162 what the customer did, checked without a browser: the proposal sends only the part on screen and the kind of
// moment (music off/on, a painting button), the server accepts just those two new kinds, Quote Studio adds every event
// up once (time per part, visits, moments), and suggests a follow-up from what the customer did.
import fs from 'node:fs'; import assert from 'node:assert/strict'; import vm from 'node:vm';
const rd = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const portal = rd('public/quote-customer-portal.js'), api = rd('api/quote.js'), eng = rd('public/quote-studio-engine.js'), ws = rd('public/quote-studio-workspace.js'), css = rd('public/assets/css/system/59-quote-studio.css');
const grab = (src, name) => { const i = src.indexOf('function ' + name + '('); assert.ok(i >= 0, name + ' exists'); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
// proposal
assert.ok(/track\('heartbeat',\{engagedSeconds:engaged,section:currentSection\(\)\}\)/.test(portal), 'each heartbeat names the part on screen');
assert.ok(/track\('music',\{on:songWanted,after:engaged\}\)/.test(portal), 'music on/off noted with when');
assert.ok(/track\('painting',\{action:a\}\)/.test(portal) && /paintingNoted\[a\]>t-60000/.test(portal) && /if\(!b\|\|editMode\)return/.test(portal), 'painting buttons noted once a minute each, never while editing');
assert.ok(/async function track\(type,detail=\{\}\)\{if\(preview\)return/.test(portal), 'staff previews still send nothing');
// server
const allowed = api.match(/allowed=new Set\(\[([^\]]*)\]\)/)[1];
assert.equal(allowed, "'open','heartbeat','leave','section_view','document','option_change','question','acceptance','accepted','music','painting'", 'server accepts exactly the two new kinds');
// tally, run for real
const box = {}; vm.createContext(box); vm.runInContext(grab(eng, 'tallyEngagement'), box);
const e = {}; const E = (t, d) => box.tallyEngagement(e, { event_type: t, detail: d || {}, created_at: '2026-12-01T10:00:00Z' });
E('open'); E('heartbeat', { engagedSeconds: 15, section: 'layout' }); E('heartbeat', { engagedSeconds: 30, section: 'layout' }); E('heartbeat', { engagedSeconds: 45, section: 'investment' });
E('music', { on: false, after: 40 }); E('music', { on: false, after: 99 }); E('music', { on: true }); E('painting', { action: 'works' }); E('leave', { engagedSeconds: 50 }); E('open');
assert.deepEqual(JSON.parse(JSON.stringify(e.sectionTime)), { layout: 30, investment: 15 }, 'time per part');
assert.deepEqual(JSON.parse(JSON.stringify(e.visitLog.map(v => v.s))), [50, 0], 'each visit and its length');
assert.ok(e.signals.musicOff === 2 && e.signals.musicOffAfter === 40 && e.signals.musicOn === 1 && e.signals.painting.works === 1, 'moments, keeping when the music first went off');
for (let i = 0; i < 70; i++) E('open');
assert.equal(e.visitLog.length, 60, 'visit list stays a sensible size');
assert.ok(/if\(eventId>lastSeen\)tallyEngagement\(e,ev\)/.test(eng), 'each event is counted once, however often Quote Studio refreshes');
// follow-up and view
assert.ok(/function followUp\(qt\)/.test(ws) && /No chasing needed/.test(ws) && /started to accept but did not finish/.test(ws) && /question'\+\(open>1\?'s':''\)\+' waiting/.test(ws) && /Quiet for '\+quiet\+' days/.test(ws), 'follow-up suggestions');
assert.ok(/'Where they spent their time'/.test(ws) && /card\('Visits'/.test(ws) && /'What stood out'/.test(ws) && /events\.filter\(ev=>ev\.type!=='heartbeat'\)/.test(ws), 'the view, without heartbeat rows');
assert.ok(/v1\.162 What the customer did/.test(css) && /\.qs-followup-tip\.warm\{border-left-color:var\(--color-status-attention\)\}/.test(css) && !/v1\.162 What the customer did[\s\S]*#[0-9a-fA-F]{3,6}\b/.test(css), 'styled with tokens');
console.log('PASS v1.162 what the customer did: time per part, visits, moments, follow-up');
