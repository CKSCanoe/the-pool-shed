// v1.129: the shipped style sheet loses only comments and spacing. Same rules, same text inside quotes, quick to run.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { minifyCss as m } from './minify-css.mjs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// tricky cases
assert.equal(m('a  >  b { color : red ; }'), 'a > b{color : red}', 'spacing between words kept as one space');
assert.equal(m('a/**/b{x:1}'), 'a b{x:1}', 'a comment between two words becomes a space');
assert.equal(m('.x{content:"  /* keep */ { ; }  "}'), '.x{content:"  /* keep */ { ; }  "}', 'text inside quotes is untouched');
assert.equal(m(".x{content:'it\\'s  here'}"), ".x{content:'it\\'s  here'}", 'escaped quotes inside quotes');
assert.equal(m('.w-1\\/2  .y{a:calc(1px + 2px)}'), '.w-1\\/2 .y{a:calc(1px + 2px)}', 'escaped characters and calc spacing kept');
assert.equal(m('.a\\ b{x:y}'), '.a\\ b{x:y}', 'an escaped space in a name is kept');
assert.equal(m('@media screen and (max-width: 760px) {\n  .a { b: c; }\n}\n'), '@media screen and (max-width: 760px){.a{b: c}}');
assert.equal(m('a:hover , b :hover{x:y}'), 'a:hover , b :hover{x:y}', 'a :hover keeps its meaning (space before the colon)');
assert.equal(m('.a{b:c;;d:e;}'), '.a{b:c;d:e}', 'empty declarations dropped');
assert.equal(m('@import url(x.css) screen;\n.a{b:c}'), '@import url(x.css) screen;.a{b:c}');
assert.equal(m('.a{background:url(data:image/svg+xml;utf8,<svg/>)}'), '.a{background:url(data:image/svg+xml;utf8,<svg/>)}', 'semicolons inside url() survive');
assert.throws(() => m('.a{b:"open}'), /Unclosed string/);
assert.throws(() => m('/* open'), /Unclosed comment/);

// the real style sheet: identical once comments, spacing and empty declarations are set aside
const src = read('public/assets/css/app.css');
const t = Date.now(); const out = m(src); const ms = Date.now() - t;
assert.ok(ms < 2000, 'quick enough for every build (' + ms + ' ms)');
function bare(css) { // everything except comments, whitespace outside quotes and empty declarations
  let s = '', i = 0;
  while (i < css.length) {
    const ch = css[i];
    if (ch === '/' && css[i + 1] === '*') { i = css.indexOf('*/', i + 2) + 2; continue; }
    if (ch === '"' || ch === "'") { let j = i + 1; while (css[j] !== ch) { if (css[j] === '\\') j += 1; j += 1; } s += css.slice(i, j + 1); i = j + 1; continue; }
    if (ch === '\\') { s += css.slice(i, i + 2); i += 2; continue; }
    if (/\s/.test(ch)) { i += 1; continue; }
    s += ch; i += 1;
  }
  return s.replace(/;+/g, ';').replace(/;}/g, '}');
}
assert.equal(bare(out), bare(src), 'nothing but comments, spacing and empty declarations removed');
const saved = Buffer.byteLength(src) - Buffer.byteLength(out);
assert.ok(saved > 80000, 'saves about 100 KB (' + saved + ' bytes)');
assert.equal((out.match(/\{/g) || []).length, (bare(src).match(/\{/g) || []).length, 'same number of blocks');

// the build shrinks the shipped copy after config.js and before the cache fingerprint; public/ stays readable
const build = read('scripts/build.sh');
const at = s => build.indexOf(s);
assert.ok(at('minify-css.mjs" "$DIST/assets/css/app.css"') > at('POOL_SHED_CONFIG') && at('minify-css.mjs') < at('stamp-cache.mjs" "$DIST"'), 'shrunk before the fingerprint');
assert.ok(src.includes('/* ===== MODULE:'), 'the readable copy in public/ keeps its notes');

console.log('CSS shrink v1.129: ' + saved + ' bytes saved in ' + ms + ' ms; only comments, spacing and empty declarations removed');
