(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PoolReportStudio = api;
})(typeof window !== 'undefined' ? window : null, function () {
  // Visit summary, traffic-light ratings and photo edits for the client report.
  const VISIT_TYPES = ['Annual site audit', 'Pre-season check', 'Follow-up visit', 'New client survey', 'Incident review', 'Pre-contract / tender survey', 'Other'];
  const LIGHTS = {
    green: { label: 'Green', headline: 'Good', meaning: 'No significant issues were recorded in the areas we reviewed.', colour: [33, 133, 97] },
    amber: { label: 'Amber', headline: 'Improvements recommended', meaning: 'The site is operating, but planned improvements are recommended.', colour: [181, 116, 17] },
    red: { label: 'Red', headline: 'Priority action required', meaning: 'One or more findings need prompt management attention.', colour: [196, 39, 48] },
    none: { label: 'Not rated', headline: 'Not yet assessed', meaning: 'No checks have been rated yet.', colour: [129, 140, 154] }
  };
  const BRIGHTNESS = [[1, 'Normal'], [1.2, 'Brighter'], [1.45, 'Much brighter'], [0.85, 'Darker']];
  const SIZES = [['standard', 'Standard'], ['large', 'Large'], ['small', 'Small']];

  const text = value => typeof value === 'string' ? value : '';

  function normaliseSummary(summary) {
    const s = summary && typeof summary === 'object' && !Array.isArray(summary) ? summary : {};
    return {
      visitType: text(s.visitType), purpose: text(s.purpose), location: text(s.location),
      findings: text(s.findings), recommendations: text(s.recommendations),
      overall: ['green', 'amber', 'red'].includes(s.overall) ? s.overall : 'auto',
      overallReason: text(s.overallReason),
      sectionNotes: notes(s.sectionNotes)
    };
  }

  // Optional inspector comment per area, printed on that area's findings page.
  function notes(value) {
    const out = {};
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.keys(value).forEach(key => { if (typeof value[key] === 'string' && value[key].trim()) out[key] = value[key]; });
    }
    return out;
  }

  function lightFrom(counts) {
    if (counts.red) return 'red';
    if (counts.amber) return 'amber';
    if (counts.green) return 'green';
    return 'none';
  }

  function sectionRatings(audit, checklist) {
    const responses = (audit && audit.responses) || {};
    return (checklist.sections || []).filter(section => section.id !== 'site-metadata').map(section => {
      const counts = { green: 0, amber: 0, red: 0, na: 0, ni: 0 };
      (section.items || []).forEach(item => {
        const status = responses[item.id] && responses[item.id].status;
        counts[Object.prototype.hasOwnProperty.call(counts, status) ? status : 'ni']++;
      });
      return { id: section.id, title: section.title, total: (section.items || []).length, ...counts, light: lightFrom(counts) };
    });
  }

  function overall(audit, checklist) {
    const sections = sectionRatings(audit, checklist);
    const counts = sections.reduce((sum, s) => ({ green: sum.green + s.green, amber: sum.amber + s.amber, red: sum.red + s.red }), { green: 0, amber: 0, red: 0 });
    const auto = lightFrom(counts);
    const summary = normaliseSummary(audit && audit.summary);
    const light = summary.overall === 'auto' ? auto : summary.overall;
    return { auto, light, overridden: summary.overall !== 'auto' && summary.overall !== auto, reason: summary.overallReason, ...LIGHTS[light] };
  }

  function light(key) { return LIGHTS[key] || LIGHTS.none; }

  const listJoin = items => items.length <= 1 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];

  function draftFindings(audit, checklist) {
    const sections = sectionRatings(audit, checklist);
    const rated = sections.reduce((n, s) => n + s.green + s.amber + s.red, 0);
    if (!rated) return '';
    const total = sections.reduce((n, s) => n + s.total, 0);
    const green = sections.reduce((n, s) => n + s.green, 0);
    const amber = sections.reduce((n, s) => n + s.amber, 0);
    const red = sections.reduce((n, s) => n + s.red, 0);
    const site = (audit.metadata && audit.metadata['site-name']) || 'the site';
    const parts = [`We rated ${rated} of ${total} checks at ${site}: ${green} green, ${amber} amber and ${red} red.`];
    const redSections = sections.filter(s => s.light === 'red').map(s => s.title);
    const amberSections = sections.filter(s => s.light === 'amber').map(s => s.title);
    const greenSections = sections.filter(s => s.light === 'green').map(s => s.title);
    if (redSections.length) parts.push(`Priority attention is needed in ${listJoin(redSections)}.`);
    if (amberSections.length) parts.push(`Improvements are recommended in ${listJoin(amberSections)}.`);
    if (greenSections.length) parts.push(`${listJoin(greenSections)} ${greenSections.length > 1 ? 'were' : 'was'} found in good order.`);
    const unrated = total - rated - sections.reduce((n, s) => n + s.na, 0);
    if (unrated > 0) parts.push(`${unrated} check${unrated === 1 ? ' was' : 's were'} not inspected on this visit.`);
    return parts.join(' ');
  }

  function draftRecommendations(audit, checklist) {
    const responses = (audit && audit.responses) || {};
    const saved = (audit && audit.actions) || {};
    const rows = [];
    (checklist.sections || []).filter(section => section.id !== 'site-metadata').forEach(section => (section.items || []).forEach(item => {
      const status = responses[item.id] && responses[item.id].status;
      if (status !== 'red' && status !== 'amber') return;
      const action = saved[item.id] || {};
      rows.push({ status, line: `${status === 'red' ? 'Priority' : 'Planned'}: ${text(action.recommendation).trim() || item.label}${action.dueDate ? ` (by ${action.dueDate.split('-').reverse().join('/')})` : ''}` });
    }));
    rows.sort((a, b) => (a.status === 'red' ? 0 : 1) - (b.status === 'red' ? 0 : 1));
    return rows.map((row, index) => `${index + 1}. ${row.line}`).join('\n');
  }

  // --- Previous visit -------------------------------------------------------
  const visitDate = audit => String((audit && audit.metadata && audit.metadata['visit-date']) || (audit && audit.createdAt) || '').slice(0, 10);
  const siteKey = audit => String((audit && audit.metadata && audit.metadata['site-name']) || '').trim().toLowerCase();

  // The latest earlier visit to the same customer (or, without a customer, the same site name).
  function previousAudit(audit, audits) {
    if (!audit || !Array.isArray(audits)) return null;
    const date = visitDate(audit);
    const kind = record => record && record.kind === 'domestic' ? 'domestic' : 'commercial';
    const candidates = audits.filter(other => other && other.id !== audit.id && kind(other) === kind(audit) && (
      audit.customerId ? other.customerId === audit.customerId : (!other.customerId && siteKey(other) && siteKey(other) === siteKey(audit))
    )).filter(other => {
      const d = visitDate(other);
      return d && (d < date || (d === date && String(other.createdAt || '') < String(audit.createdAt || '')));
    });
    candidates.sort((a, b) => visitDate(b).localeCompare(visitDate(a)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return candidates[0] || null;
  }

  const RANK = { red: 3, amber: 2, green: 1 };
  function trend(before, now) {
    if (!RANK[before] || !RANK[now]) return RANK[now] && !RANK[before] ? 'new' : 'unrated';
    return RANK[now] < RANK[before] ? 'better' : RANK[now] > RANK[before] ? 'worse' : 'same';
  }
  const TRENDS = { better: 'Improved', worse: 'Worse', same: 'No change', new: 'Rated this visit', unrated: 'Not compared' };

  function compareVisits(audit, previous, checklist) {
    if (!previous) return null;
    const before = sectionRatings(previous, checklist);
    const now = sectionRatings(audit, checklist);
    const sections = now.map(section => {
      const old = before.find(row => row.id === section.id) || { light: 'none' };
      const t = trend(old.light, section.light);
      return { id: section.id, title: section.title, before: old.light, now: section.light, trend: t, trendLabel: TRENDS[t] };
    });
    const resolved = [], newIssues = [], stillOpen = [], worse = [];
    const was = (previous.responses || {}), is = (audit.responses || {});
    (checklist.sections || []).filter(section => section.id !== 'site-metadata').forEach(section => (section.items || []).forEach(item => {
      const a = was[item.id] && was[item.id].status, b = is[item.id] && is[item.id].status;
      const entry = { id: item.id, label: item.label, section: section.title, before: a || 'ni', now: b || 'ni' };
      const wasIssue = a === 'red' || a === 'amber', isIssue = b === 'red' || b === 'amber';
      if (wasIssue && b === 'green') resolved.push(entry);
      else if (wasIssue && isIssue) (RANK[b] > RANK[a] ? worse : stillOpen).push(entry);
      else if (!wasIssue && isIssue) newIssues.push(entry);
    }));
    const overallBefore = overall(previous, checklist).light;
    const overallNow = overall(audit, checklist).light;
    return { date: visitDate(previous), id: previous.id, overallBefore, overallNow, overallTrend: trend(overallBefore, overallNow),
      sections, resolved, newIssues, stillOpen, worse };
  }

  // What can sensibly be brought forward from the last visit: fixed site facts,
  // the site description and the equipment list. Findings, ratings, photos and
  // condition are never copied; they must be assessed again.
  const CARRY_METADATA = ['facility-type', 'occupancy-max', 'operating-hours'];
  const ASSET_FIELDS = ['name', 'type', 'brand', 'model', 'serialNumber', 'location', 'linkedItemId', 'installDate', 'lastInspected', 'nextInspectionDue', 'lastService', 'nextServiceDue', 'mediaType', 'lastMediaChange', 'nextMediaChangeDue', 'dateStates'];

  function carryForwardPlan(audit, previous) {
    if (!previous) return { metadata: [], location: false, assets: 0 };
    const meta = (audit && audit.metadata) || {};
    const pm = previous.metadata || {};
    const summary = normaliseSummary(audit && audit.summary);
    const prevSummary = normaliseSummary(previous.summary);
    return {
      metadata: CARRY_METADATA.filter(key => !String(meta[key] || '').trim() && String(pm[key] || '').trim()),
      location: !summary.location.trim() && !!prevSummary.location.trim(),
      assets: (audit && Array.isArray(audit.assets) && audit.assets.length) ? 0 : (Array.isArray(previous.assets) ? previous.assets.length : 0)
    };
  }

  function carryForward(audit, previous, makeId) {
    const plan = carryForwardPlan(audit, previous);
    const next = { ...audit, metadata: { ...(audit.metadata || {}) }, summary: normaliseSummary(audit.summary) };
    plan.metadata.forEach(key => { next.metadata[key] = previous.metadata[key]; });
    if (plan.location) next.summary.location = normaliseSummary(previous.summary).location;
    if (plan.assets) {
      next.assets = previous.assets.map(asset => {
        const copy = { id: makeId(), condition: 'Not assessed', note: '', photos: [] };
        ASSET_FIELDS.forEach(field => { if (asset[field] !== undefined) copy[field] = field === 'dateStates' ? { ...asset[field] } : asset[field]; });
        return copy;
      });
    }
    next.carriedFrom = { auditId: previous.id, visitDate: visitDate(previous) };
    return next;
  }

  // Photo edits are stored on the photo record; the original file is never changed.
  function rotation(photo) {
    const value = Number(photo && photo.rotation) || 0;
    return ((Math.round(value / 90) * 90) % 360 + 360) % 360;
  }
  function rotate(photo, direction) {
    return { ...photo, rotation: (rotation(photo) + (direction === 'left' ? 270 : 90)) % 360 };
  }
  function brightness(photo) {
    const value = Number(photo && photo.brightness);
    return BRIGHTNESS.some(([b]) => b === value) ? value : 1;
  }
  function size(photo) {
    return SIZES.some(([key]) => key === (photo && photo.size)) ? photo.size : 'standard';
  }
  function inReport(photo) { return !(photo && photo.inReport === false); }
  function isEdited(photo) { return rotation(photo) !== 0 || brightness(photo) !== 1; }
  // frameRatio is the preview frame's width / height; a quarter turn is scaled so the whole photo stays visible.
  function previewStyle(photo, frameRatio = 1) {
    const filters = brightness(photo) !== 1 ? `brightness(${brightness(photo)})` : 'none';
    const turned = rotation(photo) % 180 !== 0 && frameRatio !== 1;
    const scale = turned ? ` scale(${Math.round(Math.min(frameRatio, 1 / frameRatio) * 1000) / 1000})` : '';
    return { transform: `rotate(${rotation(photo)}deg)${scale}`, filter: filters };
  }
  // Width and height (mm) for a photo on an A4 page, after rotation.
  function reportBox(photo, width, height) {
    const turned = rotation(photo) % 180 !== 0;
    const w = turned ? height : width;
    const h = turned ? width : height;
    const limits = { small: [80, 60], standard: [165, 80], large: [180, 125] }[size(photo)];
    const scale = Math.min(limits[0] / w, limits[1] / h);
    return { width: w * scale, height: h * scale };
  }

  function photoCount(audit) {
    let count = 0;
    Object.values((audit && audit.responses) || {}).forEach(response => {
      if (response && response.image) count++;
      if (response && Array.isArray(response.photos)) count += response.photos.filter(p => p && p.image).length;
    });
    ((audit && audit.assets) || []).forEach(asset => {
      if (asset.image) count++;
      if (Array.isArray(asset.photos)) count += asset.photos.filter(p => p && p.image).length;
    });
    return count;
  }

  return { visitDate, previousAudit, compareVisits, carryForwardPlan, carryForward, trend, TRENDS, VISIT_TYPES, LIGHTS, BRIGHTNESS, SIZES, normaliseSummary, sectionRatings, overall, light, draftFindings, draftRecommendations,
    rotation, rotate, brightness, size, inReport, isEdited, previewStyle, reportBox, photoCount };
});
