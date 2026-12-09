// Pool Shed v1.144 — pages and visit tools shared by commercial audits and domestic site surveys.
// window.PoolAuditPagesUI(deps) returns React components. deps: { React, extras, auditModel, checklist, survey, PhotoThumb,
// addPhotoFiles, photoUrl, formatDate }.
window.PoolAuditPagesUI = function (deps) {
    const { React, extras: X, auditModel, checklist, survey: S, PhotoThumb, addPhotoFiles, photoUrl, formatDate } = deps;
    const { useState, useRef, useEffect, useMemo } = React;
    const date = value => (value ? formatDate(value) : '—');
    const kindName = record => (S.isDomestic(record) ? 'Domestic survey' : 'Commercial audit');

    const Light = ({ light, title }) => <span className={`pv-light ${light || 'none'}`} title={title} aria-hidden={title ? undefined : 'true'} />;
    const StageChip = ({ stage }) => <span className={`pv-stage ${stage}`}>{X.stageLabel(stage)}</span>;
    const Kpi = ({ label, value, note, tone, onClick }) => (
        <button type="button" className={`pv-kpi ${tone || ''}`} onClick={onClick} disabled={!onClick}><small>{label}</small><strong>{value}</strong>{note && <span>{note}</span>}</button>
    );
    const Empty = ({ title, children }) => <div className="pv-empty"><strong>{title}</strong><p>{children}</p></div>;

    // ---------- New visit: choose the customer ----------
    const NewVisitDialog = ({ kind, customers, onCancel, onStart }) => {
        const [q, setQ] = useState('');
        const input = useRef(null);
        useEffect(() => { input.current && input.current.focus(); }, []);
        const list = customers.filter(c => !q || `${c.name} ${c.code || ''} ${c.address || ''}`.toLowerCase().includes(q.toLowerCase())).slice(0, 40);
        return (
            <div className="audit-dialog-backdrop" role="presentation" onKeyDown={e => e.key === 'Escape' && onCancel()}>
                <div className="audit-dialog pv-new" role="dialog" aria-modal="true" aria-labelledby="pv-new-title">
                    <h3 id="pv-new-title">{kind === 'domestic' ? 'New domestic site survey' : 'New commercial audit'}</h3>
                    <p>Choose the customer. The visit is saved to their profile.</p>
                    <input ref={input} className="pv-input" value={q} onChange={e => setQ(e.target.value)} placeholder="Search customers by name, code or address" aria-label="Search customers" />
                    <div className="pv-pick" role="listbox" aria-label="Customers">
                        {list.length ? list.map(c => <button type="button" role="option" key={c.id} onClick={() => onStart(c)}><strong>{c.name}</strong><small>{[c.code, c.address].filter(Boolean).join(' · ') || 'No address on file'}</small></button>)
                            : <p className="pv-muted">No customers match. Create the customer in Customers first.</p>}
                    </div>
                    <div className="audit-dialog-actions"><button type="button" className="button" onClick={onCancel}>Cancel</button></div>
                </div>
            </div>
        );
    };

    // ---------- Overview ----------
    const OverviewPage = ({ records, customerName, onOpen, onNew, onPage, side }) => {
        const o = useMemo(() => X.overview(records, auditModel, checklist), [records]);
        return (
            <div className="pv-page">
                <div className="pv-toolbar"><div><h2>Audits and site surveys</h2><p>Commercial audits and domestic site surveys for every customer, in one place.</p></div>
                    <div className="pv-actions"><button type="button" className="button" onClick={() => onNew('domestic')}>New domestic survey</button><button type="button" className="button primary" onClick={() => onNew('commercial')}>New commercial audit</button></div></div>
                <div className="pv-kpis">
                    <Kpi label="Commercial audits this month" value={o.commercialThisMonth} onClick={() => onPage('commercial')} />
                    <Kpi label="Domestic surveys this month" value={o.domesticThisMonth} onClick={() => onPage('domestic')} />
                    <Kpi label="Visits in progress" value={o.open} note={o.awaitingReport ? `${o.awaitingReport} completed, report not issued` : o.open ? 'Not yet completed' : 'Nothing open'} />
                    <Kpi label="Open actions" value={o.openActions} note={o.overdueActions ? `${o.overdueActions} overdue` : 'None overdue'} tone={o.overdueActions ? 'red' : ''} onClick={() => onPage('actions')} />
                    <Kpi label="Surveys awaiting a quote" value={o.awaitingQuote} onClick={() => onPage('domestic')} />
                    <Kpi label="Average audit score" value={o.averageScore == null ? '—' : `${o.averageScore}%`} tone={X.scoreLight(o.averageScore)} note="Across commercial audits" />
                </div>
                <div className="pv-columns">
                    <section className="pv-card"><header><h3>Recently worked on</h3></header>
                        {o.recent.length ? <div className="pv-rows">{o.recent.map(r => (
                            <button type="button" className="pv-row" key={r.id} onClick={() => onOpen(r)}>
                                <span className={`kind-tag ${S.isDomestic(r) ? 'domestic' : 'commercial'}`}>{kindName(r)}</span>
                                <span className="pv-row-main"><strong>{r.metadata?.['site-name'] || 'Untitled'}</strong><small>{customerName(r.customerId)} · visit {date(X.visitDate(r))}</small></span>
                                <StageChip stage={X.stage(r)} />
                            </button>))}</div> : <Empty title="No visits yet">Start a commercial audit or a domestic site survey.</Empty>}
                    </section>
                    <section className="pv-card"><header><h3>Next visits due</h3><small>Next 30 days and overdue</small></header>
                        {o.due.length ? <div className="pv-rows">{o.due.map(x => (
                            <button type="button" className="pv-row" key={x.record.id} onClick={() => onOpen(x.record)}>
                                <Light light={x.overdue ? 'red' : 'amber'} />
                                <span className="pv-row-main"><strong>{x.record.metadata?.['site-name'] || 'Untitled'}</strong><small>{kindName(x.record)} · {customerName(x.record.customerId)}</small></span>
                                <span className={`pv-date ${x.overdue ? 'late' : ''}`}>{x.overdue ? 'Overdue · ' : ''}{date(x.date)}</span>
                            </button>))}</div> : <Empty title="Nothing due">Set "Next visit" when you sign off a visit and it will appear here.</Empty>}
                    </section>
                </div>
                {side}
            </div>
        );
    };

    // ---------- Audit / survey list ----------
    const VisitListPage = ({ kind, records, customerName, activeId, onOpen, onNew, onDelete, canDelete }) => {
        const [search, setSearch] = useState('');
        const [stage, setStage] = useState('all');
        const rows = X.rowsFor(records, kind, { search, stage, customerName });
        const all = X.rowsFor(records, kind, {});
        const count = key => all.filter(r => key === 'all' || (key === 'open' ? ['draft', 'in-progress'].includes(r.stage) : r.stage === key)).length;
        const domestic = kind === 'domestic';
        return (
            <div className="pv-page">
                <div className="pv-toolbar"><div><h2>{domestic ? 'Domestic site surveys' : 'Commercial audits'}</h2><p>{domestic ? 'First visits for pool refurbishments and new pools: measurements, condition, access and the works to quote.' : 'Site inspections with traffic-light findings, water tests, assets, actions and a client report.'}</p></div>
                    <div className="pv-actions"><button type="button" className="button primary" onClick={() => onNew(kind)}>{domestic ? 'New domestic survey' : 'New commercial audit'}</button></div></div>
                <div className="pv-filterbar">
                    <input className="pv-input" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${domestic ? 'surveys' : 'audits'} by site, customer or inspector`} aria-label="Search" />
                    <div className="pv-seg" role="group" aria-label="Filter by stage">
                        {[['all', 'All'], ['open', 'In progress'], ['complete', 'Completed'], ['issued', 'Report issued']].map(([key, text]) => <button type="button" key={key} className={stage === key ? 'on' : ''} aria-pressed={stage === key} onClick={() => setStage(key)}>{text} <i>{count(key)}</i></button>)}
                    </div>
                </div>
                <div className="pv-card pv-table-card">
                    {rows.length ? <table className="pv-table">
                        <thead><tr><th>Site and customer</th><th>Visit</th>{domestic ? <><th>Project</th><th>Pool</th><th>Quote</th></> : <><th>Score</th><th>Findings</th><th>Actions</th></>}<th>Stage</th><th><span className="sr-only">Open</span></th></tr></thead>
                        <tbody>{rows.map(row => {
                            const r = row.record;
                            let cells;
                            if (domestic) {
                                const d = S.normalise(r.domestic), c = S.calculate(r.domestic), prog = S.progress(r);
                                cells = <><td>{S.label(S.PROJECT_TYPES, d.project.type, '—')}<div className="pv-meter" title={`${prog.done} of ${prog.total} sections`}><span style={{ width: `${Math.round(prog.done / prog.total * 100)}%` }} /></div></td>
                                    <td>{c.area ? `${c.area} m² · ${c.volume || '—'} m³` : '—'}</td><td>{d.quoteId ? <span className="pv-tag good">{d.quoteId}</span> : <span className="pv-muted">Not yet</span>}</td></>;
                            } else {
                                const st = auditModel.stats(r, checklist), sc = X.score(st), open = auditModel.actions(r, checklist).filter(a => a.followUp !== 'Ready for review').length;
                                cells = <><td><span className={`pv-score ${X.scoreLight(sc)}`}>{sc == null ? '—' : `${sc}%`}</span></td>
                                    <td><span className="pv-counts"><Light light="red" />{st.red}<Light light="amber" />{st.amber}<Light light="green" />{st.green}</span></td><td>{open || '—'}</td></>;
                            }
                            return <tr key={r.id} className={r.id === activeId ? 'current' : ''} onClick={() => onOpen(r)}>
                                <td><strong>{row.site}</strong><small>{customerName(r.customerId)}{r.metadata?.inspector ? ` · ${r.metadata.inspector}` : ''}</small></td>
                                <td>{date(row.date)}{row.nextVisit && <small>Next {date(row.nextVisit)}</small>}</td>
                                {cells}
                                <td><StageChip stage={row.stage} /></td>
                                <td className="pv-row-actions" onClick={e => e.stopPropagation()}><button type="button" className="button" onClick={() => onOpen(r)}>Open</button>{canDelete(r) && <button type="button" className="button danger-outline" onClick={() => onDelete(r)} aria-label={`Delete ${row.site}`}>Delete</button>}</td>
                            </tr>;
                        })}</tbody>
                    </table> : <Empty title={all.length ? 'Nothing matches' : domestic ? 'No domestic surveys yet' : 'No commercial audits yet'}>{all.length ? 'Change the search or the stage filter.' : `Press "${domestic ? 'New domestic survey' : 'New commercial audit'}" and choose the customer.`}</Empty>}
                </div>
            </div>
        );
    };

    // ---------- Action register (every commercial audit) ----------
    const ActionsPage = ({ records, customerName, onOpenActions }) => {
        const [filter, setFilter] = useState('open');
        const rows = X.actionRows(records, auditModel, checklist, { filter });
        const count = key => X.actionRows(records, auditModel, checklist, { filter: key }).length;
        return (
            <div className="pv-page">
                <div className="pv-toolbar"><div><h2>Action register</h2><p>Every amber and red finding from the commercial audits, with who is responsible and when it is due.</p></div></div>
                <div className="pv-filterbar"><div className="pv-seg" role="group" aria-label="Filter actions">
                    {[['open', 'Open'], ['overdue', 'Overdue'], ['red', 'Priority (red)'], ['review', 'Ready for review'], ['all', 'All']].map(([key, text]) => <button type="button" key={key} className={filter === key ? 'on' : ''} aria-pressed={filter === key} onClick={() => setFilter(key)}>{text} <i>{count(key)}</i></button>)}
                </div></div>
                <div className="pv-card pv-table-card">
                    {rows.length ? <table className="pv-table">
                        <thead><tr><th></th><th>Finding</th><th>Site</th><th>Responsible</th><th>Due</th><th>Stage</th><th><span className="sr-only">Open</span></th></tr></thead>
                        <tbody>{rows.map(a => <tr key={a.auditId + a.itemId} onClick={() => onOpenActions(a.auditId)}>
                            <td><Light light={a.severity} title={a.severity === 'red' ? 'Priority' : 'Planned'} /></td>
                            <td><strong>{a.label}</strong><small>{a.recommendation || a.finding}</small></td>
                            <td>{a.site}<small>{customerName(a.customerId)} · {date(a.visitDate)}</small></td>
                            <td>{a.owner || <span className="pv-muted">Not set</span>}</td>
                            <td className={a.overdue ? 'pv-late' : ''}>{a.dueDate ? date(a.dueDate) : <span className="pv-muted">Not set</span>}{a.overdue && <small>Overdue</small>}</td>
                            <td><span className="pv-tag">{a.followUp}</span></td>
                            <td className="pv-row-actions"><button type="button" className="button" onClick={e => { e.stopPropagation(); onOpenActions(a.auditId); }}>Open</button></td>
                        </tr>)}</tbody>
                    </table> : <Empty title="No actions here">{filter === 'open' ? 'Amber and red findings from commercial audits appear here automatically.' : 'Choose another filter.'}</Empty>}
                </div>
            </div>
        );
    };

    // ---------- Water tests ----------
    const WaterTests = ({ record, onChange }) => {
        const w = X.waterTests(record), ev = X.evaluateWater(record);
        const set = patch => onChange(prev => { const cur = X.waterTests(prev); return { ...prev, waterTests: { ...cur, ...patch, readings: { ...cur.readings, ...(patch.readings || {}) } } }; });
        return (
            <section className="pv-card pv-section" id="pv-water"><header><div><small>WATER</small><h3>Water tests</h3></div><span className={`pv-overall ${ev.overall}`}><Light light={ev.overall} />{ev.overall === 'none' ? 'No readings yet' : ev.overall === 'green' ? 'Within guide ranges' : ev.overall === 'amber' ? 'Some readings need attention' : 'Readings outside safe ranges'}</span></header>
                <div className="pv-grid3">
                    <label className="pv-field"><span>Water type</span><select className="pv-input" value={w.type} onChange={e => set({ type: e.target.value })}>{X.WATER_TYPES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
                    <label className="pv-field"><span>Tested at</span><input className="pv-input" type="datetime-local" value={w.takenAt} onChange={e => set({ takenAt: e.target.value })} /></label>
                    <label className="pv-field"><span>Test kit or meter</span><input className="pv-input" value={w.kit} onChange={e => set({ kit: e.target.value })} placeholder="For example: photometer, DPD tablets" /></label>
                </div>
                <div className="pv-water">
                    {ev.rows.map(row => <div key={row.key} className={`pv-reading ${row.light}`}>
                        <label htmlFor={`water-${row.key}`}>{row.label}</label>
                        <div className="pv-reading-input"><input id={`water-${row.key}`} className="pv-input" inputMode="decimal" data-water={row.key} value={row.derived ? '' : w.readings[row.key]} placeholder={row.derived ? `${row.value} (worked out)` : ''} onChange={e => set({ readings: { [row.key]: e.target.value } })} />{row.unit && <em>{row.unit}</em>}<Light light={row.light} /></div>
                        <small>{row.target ? `Guide: ${row.target}` : ' '}</small>
                        {row.why && <small className="pv-why">{row.why}</small>}
                    </div>)}
                    <div className="pv-reading"><label htmlFor="water-fill">Fill water TDS</label><div className="pv-reading-input"><input id="water-fill" className="pv-input" inputMode="decimal" value={w.fillTds} onChange={e => set({ fillTds: e.target.value })} /><em>mg/l</em></div><small>Mains water reading, for the TDS guide</small></div>
                </div>
                <label className="pv-field"><span>Water notes</span><textarea className="pv-input" rows="2" value={w.notes} onChange={e => set({ notes: e.target.value })} placeholder="Clarity, smell, dosing changes made, retest needed…" /></label>
                <p className="pv-hint">Guide ranges: commercial pools follow the PWTAG Code of Practice; domestic ranges are common UK service ranges. Always follow the site's own pool operating procedures.</p>
            </section>
        );
    };

    // ---------- Required photographs ----------
    const PhotoShots = ({ record, onChange, onPersist }) => {
        const sh = X.shots(record);
        const [busy, setBusy] = useState('');
        const [error, setError] = useState('');
        const add = async (row, files) => {
            if (!files.length) return;
            setBusy(row.key); setError('');
            try {
                const photos = await addPhotoFiles(files, { itemId: `shot-${row.key}`, itemLabel: row.label, sectionTitle: 'Required photographs' });
                onChange(prev => ({ ...prev, shots: { ...(prev.shots || {}), [row.key]: [...((prev.shots || {})[row.key] || []), ...photos.map(p => ({ ...p, caption: row.label }))] } }));
                onPersist && onPersist().catch(() => {});
            } catch (e) { setError(e.message || 'The photo could not be added.'); } finally { setBusy(''); }
        };
        const remove = (row, index) => onChange(prev => ({ ...prev, shots: { ...(prev.shots || {}), [row.key]: ((prev.shots || {})[row.key] || []).filter((_, i) => i !== index) } }));
        return (
            <section className="pv-card pv-section" id="pv-shots"><header><div><small>PHOTOS</small><h3>Required photographs</h3></div><span className={`pv-overall ${sh.done === sh.total ? 'green' : 'amber'}`}>{sh.done} of {sh.total} taken</span></header>
                <p className="pv-hint">Take each of these so the office can price and report without another visit.</p>
                {error && <p className="pv-error" role="alert">{error}</p>}
                <div className="pv-shots">{sh.rows.map(row => <div key={row.key} className={`pv-shot ${row.photos.length ? 'done' : ''}`}>
                    <div className="pv-shot-head"><span className="pv-tick" aria-hidden="true">{row.photos.length ? '✓' : ''}</span><strong>{row.label}</strong></div>
                    <div className="pv-shot-photos">{row.photos.map((p, i) => <figure key={i}><PhotoThumb photo={p} alt={row.label} ratio={4 / 3} /><button type="button" className="ds-link danger" onClick={() => remove(row, i)}>Remove</button></figure>)}</div>
                    <label className={`button ${busy === row.key ? 'disabled' : ''}`}>{busy === row.key ? 'Adding…' : row.photos.length ? '+ Another' : '+ Take photo'}<input type="file" accept="image/jpeg,image/png" capture="environment" multiple hidden disabled={!!busy} data-shot={row.key} onChange={e => { add(row, Array.from(e.target.files || [])); e.target.value = ''; }} /></label>
                </div>)}</div>
            </section>
        );
    };

    // ---------- Signature pad ----------
    const SignaturePad = ({ label, onSave, onCancel }) => {
        const canvas = useRef(null), drawing = useRef(false), marks = useRef(0);
        const [empty, setEmpty] = useState(true);
        useEffect(() => { const c = canvas.current, ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#10243a'; }, []);
        const point = e => { const r = canvas.current.getBoundingClientRect(); return [(e.clientX - r.left) * canvas.current.width / r.width, (e.clientY - r.top) * canvas.current.height / r.height]; };
        const down = e => { e.preventDefault(); canvas.current.setPointerCapture?.(e.pointerId); drawing.current = true; const ctx = canvas.current.getContext('2d'); const [x, y] = point(e); ctx.beginPath(); ctx.moveTo(x, y); };
        const move = e => { if (!drawing.current) return; const ctx = canvas.current.getContext('2d'); const [x, y] = point(e); ctx.lineTo(x, y); ctx.stroke(); marks.current++; if (marks.current > 3) setEmpty(false); };
        const up = () => { drawing.current = false; };
        const clear = () => { const c = canvas.current, ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); marks.current = 0; setEmpty(true); };
        const save = () => canvas.current.toBlob(blob => onSave(new File([blob], 'signature.png', { type: 'image/png' })), 'image/png');
        return (
            <div className="pv-sign-pad">
                <canvas ref={canvas} width="900" height="300" className="pv-sign-canvas" aria-label={`Signature box for ${label}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} />
                <div className="pv-sign-line">Sign above</div>
                <div className="pv-sign-tools"><button type="button" className="button" onClick={clear}>Clear</button><button type="button" className="button" onClick={onCancel}>Cancel</button><button type="button" className="button primary" disabled={empty} onClick={save}>Save signature</button></div>
            </div>
        );
    };

    // ---------- Sign-off ----------
    const SignOff = ({ record, onChange, onPersist, onComplete, onReopen }) => {
        const s = X.signoff(record), w = X.workflow(record), ready = X.readyToComplete(record), stage = X.stage(record);
        const domestic = S.isDomestic(record);
        const [signing, setSigning] = useState('');
        const [error, setError] = useState('');
        const locked = stage === 'complete' || stage === 'issued';
        const setSign = patch => onChange(prev => { const cur = X.signoff(prev); return { ...prev, signoff: { ...cur, ...patch } }; });
        const setPerson = (who, patch) => onChange(prev => { const cur = X.signoff(prev); return { ...prev, signoff: { ...cur, [who]: { ...cur[who], ...patch } } }; });
        const setWork = patch => onChange(prev => ({ ...prev, workflow: { ...X.workflow(prev), ...patch } }));
        const saveSignature = async (who, file) => {
            setError('');
            try {
                const [photo] = await addPhotoFiles([file], { itemId: `signature-${who}`, itemLabel: who === 'client' ? 'Customer signature' : 'Surveyor signature', sectionTitle: 'Sign-off' });
                setPerson(who, { signature: { ...photo, caption: 'Signature', inReport: true }, signedAt: new Date().toISOString() });
                setSigning('');
                onPersist && onPersist().catch(() => {});
            } catch (e) { setError(e.message || 'The signature could not be saved.'); }
        };
        const person = (who, title) => {
            const p = s[who];
            return <div className="pv-signer">
                <h4>{title}</h4>
                <div className="pv-grid2">
                    <label className="pv-field"><span>Name</span><input className="pv-input" value={p.name} disabled={locked} onChange={e => setPerson(who, { name: e.target.value })} /></label>
                    <label className="pv-field"><span>{who === 'client' ? 'Position or relationship' : 'Role'}</span><input className="pv-input" value={p.role} disabled={locked} onChange={e => setPerson(who, { role: e.target.value })} placeholder={who === 'client' ? 'For example: Owner, Duty manager' : domestic ? 'For example: Surveyor' : 'For example: Lead inspector'} /></label>
                </div>
                {who === 'client' && <label className="ds-check"><input type="checkbox" checked={s.client.absent} disabled={locked} onChange={e => setPerson('client', { absent: e.target.checked })} /> Customer not available to sign</label>}
                {p.signature ? <div className="pv-signature"><PhotoThumb photo={p.signature} alt={`${title} signature`} ratio={3} /><small>Signed {p.signedAt ? new Date(p.signedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</small>{!locked && <button type="button" className="ds-link danger" onClick={() => setPerson(who, { signature: null, signedAt: '' })}>Remove signature</button>}</div>
                    : signing === who ? <SignaturePad label={title} onCancel={() => setSigning('')} onSave={file => saveSignature(who, file)} />
                        : !(who === 'client' && s.client.absent) && <button type="button" className="button" disabled={locked} onClick={() => setSigning(who)}>Sign here</button>}
                {who === 'client' && <label className="pv-field"><span>Customer comments</span><textarea className="pv-input" rows="2" value={s.client.comment} disabled={locked} onChange={e => setPerson('client', { comment: e.target.value })} /></label>}
            </div>;
        };
        return (
            <section className="pv-card pv-section" id="pv-signoff"><header><div><small>SIGN-OFF</small><h3>Visit sign-off</h3></div><span className={`pv-stage ${stage}`}>{X.stageLabel(stage)}</span></header>
                {error && <p className="pv-error" role="alert">{error}</p>}
                <div className="pv-grid3">
                    <label className="pv-field"><span>Arrived</span><input className="pv-input" type="time" value={s.arrivedAt} disabled={locked} onChange={e => setSign({ arrivedAt: e.target.value })} /></label>
                    <label className="pv-field"><span>Left</span><input className="pv-input" type="time" value={s.leftAt} disabled={locked} onChange={e => setSign({ leftAt: e.target.value })} /></label>
                    <label className="pv-field"><span>{domestic ? 'Follow-up visit' : 'Next audit due'}</span><input className="pv-input" type="date" value={w.nextVisit} onChange={e => setWork({ nextVisit: e.target.value })} /></label>
                </div>
                {!domestic && !w.nextVisit && <div className="pv-quick">Next audit in <button type="button" className="ds-chip" onClick={() => setWork({ nextVisit: X.addDays(X.today(), 91) })}>3 months</button><button type="button" className="ds-chip" onClick={() => setWork({ nextVisit: X.addDays(X.today(), 182) })}>6 months</button><button type="button" className="ds-chip" onClick={() => setWork({ nextVisit: X.addDays(X.today(), 365) })}>12 months</button></div>}
                <div className="pv-signers">{person('surveyor', domestic ? 'Surveyor' : 'Inspector')}{person('client', 'Customer')}</div>
                <div className={`pv-complete ${locked ? 'done' : ''}`}>
                    {locked ? <><div><strong>✓ Completed {w.completedAt ? new Date(w.completedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</strong><p>{w.completedBy ? `By ${w.completedBy}. ` : ''}{stage === 'issued' ? `Report issued ${new Date(w.issuedAt).toLocaleDateString('en-GB')}.` : 'Download the report to issue it.'} Sign-off is locked; reopen to change it.</p></div><button type="button" className="button" onClick={onReopen}>Reopen</button></>
                        : <><div><strong>Complete the visit</strong><p>{ready.ok ? 'Everything needed is here. Completing locks the sign-off and dates the report.' : `Still needed: ${ready.missing.join(', ')}.`}</p></div><button type="button" className="button primary" disabled={!ready.ok} onClick={onComplete}>Mark as complete</button></>}
                </div>
            </section>
        );
    };

    // ---------- Photo mark-up ----------
    const Markup = ({ photo, label, onSave, onClose }) => {
        const canvas = useRef(null), base = useRef(null), strokes = useRef([]), current = useRef(null);
        const [colour, setColour] = useState('#e11d2a');
        const [ready, setReady] = useState(false);
        const [error, setError] = useState('');
        const redraw = () => {
            const c = canvas.current; if (!c || !base.current) return;
            const ctx = c.getContext('2d'); ctx.drawImage(base.current, 0, 0, c.width, c.height);
            strokes.current.concat(current.current ? [current.current] : []).forEach(s => { ctx.strokeStyle = s.colour; ctx.lineWidth = Math.max(4, c.width / 220); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); s.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); });
        };
        useEffect(() => {
            const img = new Image(); img.crossOrigin = 'anonymous';
            img.onload = () => { const scale = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight)); const c = canvas.current; c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale); base.current = img; setReady(true); setTimeout(redraw, 0); };
            img.onerror = () => setError('This photo is not on this device yet. Connect, let it load, then try again.');
            img.src = photoUrl(photo.image);
        }, []);
        const point = e => { const r = canvas.current.getBoundingClientRect(); return [(e.clientX - r.left) * canvas.current.width / r.width, (e.clientY - r.top) * canvas.current.height / r.height]; };
        const down = e => { if (!ready) return; e.preventDefault(); canvas.current.setPointerCapture?.(e.pointerId); current.current = { colour, points: [point(e)] }; };
        const move = e => { if (!current.current) return; current.current.points.push(point(e)); redraw(); };
        const up = () => { if (current.current && current.current.points.length > 1) strokes.current.push(current.current); current.current = null; redraw(); };
        const undo = () => { strokes.current.pop(); redraw(); };
        const save = () => {
            try { canvas.current.toBlob(blob => blob ? onSave(new File([blob], 'marked-up-photo.jpg', { type: 'image/jpeg' })) : setError('The marked-up photo could not be saved.'), 'image/jpeg', 0.9); }
            catch (_) { setError('This photo cannot be marked up in this browser.'); }
        };
        return (
            <div className="audit-dialog-backdrop" role="presentation">
                <div className="audit-dialog pv-markup" role="dialog" aria-modal="true" aria-label={`Mark up ${label}`}>
                    <div className="pv-markup-tools"><strong>Mark up photo</strong>
                        {[['#e11d2a', 'Red'], ['#f5b301', 'Yellow'], ['#1d6fe1', 'Blue'], ['#ffffff', 'White']].map(([v, t]) => <button type="button" key={v} className={`ds-pen ${colour === v ? 'on' : ''}`} onClick={() => setColour(v)} aria-pressed={colour === v}><i style={{ background: v }} />{t}</button>)}
                        <button type="button" className="button" onClick={undo}>Undo</button></div>
                    {error ? <p className="pv-error" role="alert">{error}</p> : <canvas ref={canvas} className="pv-markup-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} />}
                    <p className="pv-hint">Draw circles or arrows to point out what you found. The original photo is kept.</p>
                    <div className="audit-dialog-actions"><button type="button" className="button" onClick={onClose}>Cancel</button><button type="button" className="button primary" disabled={!ready || !!error} onClick={save}>Save mark-up</button></div>
                </div>
            </div>
        );
    };

    return { Light, StageChip, NewVisitDialog, OverviewPage, VisitListPage, ActionsPage, WaterTests, PhotoShots, SignaturePad, SignOff, Markup };
};
