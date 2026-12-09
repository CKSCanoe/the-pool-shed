// Domestic site survey screens (refurbishments and new builds). Loaded by Babel before the main
// audit script; the main script calls window.PoolDomesticUI(deps) once its shared helpers exist.
window.PoolDomesticUI = deps => {
    const { React, survey: S, PhotoThumb, PhotoEditTools, ImageUpload, AudioButton, addPhotoFiles, reportStudio, formatDate } = deps;
    const { useState, useRef, useEffect } = React;

    const Field = ({ label, hint, children, wide }) => (
        <label className={`ds-field ${wide ? 'ds-wide' : ''}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
    );
    const Text = ({ value, onChange, placeholder, type = 'text', ...rest }) => <input type={type} value={value ?? ''} onChange={e => onChange(e.target.value)} placeholder={placeholder} {...rest} />;
    const Select = ({ value, onChange, options, empty = 'Choose…', ...rest }) => (
        <select value={value ?? ''} onChange={e => onChange(e.target.value)} {...rest}>
            {empty !== null && <option value="">{empty}</option>}
            {options.map(option => Array.isArray(option) ? <option key={option[0]} value={option[0]}>{option[1]}</option> : <option key={option} value={option}>{option}</option>)}
        </select>
    );
    const Notes = ({ value, onChange, placeholder, rows = 3, label }) => (
        <div className="ds-notes">
            <textarea rows={rows} value={value || ''} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={label} />
            <AudioButton onTranscript={text => onChange([value, text].filter(Boolean).join(' '))} />
        </div>
    );
    const Measure = ({ label, value, onChange, units, hint, testId }) => (
        <Field label={label} hint={hint}>
            <span className="ds-measure"><input inputMode="decimal" value={value ?? ''} onChange={e => onChange(e.target.value.replace(/[^0-9.,]/g, ''))} data-measure={testId} aria-label={label} /><em>{units === 'ft' ? 'ft' : 'm'}</em></span>
        </Field>
    );
    const Section = ({ id, number, title, intro, children, done }) => (
        <section className="audit-section ds-section" id={`ds-${id}`}>
            <div className="audit-section-header"><div><small>{String(number).padStart(2, '0')} · {done ? 'COMPLETE' : 'TO DO'}</small><h2>{title}</h2></div>{intro && <span className="eyebrow">{intro}</span>}</div>
            <div className="ds-body">{children}</div>
        </section>
    );
    const Chips = ({ options, selected, onToggle, name }) => (
        <div className="ds-chips" role="group" aria-label={name}>
            {options.map(([key, text]) => <button type="button" key={key} className={`ds-chip ${selected.includes(key) ? 'on' : ''}`} aria-pressed={selected.includes(key)} onClick={() => onToggle(key)}>{selected.includes(key) ? '✓ ' : ''}{text}</button>)}
        </div>
    );
    const toggle = (list, key) => list.includes(key) ? list.filter(k => k !== key) : [...list, key];
    const fmt = (value, unit, dp = 2) => value === null || value === undefined ? '—' : `${Number(value).toLocaleString('en-GB', { maximumFractionDigits: dp })}${unit ? ` ${unit}` : ''}`;

    // --- Pool drawing (plan and side profile) --------------------------------
    const planPath = (dim, w, h) => {
        const L = dim.length || 10, W = dim.width || 5;
        const extraL = dim.shape === 'roman' ? (dim.romanRadius || W / 4) : 0;
        const extraW = dim.shape === 'lshape' ? (dim.width2 || 0) : 0;
        const scale = Math.min((w - 70) / (L + extraL), (h - 50) / (W + extraW));
        const pw = L * scale, ph = W * scale, x = 40, y = 20;
        if (dim.shape === 'oval') return { d: `M${x} ${y + ph / 2} a${pw / 2} ${ph / 2} 0 1 0 ${pw} 0 a${pw / 2} ${ph / 2} 0 1 0 ${-pw} 0Z`, pw, ph, x, y, scale };
        if (dim.shape === 'kidney') {
            const b = (dim.widthB || W * 0.75) / W * ph;
            return { d: `M${x + pw * 0.15} ${y} C${x + pw * 0.55} ${y - ph * 0.08} ${x + pw * 0.6} ${y + ph * 0.3} ${x + pw * 0.85} ${y + ph * 0.12} C${x + pw * 1.05} ${y} ${x + pw * 1.05} ${y + ph} ${x + pw * 0.8} ${y + ph} C${x + pw * 0.55} ${y + ph} ${x + pw * 0.2} ${y + ph} ${x + pw * 0.06} ${y + ph * 0.8} C${x - pw * 0.04} ${y + ph * 0.6} ${x - pw * 0.02} ${y + (ph - b) * 0.3} ${x + pw * 0.15} ${y}Z`, pw, ph, x, y, scale };
        }
        if (dim.shape === 'custom') return { d: `M${x + pw * 0.1} ${y} Q${x + pw * 0.5} ${y - ph * 0.1} ${x + pw * 0.9} ${y + ph * 0.05} Q${x + pw * 1.05} ${y + ph * 0.5} ${x + pw * 0.85} ${y + ph} Q${x + pw * 0.4} ${y + ph * 1.08} ${x + pw * 0.05} ${y + ph * 0.85} Q${x - pw * 0.06} ${y + ph * 0.4} ${x + pw * 0.1} ${y}Z`, pw, ph, x, y, scale };
        let d = `M${x} ${y} H${x + pw} V${y + ph} H${x} Z`;
        if (dim.shape === 'roman') { const r = (dim.romanRadius || W / 4) * scale; d = `M${x} ${y} H${x + pw} V${y + ph / 2 - r} A${r} ${r} 0 0 1 ${x + pw} ${y + ph / 2 + r} V${y + ph} H${x} Z`; }
        if (dim.shape === 'lshape' && dim.length2 && dim.width2) { const l2 = dim.length2 * scale, w2 = dim.width2 * scale; d = `M${x} ${y} H${x + pw} V${y + ph} H${x + l2} V${y + ph + w2} H${x} Z`; }
        return { d, pw, ph, x, y, scale };
    };
    const PoolDiagram = ({ domestic, calc }) => {
        const dim = calc.dim;
        const plan = planPath(dim, 380, 210);
        const L = dim.length, W = dim.width, s = dim.shallowDepth, dd = dim.deepDepth || dim.shallowDepth;
        const profileTop = 18, profW = 300, maxDepth = Math.max(dd || 2, s || 1, 1), depthScale = 70 / maxDepth;
        let floor = '';
        if (dim.profile === 'hopper' && L && dim.shallowLength) {
            const a = 40 + profW * Math.min(dim.shallowLength / L, 1), b = 40 + profW * Math.min(((dim.shallowLength || 0) + (dim.slopeLength || 0)) / L, 1);
            floor = `L${a} ${profileTop + (s || 1) * depthScale} L${b} ${profileTop + (dd || 1) * depthScale} L${40 + profW} ${profileTop + (dd || 1) * depthScale}`;
        } else floor = `L${40 + profW} ${profileTop + ((dim.profile === 'flat' ? s : dd) || 1) * depthScale}`;
        return (
            <figure className="ds-diagram" aria-label="Pool plan and side profile">
                <svg viewBox="0 0 380 210" role="img" aria-label="Plan view">
                    <path d={plan.d} fill="#dff1f5" stroke="#0f5965" strokeWidth="2.5" />
                    {L && <g><line x1={plan.x} y1={plan.y + plan.ph + 16} x2={plan.x + plan.pw} y2={plan.y + plan.ph + 16} stroke="#41526a" markerEnd="url(#ds-arrow)" markerStart="url(#ds-arrow)" /><text x={plan.x + plan.pw / 2} y={plan.y + plan.ph + 30} textAnchor="middle">{S.length(L, 2)}</text></g>}
                    {W && <g><line x1={plan.x - 14} y1={plan.y} x2={plan.x - 14} y2={plan.y + plan.ph} stroke="#41526a" markerEnd="url(#ds-arrow)" markerStart="url(#ds-arrow)" /><text x={plan.x - 20} y={plan.y + plan.ph / 2} textAnchor="middle" transform={`rotate(-90 ${plan.x - 20} ${plan.y + plan.ph / 2})`}>{S.length(W, 2)}</text></g>}
                    <defs><marker id="ds-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="#41526a" /></marker></defs>
                    {!L && <text x="190" y="110" textAnchor="middle">Enter the length and width</text>}
                </svg>
                <svg viewBox="0 0 380 110" role="img" aria-label="Side profile">
                    <path d={`M40 ${profileTop} ${floor} L${40 + profW} ${profileTop} Z`} fill="#c9e7ee" stroke="#0f5965" strokeWidth="2" />
                    <line x1="34" y1={profileTop} x2={46 + profW} y2={profileTop} stroke="#2a7f96" strokeDasharray="4 3" />
                    <text x="40" y="12">Shallow {s ? S.length(s, 2) : '—'}</text>
                    <text x={40 + profW} y="12" textAnchor="end">Deep {dd ? S.length(dd, 2) : '—'}</text>
                </svg>
                <figcaption>{S.label(S.SHAPES, dim.shape)} · {S.label(S.PROFILES, dim.profile)}. Drawing not to scale for freeform shapes.</figcaption>
            </figure>
        );
    };

    const Figures = ({ calc, domestic, onTargets, isBuild }) => {
        const t = domestic.targets;
        const rows = [
            ['Surface area', fmt(calc.area, 'm²')],
            ['Perimeter (coping length)', fmt(calc.perimeter, 'm')],
            ['Average depth', calc.averageDepth ? S.length(calc.averageDepth) : '—'],
            ['Water volume', calc.volume ? `${fmt(calc.volume, 'm³')} · ${fmt(calc.litres, 'litres', 0)} · ${fmt(calc.gallons, 'gallons', 0)}` : '—'],
            ['Liner or finish area (approx.)', fmt(calc.finishArea, 'm²')],
            [`Flow for a ${calc.turnover} hour turnover`, fmt(calc.flow, 'm³/h', 1)],
            [`Filter area at ${calc.filterRate} m³/h/m²`, calc.filterArea ? `${fmt(calc.filterArea, 'm²')} · about ${calc.filterDiameter} mm diameter` : '—'],
            [`Heat-up from ${t.fillTemp}°C to ${t.waterTemp}°C`, calc.heatUpKwh ? `${fmt(calc.heatUpKwh, 'kWh', 0)}${calc.heatUpHours ? ` · about ${calc.heatUpHours} hours with ${calc.heaterKw} kW` : ''}` : '—'],
            [`Surround at ${calc.surroundWidth || '—'} m wide`, fmt(calc.surroundArea, 'm²')],
            ['Time to fill from a hose (15 l/min)', calc.fillHours ? `about ${calc.fillHours} hours` : '—'],
            ...(isBuild ? [['Excavation (incl. working space)', fmt(calc.excavation, 'm³', 1)], ['Spoil to remove (bulked)', calc.spoil ? `${fmt(calc.spoil, 'm³', 1)} · about ${calc.spoilLoads} lorry loads` : '—']] : []),
            ...(calc.lossLitresPerDay ? [['Water lost per day', `about ${fmt(calc.lossLitresPerDay, 'litres', 0)}`]] : [])
        ];
        return (
            <div className="ds-figures">
                <div className="ds-figures-head"><strong>Calculated for you</strong><small>Indicative figures for quoting. Final design confirms sizes.</small></div>
                {calc.missing.length > 0 && <p className="ds-missing">Still needed: {calc.missing.join(', ')}.</p>}
                <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd data-figure={k}>{v}</dd></div>)}</dl>
                <details className="ds-assumptions"><summary>Assumptions</summary>
                    <div className="ds-grid">
                        <Field label="Turnover (hours)"><Text value={t.turnoverHours} onChange={v => onTargets({ turnoverHours: v })} inputMode="decimal" /></Field>
                        <Field label="Filter rate (m³/h per m²)"><Text value={t.filterRate} onChange={v => onTargets({ filterRate: v })} inputMode="decimal" /></Field>
                        <Field label="Target water °C"><Text value={t.waterTemp} onChange={v => onTargets({ waterTemp: v })} inputMode="decimal" /></Field>
                        <Field label="Fill water °C"><Text value={t.fillTemp} onChange={v => onTargets({ fillTemp: v })} inputMode="decimal" /></Field>
                        <Field label="Heater output (kW)"><Text value={t.heaterKw} onChange={v => onTargets({ heaterKw: v })} inputMode="decimal" placeholder="Optional" /></Field>
                        <Field label="Surround width (m)"><Text value={t.surroundWidth} onChange={v => onTargets({ surroundWidth: v })} inputMode="decimal" /></Field>
                    </div>
                </details>
            </div>
        );
    };

    const Rating = ({ value, onChange, label }) => (
        <div className="ds-rating" role="radiogroup" aria-label={label}>
            {S.RATINGS.map(([key, text, light]) => <button type="button" key={key} role="radio" aria-checked={value === key} className={`ds-rate ${light} ${value === key ? 'on' : ''}`} onClick={() => onChange(value === key ? '' : key)}>{text}</button>)}
        </div>
    );

    const PhotoField = ({ photos, onChange, onPersist, itemId, itemLabel, sectionTitle }) => (
        <ImageUpload photos={photos || []} onChange={onChange} onPersist={onPersist} sectionTitle={sectionTitle} itemId={itemId} itemLabel={itemLabel} />
    );

    // --- Sketch pad: draw on the iPad, saved as a photo of the survey --------
    const SketchPad = ({ onSave }) => {
        const canvasRef = useRef(null);
        const drawing = useRef(false);
        const strokes = useRef([]);
        const [colour, setColour] = useState('#0f2a44');
        const [count, setCount] = useState(0);
        const [busy, setBusy] = useState(false);
        const [message, setMessage] = useState('');
        const paint = () => {
            const canvas = canvasRef.current; if (!canvas) return;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = '#e6edf3'; ctx.lineWidth = 1;
            for (let x = 0; x < canvas.width; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
            for (let y = 0; y < canvas.height; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }
            strokes.current.forEach(stroke => {
                ctx.strokeStyle = stroke.colour; ctx.lineWidth = stroke.colour === '#ffffff' ? 18 : 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
                ctx.beginPath(); stroke.points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
            });
        };
        useEffect(paint, []);
        const point = event => { const rect = canvasRef.current.getBoundingClientRect(); return [(event.clientX - rect.left) * canvasRef.current.width / rect.width, (event.clientY - rect.top) * canvasRef.current.height / rect.height]; };
        const down = event => { event.preventDefault(); canvasRef.current.setPointerCapture?.(event.pointerId); drawing.current = true; strokes.current.push({ colour, points: [point(event)] }); paint(); };
        const move = event => { if (!drawing.current) return; strokes.current[strokes.current.length - 1].points.push(point(event)); paint(); };
        const up = () => { if (drawing.current) { drawing.current = false; setCount(strokes.current.length); } };
        const undo = () => { strokes.current.pop(); setCount(strokes.current.length); paint(); };
        const clear = () => { strokes.current = []; setCount(0); paint(); };
        const save = async () => {
            if (!strokes.current.length) return;
            setBusy(true); setMessage('');
            try {
                const blob = await new Promise(resolve => canvasRef.current.toBlob(resolve, 'image/png'));
                await onSave(new File([blob], `sketch-${Date.now()}.png`, { type: 'image/png' }));
                clear(); setMessage('Sketch saved to the survey.');
            } catch (error) { setMessage(error.message || 'The sketch could not be saved.'); }
            finally { setBusy(false); }
        };
        return (
            <div className="ds-sketch">
                <div className="ds-sketch-tools">
                    {[['#0f2a44', 'Pen'], ['#c42730', 'Red'], ['#2563a0', 'Blue'], ['#ffffff', 'Eraser']].map(([value, text]) => <button type="button" key={value} className={`ds-pen ${colour === value ? 'on' : ''}`} onClick={() => setColour(value)} aria-pressed={colour === value}><i style={{ background: value }} />{text}</button>)}
                    <button type="button" className="button soft" onClick={undo} disabled={!count}>Undo</button>
                    <button type="button" className="button soft" onClick={clear} disabled={!count}>Clear</button>
                    <button type="button" className="button primary" onClick={save} disabled={!count || busy}>{busy ? 'Saving…' : 'Save sketch'}</button>
                </div>
                <canvas ref={canvasRef} width="1200" height="700" className="ds-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} aria-label="Sketch pad: draw the garden, pool position, access route and services" />
                {message && <p className="ds-message" role="status">{message}</p>}
            </div>
        );
    };

    // --- The survey ------------------------------------------------------------
    const DomesticSurvey = ({ record, onDomestic, onMetadata, onPersist, customer }) => {
        const d = S.normalise(record.domestic);
        const calc = S.calculate(d);
        const flags = S.flags(d);
        const prog = S.progress(record);
        const done = Object.fromEntries(prog.steps.map(([key, , ok]) => [key, ok]));
        const set = (group, patch) => onDomestic(prev => ({ ...prev, [group]: { ...prev[group], ...patch } }));
        const isBuild = d.project.type === 'new-build';
        const isRefurb = !isBuild && d.pool.exists;
        const units = d.units;
        const measure = (key, label, hint) => <Measure key={key} label={label} hint={hint} units={units} value={d.pool[key]} onChange={v => set('pool', { [key]: v })} testId={key} />;
        const condition = (key, patch) => onDomestic(prev => ({ ...prev, condition: { ...prev.condition, [key]: { ...(prev.condition[key] || { rating: '', note: '', photos: [] }), ...patch } } }));
        const equipment = (index, patch) => onDomestic(prev => ({ ...prev, equipment: prev.equipment.map((row, i) => i === index ? { ...row, ...patch } : row) }));
        const addEquipment = () => onDomestic(prev => ({ ...prev, equipment: [...prev.equipment, { id: `eq-${Date.now().toString(36)}`, type: 'Pump', make: '', model: '', rating: '', age: '', condition: '', keep: '', note: '', photos: [] }] }));
        const scopeItem = (key, patch) => onDomestic(prev => {
            const items = { ...prev.scope.items };
            const next = { ...(items[key] || { selected: false, note: '' }), ...patch };
            if (next.selected) items[key] = next; else delete items[key];
            return { ...prev, scope: { ...prev.scope, items } };
        });
        const saveSketch = async file => {
            const [photo] = await addPhotoFiles([file], { itemId: 'sketch', itemLabel: 'Site sketch', sectionTitle: 'Sketches' });
            onDomestic(prev => ({ ...prev, sketches: [...prev.sketches, { ...photo, caption: 'Site sketch' }] }));
            await onPersist();
        };
        const machine = calc.machine;
        const yn = (key, label, hint) => <Field key={key} label={label} hint={hint}><Select value={d.site[key]} onChange={v => set('site', { [key]: v })} options={S.YES_NO.slice(1)} empty="Not checked" /></Field>;
        const sitePlaceholder = customer?.address ? `Customer address: ${customer.address}` : 'Address of the pool';
        return (
            <div className="space-y-5 pb-24 ds-survey">
                <div className="survey-hero ds-hero"><div>
                    <span className="eyebrow">DOMESTIC SITE SURVEY · {S.label(S.PROJECT_TYPES, d.project.type, 'First visit').toUpperCase()}</span>
                    <h2>{record.metadata['site-name'] || 'New site survey'}</h2>
                    <p>{record.metadata['visit-date'] ? formatDate(record.metadata['visit-date']) : 'Visit date to be entered'} · {record.metadata.inspector || 'Surveyor to be entered'} · {prog.done} of {prog.total} sections complete</p>
                    <div className="visit-meter"><span style={{ width: `${Math.round(prog.done / prog.total * 100)}%` }} /></div>
                </div>
                    <div className="ds-units" role="group" aria-label="Measurement units">
                        <span>Measure in</span>
                        {[['m', 'Metres'], ['ft', 'Feet']].map(([key, text]) => <button type="button" key={key} className={units === key ? 'on' : ''} aria-pressed={units === key} onClick={() => onDomestic(prev => S.convertUnits(prev, key))}>{text}</button>)}
                    </div>
                </div>
                <nav className="section-jump" aria-label="Jump to survey section">
                    {[['project', 'Project'], ['brief', 'Brief'], ['pool', 'Pool'], ...(isRefurb ? [['condition', 'Condition']] : []), ['plant', 'Plant'], ['site', 'Site and access'], ['sketch', 'Sketch'], ['scope', 'Scope']].map(([key, text]) => <a key={key} href={`#ds-${key}`} className={done[key] ? 'ds-done' : ''}>{done[key] ? '✓ ' : ''}{text}</a>)}
                </nav>

                <Section id="project" number={1} title="Visit and project" intro="Who, where and what" done={done.project}>
                    <div className="ds-cards" role="radiogroup" aria-label="Project type">
                        {S.PROJECT_TYPES.map(([key, text]) => <button type="button" role="radio" aria-checked={d.project.type === key} key={key} className={`ds-card ${d.project.type === key ? 'on' : ''}`} onClick={() => set('project', { type: key })}><strong>{text}</strong></button>)}
                    </div>
                    <div className="ds-grid">
                        <Field label="Site or client name"><Text value={record.metadata['site-name']} onChange={v => onMetadata('site-name', v)} /></Field>
                        <Field label="Visit date"><Text type="date" value={record.metadata['visit-date']} onChange={v => onMetadata('visit-date', v)} /></Field>
                        <Field label="Surveyor"><Text value={record.metadata.inspector} onChange={v => onMetadata('inspector', v)} /></Field>
                        <Field label="Pool setting"><Select value={d.project.setting} onChange={v => set('project', { setting: v })} options={S.SETTINGS} empty={null} /></Field>
                        <Field label="Site address" wide><Text value={d.project.siteAddress} onChange={v => set('project', { siteAddress: v })} placeholder={sitePlaceholder} />{customer?.address && !d.project.siteAddress && <button type="button" className="ds-link" onClick={() => set('project', { siteAddress: customer.address })}>Use the customer address</button>}</Field>
                        <Field label="Contact on the day"><Text value={d.project.onSiteContact} onChange={v => set('project', { onSiteContact: v })} /></Field>
                        <Field label="Contact phone"><Text type="tel" value={d.project.contactPhone} onChange={v => set('project', { contactPhone: v })} /></Field>
                        <Field label="Decision makers" hint="Who needs to agree the quote?"><Text value={d.project.decisionMakers} onChange={v => set('project', { decisionMakers: v })} /></Field>
                        <Field label="When do they want it finished?"><Text value={d.project.timescale} onChange={v => set('project', { timescale: v })} placeholder="For example: ready for May half term" /></Field>
                        <Field label="Budget in mind" hint="Office only. Not printed on the client report."><Text value={d.project.budget} onChange={v => set('project', { budget: v })} placeholder="For example: £40k to £50k" /></Field>
                        <Field label="How did they find us?"><Text value={d.project.referral} onChange={v => set('project', { referral: v })} /></Field>
                    </div>
                </Section>

                <Section id="brief" number={2} title="What the client wants" intro="In their words" done={done.brief}>
                    <Chips name="Client goals" options={S.GOALS} selected={d.brief.goals} onToggle={key => set('brief', { goals: toggle(d.brief.goals, key) })} />
                    <div className="ds-grid">
                        <Field label="When is the pool used?"><Select value={d.brief.usage} onChange={v => set('brief', { usage: v })} options={S.USAGE} /></Field>
                        <Field label="Who uses it?"><Text value={d.brief.users} onChange={v => set('brief', { users: v })} placeholder="Family with young children, lane swimming, grandchildren…" /></Field>
                        <Field label="The brief" wide><Notes label="The brief" value={d.brief.notes} onChange={v => set('brief', { notes: v })} rows={4} placeholder="What they want to change, what annoys them about the pool now, must-haves and nice-to-haves." /></Field>
                    </div>
                </Section>

                <Section id="pool" number={3} title={isBuild ? 'The proposed pool' : 'The pool and its measurements'} intro="Measure water depth from the water line" done={done.pool}>
                    {!isBuild && <label className="ds-check"><input type="checkbox" checked={d.pool.exists} onChange={e => set('pool', { exists: e.target.checked })} /> There is an existing pool</label>}
                    <div className="ds-cards ds-shapes" role="radiogroup" aria-label="Pool shape">
                        {S.SHAPES.map(([key, text]) => <button type="button" role="radio" aria-checked={d.pool.shape === key} key={key} className={`ds-card ${d.pool.shape === key ? 'on' : ''}`} onClick={() => set('pool', { shape: key })}>
                            <svg viewBox="0 0 60 34" aria-hidden="true"><path d={planPath({ shape: key, length: 10, width: 5, romanRadius: 1.4, length2: 4, width2: 2.5, widthB: 3.6 }, 124, 80).d} transform="translate(-36 -17)" fill="#dff1f5" stroke="#0f5965" strokeWidth="3" /></svg>
                            <strong>{text}</strong></button>)}
                    </div>
                    <div className="ds-pool-layout">
                        <div className="ds-grid">
                            {measure('length', 'Length', d.pool.shape === 'kidney' ? 'End to end' : d.pool.shape === 'lshape' ? 'Main pool' : '')}
                            {measure('width', d.pool.shape === 'kidney' ? 'Width (wide end)' : 'Width', d.pool.shape === 'lshape' ? 'Main pool' : '')}
                            {d.pool.shape === 'kidney' && measure('widthB', 'Width (narrow end)')}
                            {d.pool.shape === 'roman' && measure('romanRadius', 'Roman end radius', 'How far the curved end projects')}
                            {d.pool.shape === 'lshape' && measure('length2', 'Leg length')}
                            {d.pool.shape === 'lshape' && measure('width2', 'Leg width')}
                            {d.pool.shape === 'custom' && <Field label={`Surface area (${units === 'ft' ? 'sq ft' : 'm²'})`} hint="Measure on site or from a drawing"><Text inputMode="decimal" value={d.pool.areaOverride} onChange={v => set('pool', { areaOverride: v })} /></Field>}
                            {['custom', 'kidney'].includes(d.pool.shape) && measure('perimeterOverride', 'Perimeter (if measured)', 'Coping length round the pool')}
                            <Field label="Depth profile"><Select value={d.pool.profile} onChange={v => set('pool', { profile: v })} options={S.PROFILES} empty={null} /></Field>
                            {measure('shallowDepth', d.pool.profile === 'flat' ? 'Water depth' : 'Shallow end depth')}
                            {d.pool.profile !== 'flat' && measure('deepDepth', 'Deep end depth')}
                            {d.pool.profile === 'hopper' && measure('shallowLength', 'Length of shallow end')}
                            {d.pool.profile === 'hopper' && measure('slopeLength', 'Length of the slope')}
                            <Field label="Construction"><Select value={d.pool.construction} onChange={v => set('pool', { construction: v })} options={S.CONSTRUCTION} /></Field>
                            <Field label="Steps"><Select value={d.pool.steps} onChange={v => set('pool', { steps: v })} options={S.STEPS} /></Field>
                            {isRefurb && <Field label="Age of pool (years)"><Text inputMode="numeric" value={d.pool.age} onChange={v => set('pool', { age: v })} /></Field>}
                            {isRefurb && <Field label="Water loss (mm per day)" hint="Over 6 mm a day usually means a leak"><Text inputMode="decimal" value={d.pool.waterLoss} onChange={v => set('pool', { waterLoss: v })} /></Field>}
                            <Field label="Pool notes" wide><Notes label="Pool notes" value={d.pool.notes} onChange={v => set('pool', { notes: v })} placeholder="Features, fittings, odd shapes, benches, ledges…" /></Field>
                        </div>
                        <div className="ds-pool-side"><PoolDiagram domestic={d} calc={calc} /><Figures calc={calc} domestic={d} isBuild={isBuild} onTargets={patch => set('targets', patch)} /></div>
                    </div>
                    <PhotoField photos={d.pool.photos} onChange={photos => set('pool', { photos })} onPersist={onPersist} itemId="pool" itemLabel="The pool" sectionTitle="Pool" />
                </Section>

                {isRefurb && <Section id="condition" number={4} title="Condition of the pool" intro="Green good · amber fair · red poor or failed" done={done.condition}>
                    <div className="ds-condition">
                        {S.CONDITION_ITEMS.map(([key, text, hint]) => { const row = d.condition[key] || { rating: '', note: '', photos: [] }; return (
                            <div key={key} className={`ds-cond-row ${S.lightFor(row.rating)}`}>
                                <div className="ds-cond-head"><div><strong>{text}</strong><small>{hint}</small></div><Rating label={text} value={row.rating} onChange={rating => condition(key, { rating })} /></div>
                                <details open={!!row.note || row.photos.length > 0 || ['poor', 'failed'].includes(row.rating)}><summary>{row.note || row.photos.length ? `Note and ${row.photos.length} photo${row.photos.length === 1 ? '' : 's'}` : 'Add a note or photo'}</summary>
                                    <Notes label={`${text} note`} value={row.note} onChange={note => condition(key, { note })} rows={2} placeholder="What you saw" />
                                    <PhotoField photos={row.photos} onChange={photos => condition(key, { photos })} onPersist={onPersist} itemId={`condition-${key}`} itemLabel={text} sectionTitle="Condition" />
                                </details>
                            </div>); })}
                    </div>
                </Section>}

                <Section id="plant" number={isRefurb ? 5 : 4} title={isBuild ? 'Plant room location' : 'Plant room and equipment'} intro="Make, model and size of everything" done={done.plant}>
                    <div className="ds-grid">
                        <Field label="Plant room location"><Text value={d.plant.location} onChange={v => set('plant', { location: v })} placeholder="Garage, shed, under decking, basement…" /></Field>
                        <Measure label="Distance from the pool" units={units} value={d.plant.distance} onChange={v => set('plant', { distance: v })} testId="plant-distance" />
                        <Field label="Main pipe size"><Select value={d.plant.pipeSize} onChange={v => set('plant', { pipeSize: v })} options={['1.5 inch', '2 inch', '50 mm', '63 mm', '75 mm', 'Mixed', 'Not known']} /></Field>
                        <Field label="Plant notes" wide><Notes label="Plant notes" value={d.plant.notes} onChange={v => set('plant', { notes: v })} placeholder="Space, ventilation, valves, condition, what is bypassed…" /></Field>
                    </div>
                    {!isBuild && <div className="ds-equipment">
                        {d.equipment.map((row, index) => <div className="ds-eq" key={row.id || index}>
                            <div className="ds-grid">
                                <Field label="Equipment"><Select value={row.type} onChange={v => equipment(index, { type: v })} options={S.EQUIPMENT_TYPES} empty={null} /></Field>
                                <Field label="Make"><Text value={row.make} onChange={v => equipment(index, { make: v })} /></Field>
                                <Field label="Model"><Text value={row.model} onChange={v => equipment(index, { model: v })} /></Field>
                                <Field label="Size or rating" hint="kW, hp, filter diameter…"><Text value={row.rating} onChange={v => equipment(index, { rating: v })} /></Field>
                                <Field label="Age (years)"><Text inputMode="numeric" value={row.age} onChange={v => equipment(index, { age: v })} /></Field>
                                <Field label="Recommendation"><Select value={row.keep} onChange={v => equipment(index, { keep: v })} options={[['keep', 'Keep'], ['review', 'Service or review'], ['replace', 'Replace']]} /></Field>
                            </div>
                            <Rating label={`${row.type} condition`} value={row.condition} onChange={v => equipment(index, { condition: v })} />
                            <Notes label={`${row.type} note`} value={row.note} onChange={v => equipment(index, { note: v })} rows={2} placeholder="Noise, leaks, error codes, running hours…" />
                            <PhotoField photos={row.photos} onChange={photos => equipment(index, { photos })} onPersist={onPersist} itemId={`equipment-${row.id || index}`} itemLabel={[row.type, row.make].filter(Boolean).join(' ')} sectionTitle="Equipment" />
                            <button type="button" className="ds-link danger" onClick={() => onDomestic(prev => ({ ...prev, equipment: prev.equipment.filter((_, i) => i !== index) }))}>Remove {row.type.toLowerCase()}</button>
                        </div>)}
                        <button type="button" className="button soft" onClick={addEquipment}>+ Add equipment</button>
                    </div>}
                    <PhotoField photos={d.plant.photos} onChange={photos => set('plant', { photos })} onPersist={onPersist} itemId="plant" itemLabel="Plant room" sectionTitle="Plant" />
                </Section>

                <Section id="site" number={isRefurb ? 6 : 5} title="Site and access" intro={isBuild ? 'Critical for a new build' : 'Getting people, plant and materials in'} done={done.site}>
                    <div className="ds-grid">
                        <Measure label="Narrowest point of the access route" units={units} value={d.site.accessWidth} onChange={v => set('site', { accessWidth: v })} testId="access-width" hint={machine ? `${machine.label}. ${machine.note}` : 'Gates, side passages, steps'} />
                        <Measure label="Gate width" units={units} value={d.site.gateWidth} onChange={v => set('site', { gateWidth: v })} testId="gate-width" />
                        <Measure label="Distance from the road to the pool" units={units} value={d.site.routeLength} onChange={v => set('site', { routeLength: v })} testId="route-length" />
                        <Field label="Ground"><Select value={d.site.ground} onChange={v => set('site', { ground: v })} options={S.GROUND} /></Field>
                        <Field label="Garden slope"><Select value={d.site.slope} onChange={v => set('site', { slope: v })} options={['Level', 'Gentle slope', 'Steep slope', 'Terraced']} /></Field>
                        <Field label="Skip and spoil location"><Text value={d.site.spoil} onChange={v => set('site', { spoil: v })} placeholder="Driveway, road (permit), front garden…" /></Field>
                        <Field label="Parking and deliveries"><Text value={d.site.parking} onChange={v => set('site', { parking: v })} /></Field>
                        <Field label="Drain for emptying and backwash"><Select value={d.site.drainage} onChange={v => set('site', { drainage: v })} options={[['foul', 'Foul drain'], ['surface', 'Surface water drain'], ['soakaway', 'Soakaway'], ['none', 'None found'], ['unknown', 'Not known']]} /></Field>
                        {yn('waterTable', 'High water table suspected?')}
                        {yn('trees', 'Trees within 5 m?')}
                        {yn('overhead', 'Overhead cables or obstructions?')}
                        {yn('buriedServices', 'Buried services nearby?', 'Water, gas, electric, drains, oil')}
                        <Field label="Electricity supply"><Select value={d.site.supply} onChange={v => set('site', { supply: v })} options={[['single', 'Single phase'], ['three', 'Three phase'], ['unknown', 'Not known']]} /></Field>
                        {yn('spareWay', 'Spare way in the consumer unit?')}
                        <Measure label="Supply to plant distance" units={units} value={d.site.supplyDistance} onChange={v => set('site', { supplyDistance: v })} testId="supply-distance" />
                        <Field label="Water supply"><Text value={d.site.water} onChange={v => set('site', { water: v })} placeholder="Outside tap, mains pressure…" /></Field>
                        <Field label="Gas available"><Select value={d.site.gas} onChange={v => set('site', { gas: v })} options={S.YES_NO.slice(1)} empty="Not checked" /></Field>
                        {yn('listed', 'Listed building?')}
                        {yn('conservation', 'Conservation area?')}
                        {yn('boundary', 'Within 2 m of a boundary?')}
                        <Field label="Neighbours and working hours"><Text value={d.site.neighbours} onChange={v => set('site', { neighbours: v })} /></Field>
                        <Field label="Site notes" wide><Notes label="Site notes" value={d.site.notes} onChange={v => set('site', { notes: v })} placeholder="Anything that affects price, programme or safety." /></Field>
                    </div>
                    {flags.length > 0 && <div className="ds-flags" role="status"><strong>To allow for when pricing</strong><ul>{flags.map(([light, text]) => <li key={text} className={light}>{text}</li>)}</ul></div>}
                    <PhotoField photos={d.site.photos} onChange={photos => set('site', { photos })} onPersist={onPersist} itemId="site" itemLabel="Site and access" sectionTitle="Site" />
                </Section>

                <Section id="sketch" number={isRefurb ? 7 : 6} title="Sketch the site" intro="Draw with your finger or a pencil" done={d.sketches.length > 0}>
                    <p className="ds-help">Draw the house, garden, pool position, plant room, access route, drains and services. Each saved sketch is added to the report.</p>
                    <SketchPad onSave={saveSketch} />
                    {d.sketches.length > 0 && <div className="ds-sketch-list">{d.sketches.map((photo, index) => <figure key={`${index}-${photo.image.slice(0, 30)}`}>
                        <PhotoThumb photo={photo} alt={`Sketch ${index + 1}`} className="photo-frame-lg" ratio={12 / 7} />
                        <input value={photo.caption || ''} onChange={e => onDomestic(prev => ({ ...prev, sketches: prev.sketches.map((p, i) => i === index ? { ...p, caption: e.target.value } : p) }))} aria-label={`Caption for sketch ${index + 1}`} />
                        <button type="button" className="ds-link danger" onClick={() => onDomestic(prev => ({ ...prev, sketches: prev.sketches.filter((_, i) => i !== index) }))}>Remove sketch</button>
                    </figure>)}</div>}
                </Section>

                <Section id="scope" number={isRefurb ? 8 : 7} title="Recommended works and next steps" intro="Becomes the quote" done={done.scope}>
                    <div className="ds-scope">
                        {S.SCOPE.map(([key, text]) => { const item = d.scope.items[key]; return (
                            <div key={key} className={`ds-scope-row ${item ? 'on' : ''}`}>
                                <label><input type="checkbox" checked={!!item} onChange={e => scopeItem(key, { selected: e.target.checked })} /> {text}</label>
                                {item && <input value={item.note} onChange={e => scopeItem(key, { note: e.target.value })} placeholder="Detail for the quote (size, model, finish…)" aria-label={`${text} detail`} />}
                            </div>); })}
                    </div>
                    <div className="ds-grid">
                        <Field label="Other works (one per line)" wide><textarea rows="3" value={d.scope.custom} onChange={e => set('scope', { custom: e.target.value })} placeholder="Anything not listed above" /></Field>
                    </div>
                    <h3 className="ds-sub">Next steps</h3>
                    <Chips name="Next steps" options={S.NEXT_STEPS} selected={d.scope.nextSteps} onToggle={key => set('scope', { nextSteps: toggle(d.scope.nextSteps, key) })} />
                    <div className="ds-grid">
                        <Field label="Quote promised by"><Text type="date" value={d.scope.quoteBy} onChange={v => set('scope', { quoteBy: v })} /></Field>
                        <Field label="Office notes" hint="Never printed on the client report" wide><Notes label="Office notes" value={d.scope.internalNotes} onChange={v => set('scope', { internalNotes: v })} placeholder="Pricing thoughts, risks, who to send, competitor quotes…" /></Field>
                    </div>
                </Section>
            </div>
        );
    };

    // --- Report tab -----------------------------------------------------------
    const DomesticReport = ({ record, onDomestic, onExport, onCreateQuote, onOpenQuote, quoteBusy, draftSummary }) => {
        const d = S.normalise(record.domestic);
        const calc = S.calculate(d);
        const flags = S.flags(d);
        const cond = S.conditionSummary(d);
        const groups = S.photoGroups(record);
        const lines = S.scopeLines(d);
        const included = groups.reduce((n, g) => n + g.photos.filter(reportStudio.inReport).length, 0);
        const total = groups.reduce((n, g) => n + g.photos.length, 0);
        const savePhotos = (key, next) => onDomestic(prev => {
            if (key === 'pool') return { ...prev, pool: { ...prev.pool, photos: next } };
            if (key === 'plant') return { ...prev, plant: { ...prev.plant, photos: next } };
            if (key === 'site') return { ...prev, site: { ...prev.site, photos: next } };
            if (key === 'sketches') return { ...prev, sketches: next };
            if (key.startsWith('condition-')) { const k = key.slice(10); return { ...prev, condition: { ...prev.condition, [k]: { ...prev.condition[k], photos: next } } }; }
            if (key.startsWith('equipment-')) { const id = key.slice(10); return { ...prev, equipment: prev.equipment.map((row, i) => (row.id || String(i)) === id ? { ...row, photos: next } : row) }; }
            return prev;
        });
        return (
            <div className="report-view space-y-5">
                <div className="section-intro"><span className="eyebrow">CLIENT SURVEY REPORT</span><h2>Survey report and quote</h2><p>Check the summary and photos, download the client report, then start the quote with the measurements and works already filled in.</p></div>
                <section className="report-card ds-report-figures">
                    <header><h3>{S.label(S.PROJECT_TYPES, d.project.type, 'Site survey')} · {S.label(S.SHAPES, d.pool.shape)}</h3><p>{calc.dim.length && calc.dim.width ? `${S.length(calc.dim.length)} × ${S.length(calc.dim.width)}` : 'Measurements to complete'}</p></header>
                    <div className="since-stats">
                        <div className="since-stat"><strong>{calc.area ?? '—'}</strong><span>m² surface</span></div>
                        <div className="since-stat"><strong>{calc.volume ?? '—'}</strong><span>m³ of water{calc.litres ? ` · ${calc.litres.toLocaleString('en-GB')} l` : ''}</span></div>
                        <div className="since-stat"><strong>{calc.flow ?? '—'}</strong><span>m³/h for {calc.turnover} h turnover</span></div>
                        <div className={`since-stat ${cond.light === 'red' ? 'worse' : cond.light === 'amber' ? 'open' : cond.light === 'green' ? 'better' : ''}`}><strong>{cond.counts.poor + cond.counts.failed}</strong><span>poor or failed items</span></div>
                    </div>
                </section>
                {flags.length > 0 && <div className="ds-flags"><strong>To allow for when pricing</strong><ul>{flags.map(([light, text]) => <li key={text} className={light}>{text}</li>)}</ul></div>}
                <section className="report-card">
                    <header><h3>Summary for the client</h3><p>Opens the report. Left blank, the report writes one from the survey.</p></header>
                    <div className="mission-grid">
                        <label className="mission-field mission-wide"><span>Summary</span><textarea rows="5" value={d.scope.clientSummary} onChange={e => onDomestic(prev => ({ ...prev, scope: { ...prev.scope, clientSummary: e.target.value } }))} placeholder={draftSummary(record)} /></label>
                        <div className="mission-wide draft-row"><button type="button" className="button soft" onClick={() => { if (d.scope.clientSummary.trim() && !window.confirm('Replace the text you have written with a fresh draft?')) return; onDomestic(prev => ({ ...prev, scope: { ...prev.scope, clientSummary: draftSummary(record) } })); }}>Draft from survey</button></div>
                    </div>
                </section>
                <section className="report-card">
                    <header><h3>Quote</h3><p>{lines.length ? `${lines.length} recommended work${lines.length === 1 ? '' : 's'} will be added as lines for you to price, with the pool layout and measurements.` : 'Tick the recommended works on the survey to add them as quote lines.'}</p></header>
                    <div className="report-export">
                        {d.quoteId ? <><button type="button" className="button primary" onClick={() => onOpenQuote(d.quoteId)}>Open quote {d.quoteId}</button><span>Created from this survey.</span></> :
                            <><button type="button" className="button primary" disabled={quoteBusy} onClick={onCreateQuote}>{quoteBusy ? 'Creating…' : 'Create quote from this survey'}</button><span>Starts a draft in Quotes; nothing is sent to the client.</span></>}
                    </div>
                </section>
                <section className="report-card">
                    <header><h3>Report photographs</h3><p>{total ? `${included} of ${total} photos and sketches will be in the report. Rotate, brighten, resize or leave out; the original is kept.` : 'No photographs or sketches yet.'}</p></header>
                    {groups.map(group => <div key={group.key} className="rp-group">
                        <div className="rp-group-head"><div><strong>{group.title}</strong></div></div>
                        <div className="rp-photo-grid">{group.photos.map((photo, index) => <figure key={`${index}-${photo.image.slice(0, 40)}`} className={`rp-photo ${reportStudio.inReport(photo) ? '' : 'is-excluded'}`}>
                            <PhotoThumb photo={photo} alt={`${group.title} photo ${index + 1}`} className="photo-frame-lg" ratio={4 / 3} />
                            <figcaption>
                                <input value={photo.caption || ''} maxLength="240" onChange={e => savePhotos(group.key, group.photos.map((p, i) => i === index ? { ...p, caption: e.target.value } : p))} placeholder="Caption shown in the report" aria-label={`Caption for ${group.title} photo ${index + 1}`} />
                                <PhotoEditTools photo={photo} full label={`${group.title} photo ${index + 1}`} onChange={next => savePhotos(group.key, group.photos.map((p, i) => i === index ? next : p))} />
                            </figcaption>
                        </figure>)}</div>
                    </div>)}
                </section>
                <div className="report-export"><button type="button" className="button primary" onClick={onExport}>Download survey report (PDF)</button><span>The budget and office notes are never printed.</span></div>
            </div>
        );
    };

    return { DomesticSurvey, DomesticReport, PoolDiagram };
};
