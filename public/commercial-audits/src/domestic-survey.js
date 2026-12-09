(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PoolDomesticSurvey = api;
})(typeof window !== 'undefined' ? window : null, function () {
  // Domestic first-visit site survey for refurbishments and new pool builds.
  // Stored in the same audit library as commercial audits, marked kind: 'domestic'.
  // All lengths are stored in metres; the surveyor may enter feet.

  const FT = 0.3048;
  const UK_GALLON = 4.54609;

  const PROJECT_TYPES = [
    ['refurb', 'Pool refurbishment'],
    ['new-build', 'New pool build'],
    ['equipment', 'Plant and equipment upgrade'],
    ['liner', 'Liner or finish replacement'],
    ['other', 'Other works']
  ];
  const SETTINGS = [['outdoor', 'Outdoor'], ['indoor', 'Indoor (in the house)'], ['pool-house', 'Pool house or enclosure']];
  // Shape keys match the Quote Studio pool layout, so the survey can start a quote.
  const SHAPES = [
    ['rectangle', 'Rectangle'], ['roman', 'Rectangle with Roman end'], ['oval', 'Oval'],
    ['kidney', 'Kidney'], ['lshape', 'L-shape'], ['custom', 'Freeform (enter area)']
  ];
  const PROFILES = [['flat', 'Flat floor (one depth)'], ['slope', 'Constant slope'], ['hopper', 'Shallow end, slope, deep end (hopper)']];
  const CONSTRUCTION = ['Liner (block or concrete)', 'Liner (steel or panel)', 'Tiled concrete', 'Rendered or painted concrete', 'Fibreglass one-piece', 'Not known yet'];
  const STEPS = ['Roman end steps', 'Corner steps', 'Full-width steps', 'Ladder only', 'Beach entry', 'None', 'Not known yet'];
  const GOALS = [
    ['refinish', 'Refresh the finish or liner'], ['reshape', 'Change shape or size'], ['running-costs', 'Lower running costs'],
    ['heating', 'Better heating'], ['cover', 'Automatic or safety cover'], ['lighting', 'LED lighting'],
    ['automation', 'App control and automation'], ['low-chem', 'Lower chemicals (UV, salt)'], ['safety', 'Improve safety'],
    ['access', 'Easier access'], ['features', 'Water features or swim jet'], ['surround', 'Surround and landscaping'],
    ['enclosure', 'Pool house or enclosure']
  ];
  const USAGE = [['year-round', 'All year'], ['season', 'Spring to autumn'], ['summer', 'Summer only'], ['occasional', 'Occasional']];

  // Condition ratings use the same traffic-light colours as the commercial audit.
  const RATINGS = [
    ['good', 'Good', 'green'], ['fair', 'Fair', 'amber'], ['poor', 'Poor', 'red'], ['failed', 'Failed', 'red'], ['na', 'Not applicable', 'na']
  ];
  const CONDITION_ITEMS = [
    ['shell', 'Pool shell and walls', 'Cracks, movement, bulging or damp behind the finish.'],
    ['floor', 'Floor', 'Soft spots, settlement, ridges or cracks.'],
    ['finish', 'Liner, tiles or finish', 'Fading, wrinkles, tears, loose or missing tiles, render failure.'],
    ['coping', 'Coping', 'Loose, cracked or uneven coping; failed joints.'],
    ['surround', 'Surround and paving', 'Trip hazards, drainage, falls away from the pool.'],
    ['steps', 'Steps and ladders', 'Condition, grip, fixings, handrails.'],
    ['skimmers', 'Skimmers', 'Lids, baskets, weirs, faceplates and seals.'],
    ['returns', 'Return inlets', 'Eyeballs and fittings present and secure.'],
    ['main-drain', 'Main drain or sump', 'Cover present, secured and in date; anti-entrapment.'],
    ['lights', 'Pool lights', 'Working, sealed, safe voltage, number fitted.'],
    ['cover', 'Pool cover', 'Type, condition, fit and reel or mechanism.'],
    ['water-loss', 'Water loss or leaks', 'Recorded drop, wet ground, cracks, valves dripping.'],
    ['pipework', 'Pipework and valves', 'Leaks, weeping joints, old or undersized pipe.'],
    ['plant-room', 'Plant room or housing', 'Space, ventilation, dry, access, security.'],
    ['electrics', 'Plant electrics', 'Visible condition and RCD protection; refer to an electrician.'],
    ['water', 'Water clarity and balance', 'Clear, green, cloudy; test readings if taken.']
  ];
  const EQUIPMENT_TYPES = ['Pump', 'Filter', 'Heat pump', 'Gas or oil boiler', 'Heat exchanger', 'Electric heater', 'Solar heating', 'Dosing controller', 'Salt chlorinator', 'UV system', 'Pool cover', 'Lights', 'Automation or app control', 'Other'];
  const GROUND = ['Not known', 'Clay', 'Sand or gravel', 'Chalk', 'Rock', 'Made ground or fill', 'Mixed'];
  const YES_NO = [['', 'Not checked'], ['yes', 'Yes'], ['no', 'No'], ['unknown', 'Not known']];
  const SCOPE = [
    ['drain-clean', 'Drain down and clean'], ['leak-detection', 'Leak detection and pressure tests'], ['structural', 'Structural repairs'],
    ['liner', 'New liner'], ['retile', 'Re-tile or re-finish'], ['coping', 'New coping'], ['surround', 'New surround or paving'],
    ['pipework', 'Replace pipework'], ['fittings', 'New skimmers and returns'], ['main-drain', 'Main drain or anti-entrapment upgrade'],
    ['pump', 'Variable-speed pump'], ['filter', 'New filter'], ['heat-pump', 'Heat pump'], ['auto-cover', 'Automatic slatted cover'],
    ['safety-cover', 'Safety or winter cover'], ['led', 'LED lighting'], ['dosing', 'Automatic dosing and control'],
    ['uv-salt', 'UV or salt system'], ['automation', 'Automation and app control'], ['plant-room', 'New or rebuilt plant room'],
    ['excavation', 'Excavation and groundworks'], ['shell-build', 'New pool shell construction'],
    ['electrical', 'Electrical works (by a qualified electrician)'], ['planning', 'Planning and building control support']
  ];
  const NEXT_STEPS = [
    ['quote', 'Prepare the quotation'], ['design', 'Prepare designs or drawings'], ['leak-test', 'Book a leak test'],
    ['engineer', 'Structural engineer to inspect'], ['planning', 'Check planning or permitted development'],
    ['services', 'Locate buried services (CAT scan)'], ['ground', 'Ground investigation or trial hole'],
    ['electrician', 'Electrician to survey the supply'], ['second-visit', 'Second visit with the client']
  ];

  const num = value => {
    if (value === '' || value === null || value === undefined) return null;
    const n = Number(String(value).replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  };
  const pos = value => { const n = num(value); return n !== null && n > 0 ? n : null; };
  const str = value => typeof value === 'string' ? value : '';
  const obj = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const arr = value => Array.isArray(value) ? value : [];
  const pick = (value, list, fallback) => list.some(([key]) => key === value) ? value : fallback;
  const round = (n, dp = 2) => n === null || !Number.isFinite(n) ? null : Math.round(n * 10 ** dp) / 10 ** dp;

  function blank() {
    return {
      units: 'm',
      project: { type: '', setting: 'outdoor', siteAddress: '', onSiteContact: '', contactPhone: '', timescale: '', budget: '', decisionMakers: '', referral: '' },
      brief: { goals: [], usage: '', users: '', notes: '' },
      pool: { exists: true, shape: 'rectangle', construction: '', length: '', width: '', widthB: '', length2: '', width2: '', romanRadius: '', areaOverride: '', perimeterOverride: '',
        profile: 'slope', shallowDepth: '', deepDepth: '', shallowLength: '', slopeLength: '', age: '', steps: '', waterLoss: '', notes: '', photos: [] },
      targets: { turnoverHours: 6, waterTemp: 28, fillTemp: 10, heaterKw: '', surroundWidth: 1, filterRate: 30 },
      condition: {},
      equipment: [],
      plant: { location: '', distance: '', pipeSize: '', notes: '', photos: [] },
      site: { accessWidth: '', gateWidth: '', routeLength: '', ground: '', slope: '', waterTable: '', trees: '', overhead: '', buriedServices: '', spoil: '',
        parking: '', drainage: '', supply: '', spareWay: '', supplyDistance: '', water: '', gas: '', listed: '', conservation: '', boundary: '', neighbours: '', notes: '', photos: [] },
      scope: { items: {}, custom: '', nextSteps: [], quoteBy: '', clientSummary: '', internalNotes: '' },
      sketches: [],
      quoteId: ''
    };
  }

  function normalise(input) {
    const d = obj(input), b = blank();
    const keep = (source, defaults) => {
      const out = {};
      Object.keys(defaults).forEach(key => {
        const value = source[key];
        if (Array.isArray(defaults[key])) out[key] = arr(value);
        else if (typeof defaults[key] === 'boolean') out[key] = typeof value === 'boolean' ? value : defaults[key];
        else if (typeof defaults[key] === 'number') out[key] = num(value) ?? defaults[key];
        else out[key] = value === undefined || value === null ? defaults[key] : (typeof value === 'number' ? String(value) : str(value));
      });
      return out;
    };
    const condition = {};
    Object.entries(obj(d.condition)).forEach(([key, value]) => {
      const v = obj(value);
      condition[key] = { rating: pick(v.rating, RATINGS, ''), note: str(v.note), photos: arr(v.photos) };
    });
    const scopeItems = {};
    Object.entries(obj(obj(d.scope).items)).forEach(([key, value]) => {
      const v = obj(value);
      if (v.selected) scopeItems[key] = { selected: true, note: str(v.note) };
    });
    const out = {
      units: d.units === 'ft' ? 'ft' : 'm',
      project: keep(obj(d.project), b.project),
      brief: keep(obj(d.brief), b.brief),
      pool: keep(obj(d.pool), b.pool),
      targets: keep(obj(d.targets), b.targets),
      condition,
      equipment: arr(d.equipment).filter(row => row && typeof row === 'object').map(row => ({
        id: str(row.id), type: str(row.type) || 'Other', make: str(row.make), model: str(row.model), rating: str(row.rating),
        age: str(row.age), condition: pick(row.condition, RATINGS, ''), keep: ['keep', 'replace', 'review'].includes(row.keep) ? row.keep : '', note: str(row.note), photos: arr(row.photos)
      })),
      plant: keep(obj(d.plant), b.plant),
      site: keep(obj(d.site), b.site),
      scope: { ...keep(obj(d.scope), b.scope), items: scopeItems },
      sketches: arr(d.sketches),
      quoteId: str(d.quoteId)
    };
    out.project.type = pick(out.project.type, PROJECT_TYPES, '');
    out.project.setting = pick(out.project.setting, SETTINGS, 'outdoor');
    out.pool.shape = pick(out.pool.shape, SHAPES, 'rectangle');
    out.pool.profile = pick(out.pool.profile, PROFILES, 'slope');
    out.brief.goals = out.brief.goals.filter(goal => GOALS.some(([key]) => key === goal));
    out.scope.nextSteps = out.scope.nextSteps.filter(step => NEXT_STEPS.some(([key]) => key === step));
    return out;
  }

  function createSurvey(id, now, extra) {
    if (!id) throw new Error('A survey ID is required.');
    return {
      id, kind: 'domestic', createdAt: now, updatedAt: now, status: 'draft',
      metadata: {}, responses: {}, assets: [], upgrades: [], actions: {}, assetDraft: null, upgradeDraft: null,
      domestic: blank(), ...(extra || {})
    };
  }

  const isDomestic = record => !!record && record.kind === 'domestic';

  // --- Units ------------------------------------------------------------------
  // Entered values are kept as typed, in the survey's units; the maths always uses metres.
  const toMetres = (value, units) => { const n = num(value); return n === null ? null : units === 'ft' ? n * FT : n; };
  // plain = true writes "ft" and "in" (the PDF font has no prime marks).
  function feetInches(metres, plain) {
    if (metres === null || !Number.isFinite(metres)) return '';
    let inches = Math.round(metres / FT * 12);
    const feet = Math.floor(inches / 12);
    inches -= feet * 12;
    return plain ? `${feet} ft${inches ? ` ${inches} in` : ''}` : `${feet}′${inches ? ` ${inches}″` : ''}`;
  }
  function length(metres, dp = 2, plain) {
    if (metres === null || !Number.isFinite(metres)) return 'Not measured';
    return `${round(metres, dp).toFixed(dp)} m (${feetInches(metres, plain)})`;
  }
  // Switching units converts what has been typed, so nothing is lost.
  const LENGTH_FIELDS = ['length', 'width', 'widthB', 'length2', 'width2', 'romanRadius', 'shallowDepth', 'deepDepth', 'shallowLength', 'slopeLength', 'perimeterOverride'];
  function convertUnits(domestic, units) {
    const d = normalise(domestic);
    if (d.units === units) return d;
    const factor = units === 'ft' ? 1 / FT : FT;
    const pool = { ...d.pool };
    LENGTH_FIELDS.forEach(key => { const n = num(pool[key]); if (n !== null) pool[key] = String(round(n * factor, 2)); });
    const area = num(pool.areaOverride);
    if (area !== null) pool.areaOverride = String(round(area * factor * factor, 2));
    return { ...d, units, pool };
  }

  // --- Pool calculations ------------------------------------------------------
  function dimensions(domestic) {
    const d = normalise(domestic);
    const u = d.units, p = d.pool;
    const m = key => { const v = toMetres(p[key], u); return v !== null && v > 0 ? v : null; };
    return {
      shape: p.shape, profile: p.profile,
      length: m('length'), width: m('width'), widthB: m('widthB'), length2: m('length2'), width2: m('width2'), romanRadius: m('romanRadius'),
      shallowDepth: m('shallowDepth'), deepDepth: m('deepDepth'), shallowLength: m('shallowLength'), slopeLength: m('slopeLength'),
      areaOverride: (() => { const a = pos(p.areaOverride); return a === null ? null : u === 'ft' ? a * FT * FT : a; })(),
      perimeterOverride: m('perimeterOverride')
    };
  }

  function surfaceArea(dim) {
    const L = dim.length, W = dim.width;
    switch (dim.shape) {
      case 'custom': return dim.areaOverride;
      case 'oval': return L && W ? Math.PI / 4 * L * W : null;
      case 'kidney': return L && W ? 0.45 * (W + (dim.widthB || W * 0.75)) * L : null;
      case 'roman': return L && W ? L * W + (dim.romanRadius ? Math.PI * dim.romanRadius ** 2 / 2 : 0) : null;
      case 'lshape': return L && W ? L * W + (dim.length2 && dim.width2 ? dim.length2 * dim.width2 : 0) : null;
      default: return L && W ? L * W : null;
    }
  }

  function perimeter(dim) {
    if (dim.perimeterOverride) return dim.perimeterOverride;
    const L = dim.length, W = dim.width;
    if (!L || !W) return null;
    switch (dim.shape) {
      case 'custom': return null;
      case 'oval': { const a = L / 2, b = W / 2; return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b))); }
      case 'kidney': { const a = L / 2, b = (W + (dim.widthB || W * 0.75)) / 4; return 1.1 * Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b))); }
      case 'roman': { const r = dim.romanRadius || 0; return 2 * (L + W) - 2 * r + Math.PI * r; }
      case 'lshape': return 2 * (L + W) + 2 * (dim.length2 || 0);
      default: return 2 * (L + W);
    }
  }

  function averageDepth(dim) {
    const s = dim.shallowDepth, dd = dim.deepDepth;
    if (dim.profile === 'flat' || !dd) return s || dd || null;
    if (!s) return dd;
    if (dim.profile === 'hopper' && dim.length && dim.shallowLength !== null && dim.slopeLength !== null) {
      const L = dim.length, sl = Math.min(dim.shallowLength || 0, L), tr = Math.min(dim.slopeLength || 0, L - sl), deep = Math.max(L - sl - tr, 0);
      return (sl * s + tr * (s + dd) / 2 + deep * dd) / L;
    }
    return (s + dd) / 2;
  }

  // Floor plus walls, for liner or finish estimating. The sloping floor is longer than its plan length.
  function finishArea(dim, area, edge, avg) {
    if (!area || !edge || !avg) return null;
    let floor = area;
    const s = dim.shallowDepth, dd = dim.deepDepth;
    if (dim.profile !== 'flat' && s && dd && dd > s && dim.width) {
      const run = dim.profile === 'hopper' ? (dim.slopeLength || dim.length) : dim.length;
      if (run) floor += dim.width * (Math.sqrt(run ** 2 + (dd - s) ** 2) - run);
    }
    return floor + edge * avg;
  }

  // Indicative access guidance from the narrowest point of the route.
  function machineFor(widthMetres) {
    const w = num(widthMetres);
    if (w === null || w <= 0) return null;
    if (w < 0.75) return { key: 'hand', label: 'Hand dig or conveyor only', note: 'Narrower than a micro digger. Allow for hand digging, a conveyor or crane lift.' };
    if (w < 1.0) return { key: 'micro', label: 'Micro digger (about 0.75 m wide)', note: 'Slow progress; allow extra time for excavation and spoil removal.' };
    if (w < 1.5) return { key: 'mini', label: '1.5 tonne mini digger', note: 'Suitable for most garden pools with a dumper of similar width.' };
    if (w < 2.2) return { key: 'midi', label: '3 tonne digger', note: 'Good access for excavation and tracked dumpers.' };
    return { key: 'large', label: '5 tonne digger and wagon access', note: 'Excellent access; lorries may reach the pool.' };
  }

  function calculate(domestic) {
    const d = normalise(domestic);
    const dim = dimensions(d);
    const t = d.targets;
    const area = surfaceArea(dim);
    const edge = perimeter(dim);
    const avg = averageDepth(dim);
    const volume = area && avg ? area * avg : null;
    const turnover = num(t.turnoverHours) > 0 ? num(t.turnoverHours) : 6;
    const flow = volume ? volume / turnover : null;
    const filterRate = num(t.filterRate) > 0 ? num(t.filterRate) : 30;
    const filterArea = flow ? flow / filterRate : null;
    const filterDiameter = filterArea ? Math.sqrt(4 * filterArea / Math.PI) : null;
    const rise = (num(t.waterTemp) ?? 28) - (num(t.fillTemp) ?? 10);
    const heatUpKwh = volume && rise > 0 ? volume * 1.163 * rise : null;
    const heaterKw = pos(t.heaterKw);
    const surround = num(t.surroundWidth) > 0 ? num(t.surroundWidth) : null;
    const surroundArea = edge && surround ? edge * surround + 4 * surround ** 2 : null;
    const freeboard = 0.15, base = 0.3, overdig = 0.3;
    const digArea = area && edge ? area + edge * overdig + 4 * overdig ** 2 : null;
    const excavation = digArea && avg ? digArea * (avg + freeboard + base) : null;
    const spoil = excavation ? excavation * 1.3 : null;
    const loss = pos(d.pool.waterLoss);
    const result = {
      dim, area: round(area), perimeter: round(edge), averageDepth: round(avg),
      volume: round(volume), litres: volume ? Math.round(volume * 1000) : null, gallons: volume ? Math.round(volume * 1000 / UK_GALLON) : null,
      finishArea: round(finishArea(dim, area, edge, avg)), coping: round(edge),
      turnover, flow: round(flow, 1), filterRate, filterArea: round(filterArea), filterDiameter: filterDiameter ? Math.round(filterDiameter * 1000) : null,
      heatUpKwh: heatUpKwh ? Math.round(heatUpKwh) : null, heatUpHours: heatUpKwh && heaterKw ? Math.round(heatUpKwh / heaterKw) : null, heaterKw, rise,
      surroundWidth: surround, surroundArea: round(surroundArea),
      excavation: round(excavation, 1), spoil: round(spoil, 1), spoilLoads: spoil ? Math.ceil(spoil / 8) : null,
      fillHours: volume ? Math.round(volume * 1000 / 15 / 60) : null,
      lossLitresPerDay: loss && area ? Math.round(area * loss) : null,
      machine: machineFor(toMetres(d.site.accessWidth, d.units)),
      missing: []
    };
    if (!dim.length && dim.shape !== 'custom') result.missing.push('length');
    if (!dim.width && dim.shape !== 'custom') result.missing.push('width');
    if (dim.shape === 'custom' && !dim.areaOverride) result.missing.push('surface area');
    if (!dim.shallowDepth && !dim.deepDepth) result.missing.push('depth');
    return result;
  }

  // --- Ratings, flags and progress -------------------------------------------
  const lightFor = rating => (RATINGS.find(([key]) => key === rating) || [])[2] || 'ni';
  function conditionSummary(domestic) {
    const d = normalise(domestic);
    const counts = { good: 0, fair: 0, poor: 0, failed: 0, na: 0, unrated: 0 };
    CONDITION_ITEMS.forEach(([key]) => { const r = (d.condition[key] || {}).rating; counts[r || 'unrated']++; });
    const light = counts.poor || counts.failed ? 'red' : counts.fair ? 'amber' : counts.good ? 'green' : 'none';
    return { counts, light };
  }

  // Points the office must know before pricing. Each is a plain sentence for the report.
  function flags(domestic) {
    const d = normalise(domestic);
    const calc = calculate(d);
    const s = d.site, out = [];
    const isBuild = d.project.type === 'new-build';
    if (calc.machine && ['hand', 'micro'].includes(calc.machine.key)) out.push(['amber', `Restricted access: ${calc.machine.label.toLowerCase()}. ${calc.machine.note}`]);
    if (s.overhead === 'yes') out.push(['red', 'Overhead cables or obstructions on the access route or over the pool area.']);
    if (s.buriedServices === 'yes' || (isBuild && s.buriedServices !== 'no')) out.push(['amber', s.buriedServices === 'yes' ? 'Buried services are known near the works; locate and mark them before digging.' : 'Buried services have not been confirmed; arrange a CAT scan before digging.']);
    if (s.waterTable === 'yes') out.push(['red', 'High water table suspected: allow for dewatering and a hydrostatic relief valve.']);
    if (s.trees === 'yes') out.push(['amber', 'Trees close to the pool: roots, leaf fall and any protection orders need checking.']);
    if (s.listed === 'yes' || s.conservation === 'yes') out.push(['amber', 'Listed building or conservation area: check planning before committing to the design.']);
    if (s.boundary === 'yes') out.push(['amber', 'Works within 2 m of a boundary: check planning and party-wall requirements.']);
    if (s.supply === 'single' && (d.scope.items['heat-pump'] || d.brief.goals.includes('heating'))) out.push(['amber', 'Single-phase supply: confirm the heat pump size with the electrician.']);
    if (s.spareWay === 'no') out.push(['amber', 'No spare way in the consumer unit: an electrical upgrade may be needed.']);
    if (s.drainage === 'none') out.push(['amber', 'No drain found for emptying the pool or backwash water.']);
    if (calc.lossLitresPerDay && pos(d.pool.waterLoss) > 6) out.push(['red', `Water loss of ${d.pool.waterLoss} mm a day (about ${calc.lossLitresPerDay} litres) is more than evaporation alone; recommend a leak test.`]);
    const failed = CONDITION_ITEMS.filter(([key]) => ['poor', 'failed'].includes((d.condition[key] || {}).rating)).map(([, label]) => label.toLowerCase());
    if (failed.length) out.push(['red', `Poor or failed condition: ${failed.join(', ')}.`]);
    return out;
  }

  function progress(record) {
    const d = normalise(record && record.domestic);
    const calc = calculate(d);
    const isRefurb = d.pool.exists && d.project.type !== 'new-build';
    const steps = [
      ['project', 'Project', !!d.project.type && !!d.project.siteAddress.trim()],
      ['brief', 'Client brief', d.brief.goals.length > 0 || !!d.brief.notes.trim()],
      ['pool', 'Pool and measurements', calc.missing.length === 0],
      ['condition', 'Condition', !isRefurb || CONDITION_ITEMS.some(([key]) => (d.condition[key] || {}).rating)],
      ['plant', 'Plant and equipment', d.equipment.length > 0 || !!d.plant.location.trim() || d.project.type === 'new-build'],
      ['site', 'Site and access', !!d.site.accessWidth || !!d.site.notes.trim()],
      ['scope', 'Scope and next steps', Object.keys(d.scope.items).length > 0 || d.scope.nextSteps.length > 0]
    ];
    return { steps, done: steps.filter(step => step[2]).length, total: steps.length };
  }

  function photoGroups(record) {
    const d = normalise(record && record.domestic);
    const groups = [];
    const add = (key, title, photos) => { const list = arr(photos).filter(p => p && typeof p.image === 'string' && p.image); if (list.length) groups.push({ key, title, photos: list }); };
    add('pool', 'The pool', d.pool.photos);
    CONDITION_ITEMS.forEach(([key, label]) => add(`condition-${key}`, label, (d.condition[key] || {}).photos));
    d.equipment.forEach((row, i) => add(`equipment-${row.id || i}`, [row.type, row.make, row.model].filter(Boolean).join(' '), row.photos));
    add('plant', 'Plant room', d.plant.photos);
    add('site', 'Site and access', d.site.photos);
    add('sketches', 'Sketches', d.sketches);
    return groups;
  }

  // Quote Studio pool layout from the survey (metres). Hopper profiles use the Quote Studio hopper shape.
  function quoteLayout(domestic) {
    const d = normalise(domestic);
    const dim = dimensions(d);
    const shape = dim.shape === 'rectangle' && dim.profile === 'hopper' ? 'hopper' : dim.shape;
    const r = v => v === null ? null : round(v, 2);
    const layout = { shape, length: r(dim.length) || 10, width: r(dim.width) || 4, shallowDepth: r(dim.shallowDepth) || 1.1,
      deepDepth: r(dim.deepDepth || dim.shallowDepth) || 1.8, shallowLength: r(dim.shallowLength) || 3, slopeLength: r(dim.slopeLength) || 3,
      customPoints: [], components: [] };
    const calc = calculate(d);
    layout.notes = [`From site survey: ${calc.area ? `${calc.area} m² surface` : 'area to confirm'}, ${calc.volume ? `${calc.volume} m³ (${calc.litres.toLocaleString('en-GB')} litres)` : 'volume to confirm'}.`, d.pool.notes].filter(Boolean).join(' ');
    return layout;
  }

  function scopeLines(domestic) {
    const d = normalise(domestic);
    const lines = SCOPE.filter(([key]) => d.scope.items[key]).map(([key, label]) => ({ title: label, description: d.scope.items[key].note || '' }));
    d.scope.custom.split('\n').map(line => line.trim()).filter(Boolean).forEach(line => lines.push({ title: line, description: '' }));
    return lines;
  }

  const join = items => items.length <= 1 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  function draftSummary(record) {
    const d = normalise(record && record.domestic);
    const calc = calculate(d);
    const site = (record && record.metadata && record.metadata['site-name']) || 'the property';
    const type = label(PROJECT_TYPES, d.project.type, 'site survey').toLowerCase();
    const parts = [`We visited ${site} to survey for a ${type}.`];
    if (d.brief.goals.length) parts.push(`Your priorities are: ${join(d.brief.goals.map(key => label(GOALS, key).toLowerCase()))}.`);
    const shapeWords = { rectangle: 'rectangular', roman: 'rectangular with a Roman end', oval: 'oval', kidney: 'kidney-shaped', lshape: 'L-shaped', custom: 'freeform' };
    if (calc.area && calc.volume) parts.push(`${d.project.type === 'new-build' ? 'The proposed pool' : 'Your pool'} is ${shapeWords[d.pool.shape]}, with a surface area of ${calc.area} m², and holds about ${calc.litres.toLocaleString('en-GB')} litres.`);
    const cond = conditionSummary(d);
    if (cond.counts.poor + cond.counts.failed) parts.push(`${cond.counts.poor + cond.counts.failed} part${cond.counts.poor + cond.counts.failed === 1 ? ' is' : 's are'} in poor condition or have failed and need attention.`);
    else if (cond.counts.good + cond.counts.fair) parts.push('The parts we inspected are in fair to good condition.');
    const works = scopeLines(d).map(line => line.title.toLowerCase());
    if (works.length) parts.push(`We recommend ${join(works.slice(0, 6))}${works.length > 6 ? ', with the other works listed in this report' : ''}.`);
    const next = d.scope.nextSteps.map(key => label(NEXT_STEPS, key).toLowerCase());
    if (next.length) parts.push(`Next we will ${join(next)}.`);
    return parts.join(' ');
  }

  function label(list, key, fallback = '') { const row = list.find(([k]) => k === key); return row ? row[1] : fallback; }

  return { FT, PROJECT_TYPES, SETTINGS, SHAPES, PROFILES, CONSTRUCTION, STEPS, GOALS, USAGE, RATINGS, CONDITION_ITEMS, EQUIPMENT_TYPES, GROUND, YES_NO, SCOPE, NEXT_STEPS,
    blank, normalise, createSurvey, isDomestic, toMetres, feetInches, length, convertUnits, dimensions, surfaceArea, perimeter, averageDepth,
    machineFor, calculate, draftSummary, lightFor, conditionSummary, flags, progress, photoGroups, quoteLayout, scopeLines, label };
});
