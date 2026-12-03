// v1.129: a careful CSS shrinker for the shipped style sheet. It only removes comments and spacing the browser ignores:
// text inside quotes and escaped characters are kept exactly; a comment between two words becomes a space; runs of
// spaces and line breaks become one space; spaces next to { } ; and before a closing } are dropped. Nothing else.
// The readable files in public/ are unchanged (the tests and people read those); build.sh shrinks dist/ only.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export function minifyCss(src) {
  const out = [];                       // pieces; joined once at the end (no repeated copying of a 1 MB string)
  let last = '', pendingSpace = false, pendingSemi = false, i = 0;
  const n = src.length;
  const push = s => {
    if (pendingSemi) { if (s[0] !== '}') { out.push(';'); last = ';'; } pendingSemi = false; }
    if (pendingSpace) { if (out.length && !'{};'.includes(last) && !'{};'.includes(s[0])) out.push(' '); pendingSpace = false; }
    out.push(s); last = s[s.length - 1];
  };
  while (i < n) {
    const ch = src[i];
    if (ch === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end < 0) throw new Error('Unclosed comment at ' + i);
      i = end + 2; pendingSpace = true; continue;
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < n && src[j] !== ch) { if (src[j] === '\\') j += 1; if (src[j] === '\n') throw new Error('Line break inside a string at ' + i); j += 1; }
      if (j >= n) throw new Error('Unclosed string at ' + i);
      push(src.slice(i, j + 1)); i = j + 1; continue;
    }
    if (ch === '\\') { push(src.slice(i, i + 2)); i += 2; continue; }
    if (ch === ' ' || ch === '\n' || ch === '\t' || ch === '\r' || ch === '\f') { pendingSpace = true; i += 1; continue; }
    if (ch === ';') {                     // held back: dropped if the next thing closes the block
      if (pendingSemi) { i += 1; continue; }
      pendingSpace = false;
      if (out.length) { pendingSemi = true; i += 1; continue; }
    }
    if (ch === '{' || ch === '}') pendingSpace = false;
    push(ch); i += 1;
  }
  if (pendingSemi) out.push(';');
  return out.join('').trim();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const file of process.argv.slice(2)) {
    const before = fs.readFileSync(file, 'utf8');
    const after = minifyCss(before);
    fs.writeFileSync(file, after);
    console.log('Style sheet shrunk: ' + path.basename(file) + ' ' + Buffer.byteLength(before) + ' → ' + Buffer.byteLength(after) + ' bytes');
  }
}
