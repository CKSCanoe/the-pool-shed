// v1.163 the proposal's welcome cover sized to the screen: the new rules come after the original 665 px cover (kept for
// older checks) and win, the headline and height are capped, phones get their own size, and the portal CSS rules hold.
import fs from 'node:fs'; import assert from 'node:assert/strict';
const css = fs.readFileSync(new URL('../public/quote-customer-portal.css', import.meta.url), 'utf8');
const at = css.indexOf('/* v1.163 Welcome cover sized to the screen'); assert.ok(at > css.indexOf('.pc-hero{min-height:665px'), 'new rules come after the original cover');
const block = css.slice(at);
assert.ok(block.includes('html body .pc-shell .pc-hero { min-height: clamp(340px, 52vh, 520px); }'), 'about half a laptop screen, never more than 520 px');
assert.ok(block.includes('html body .pc-shell .pc-hero h1 { font-size: clamp(34px, 3.7vw, 54px);'), 'headline capped at 54 px');
assert.ok(/@media \(max-width: 760px\) \{[\s\S]*\.pc-hero \{ min-height: 0; \}[\s\S]*\.pc-hero h1 \{ font-size: 32px; \}/.test(block), 'phones size to the content');
assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(block) && !/font-size:\s*(\d|1[01])px/.test(block), 'portal rules: no hex, no text under 12 px');
console.log('PASS v1.163 welcome cover sized to the screen');
