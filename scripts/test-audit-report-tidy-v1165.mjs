// v1.165: the commercial audit report is clean and consistent: logo without black gaps, every photo redrawn upright,
// paragraphs inside the margin, one set of traffic-light words, and an inspector-set rating explained.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync('public/commercial-audits/index.html', 'utf8');
const explain = fs.readFileSync('public/commercial-audits/src/report-explain.js', 'utf8');

// Logo: same size, still a transparent PNG (the browser test checks the gaps themselves).
for (const [file, w, h] of [['pool-bros-logo.png', 960, 584], ['pool-bros-logo-small.png', 360, 219]]) {
  const png = fs.readFileSync(`public/commercial-audits/assets/${file}`);
  assert.equal(png.readUInt32BE(16), w, `${file} width`);
  assert.equal(png.readUInt32BE(20), h, `${file} height`);
  assert.equal(png[25], 6, `${file} is RGBA`);
}

// Every photo is redrawn for the PDF (upright, smaller), not only edited ones.
assert.match(html, /if \(typeof value\.image === 'string' && value\.image && value\.inReport !== false\) \{/);
assert.doesNotMatch(html, /reportStudio\.isEdited\(value\) && value\.inReport/);
assert.match(html, /1600 \/ Math\.max\(img\.naturalWidth, img\.naturalHeight\)/);
assert.match(html, /ctx\.fillStyle = '#ffffff';\s*ctx\.fillRect\(0, 0, canvas\.width, canvas\.height\);/);

// Paragraphs are measured at the size they print.
assert.match(html, /const block = \(heading, body, empty, continued\) => \{\s*doc\.setFont\('helvetica', 'normal'\);\s*doc\.setFontSize\(9\.5\);\s*const lines = doc\.splitTextToSize\(String\(body \|\| ''\)\.trim\(\) \|\| empty, 176\);/);

// Names trimmed; the site is named once when the organisation is the same.
assert.match(html, /reportData\.metadata = Object\.fromEntries\(Object\.entries\(reportData\.metadata \|\| \{\}\)\.map\(\(\[key, value\]\) => \[key, typeof value === 'string' \? value\.trim\(\) : value\]\)\);/);
assert.match(html, /const coverOrg = /);

// One set of words for the lights.
for (const words of ["title: 'Priority action'", "title: 'Planned improvement'", "title: 'Acceptable at visit'", "title: 'Not inspected or not applicable'"]) assert.ok(explain.includes(words), words);
assert.match(html, /\[\['green', 'Acceptable at visit'\], \['amber', 'Planned improvement'\], \['red', 'Priority action'\], \['na', 'Not applicable'\], \['ni', 'Not inspected'\]\]/);
assert.match(html, /\['red', `Red · \$\{reportExplain\.light\('red'\)\.title\}/);
const guidance = fs.readFileSync('public/commercial-audits/src/report-guidance.js', 'utf8');
assert.match(guidance, /amber: \{ label: 'Planned improvement'/);
assert.match(guidance, /red: \{ label: 'Priority action'/);
assert.ok(!/Priority review|Review planned/.test(guidance), 'checklist buttons use the same words');
assert.match(html, /\{action\.severity === 'red' \? 'Priority action' : 'Planned improvement'\}/);
for (const gone of ['Most serious area sets it', 'Green 1, amber ½, red 0', 'Review planned', 'Priority review', 'Priority findings for manager review', "'No reassessment evidence recorded'", 'Plan to put right', "worst rated check"]) {
  assert.ok(!html.includes(gone), `old wording removed: ${gone}`);
}

// An inspector-set rating says so on the cover, the summary and the scorecard; every red check is listed.
assert.match(html, /note: rating\.overridden \? 'Set by the inspector' : 'Set by the most serious area'/);
assert.match(html, /rating\.overridden \? 'OVERALL SITE RATING · SET BY THE INSPECTOR' : 'OVERALL SITE RATING'/);
assert.match(html, /is the inspector's judgement of the site as a whole/);
assert.match(html, /Red checks always stay red and are listed as priority actions/);
assert.match(html, /\.filter\(entry => entry\.response\.status === 'red'\);/);
assert.match(html, /Red findings: priority actions \(\$\{priorityFindings\.length\}\)/);
assert.match(html, /const ratingBox = 26 \+ ratingLines\.length \* 4;/);

// Key recommendations sit in the executive summary.
const summaryAt = html.indexOf("block('Summary of findings'"), recsAt = html.indexOf("block('Key recommendations'"), scorecardAt = html.indexOf("section('Traffic-light scorecard'");
assert.ok(summaryAt > 0 && recsAt > summaryAt && recsAt < scorecardAt, 'recommendations follow the findings, before the scorecard');
assert.equal(html.split("block('Key recommendations'").length, 2, 'printed once');

// A completed report is not called a draft; the water date reads as a date; the sign-off names the inspector.
assert.match(html, /visitStage === 'Completed' \? 'Document status: completed and signed off\./);
assert.match(html, / on \$\{assetReport\.formatDate\(water\.takenAt\)\}/);
assert.match(html, /sign\.surveyor\.name \|\| wf\.completedBy/);

// Photo appendix: two to a row at one size, captions only when written.
assert.match(html, /const cellWidth = 87, cellGap = 6, boxHeight = 54;/);
assert.match(html, /const caption = photo\.caption \? doc\.splitTextToSize\(photo\.caption, cellWidth\)\.slice\(0, 2\) : \[\];/);
assert.ok(!html.includes("'No caption recorded.'"), 'no filler caption');

assert.match(fs.readFileSync('public/service-worker.js', 'utf8'), /pool-shed-v1\.165\.0-audit-report/);
console.log('PASS v1.165 audit report: logo, upright photos, margins, one set of light words, inspector rating explained, photo appendix');
