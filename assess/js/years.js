/* Reading check · years.js — comparing years against expected (21 Dec 2026, Ev: "compare to expected, not ladder level").
   Year figures.csv: one row per calendar year × school year × term — how many were read, how many were Well below / Below /
   On track / Above / Not measured, % on track or above, and the middle child's terms ahead or behind expected. Counts only,
   no names. Worked out from every child's readings, archived children too (status.js rules: only books read at 90%+ count).
   Saved rows don't change afterwards: past calendar years are kept as first saved, and rows marked Final (saved by the new
   school year guide's Start, before anyone is archived) are never rewritten. Each row keeps a fingerprint of the ⚑ markers,
   so a comparison across different markers is shown with a †.
   Summaries › Over the years (`sumMode = 'yrs'`): whole school by school year (this year against the last two at the same
   term), then one school year (`yrsSy`): status bars per term and the middle child's line. */
const FIG_FILE = 'Year figures.csv';
const FIG_HEAD = ['Year', 'School year', 'Term', 'Read', 'Well below', 'Below', 'On track', 'Above', 'Not measured', 'On track or above %', 'Middle child (terms)', 'Markers', 'Saved', 'Final'];
let yrsSy = '', yrsTerm = 0, yrsCache = null;
// a short fingerprint of the ⚑ markers, so figures made against different markers can be told apart
function sigOf(list) {      // list of [school year, term, difficulty]
  const s = list.map(([y, t, n]) => `${y}${t}:${n}`).sort().join(','); let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return s ? h.toString(36) : '';
}
const markersSig = () => sigOf(expectations.map(e => [e.year, e.term, e.num]));
const syOrder = y => y === 'K' ? 0 : +y;
// every child's readings: the roster from allData (or loaded here), plus archived children from Archive/<year>/
async function readingsForFigures() {
  const data = { ...(allData || await loadEveryone()) };
  let left = []; try { left = (await readRoster()).filter(x => !x.active); } catch { }
  for (const x of left) { const at = await findStudentFolder(x.name); if (at) try { data[x.name] = await readStudent(x.name, at.dir); } catch { } }
  return data;
}
// figures from readings: Map key "2026|1|3" → row object
function figuresFrom(data) {
  const acc = new Map();
  for (const D of Object.values(data)) {
    const byTk = {};
    for (const x of D.reads || []) if (x.tk && x.year) (byTk[x.tk] ||= []).push(x);
    for (const [tk, rs] of Object.entries(byTk)) {
      const [cal, t] = tk.split(' T'), sy = normYear(rs[rs.length - 1].year); if (!sy) continue;
      const key = `${cal}|${sy}|${t}`; if (!acc.has(key)) acc.set(key, { Year: cal, 'School year': sy, Term: t, c: { wb: 0, b: 0, ok: 0, a: 0, nm: 0 }, terms: [] });
      const o = acc.get(key), withExp = rs.filter(x => x.diff != null && x.exp != null);
      if (!withExp.length) { if (rs.some(x => x.diff != null)) o.c.nm++; continue; }
      const k = stuStatus(null, withExp); if (!k || !(k in o.c)) continue; o.c[k]++;
      const lv = levelOf(withExp); if (lv) o.terms.push(termsOff(lv.diff, lv.exp));
    }
  }
  const sig = markersSig(), out = new Map();
  for (const [key, o] of acc) {
    const msr = o.c.wb + o.c.b + o.c.ok + o.c.a;
    out.set(key, { Year: o.Year, 'School year': o['School year'], Term: o.Term, Read: msr + o.c.nm, 'Well below': o.c.wb, Below: o.c.b, 'On track': o.c.ok, Above: o.c.a, 'Not measured': o.c.nm,
      'On track or above %': msr ? Math.round((o.c.ok + o.c.a) / msr * 100) : '', 'Middle child (terms)': o.terms.length ? Math.round(median(o.terms) * 2) / 2 || 0 : '', Markers: sig, Saved: '', Final: '' });
  }
  return out;
}
const figKey = r => `${r.Year}|${normYear(r['School year'])}|${r.Term}`;
async function readFigureFile() {
  const rows = parseCsv(await readText(root, FIG_FILE) || ''), out = new Map(); if (rows.length < 2) return out;
  const h = rows[0];
  for (const r of rows.slice(1)) { if (!r.some(Boolean)) continue; const o = {}; h.forEach((k, i) => o[k] = r[i] ?? '');
    for (const k of ['Read', 'Well below', 'Below', 'On track', 'Above', 'Not measured']) o[k] = +o[k] || 0;
    o['School year'] = normYear(o['School year']); out.set(figKey(o), o); }
  return out;
}
// saved rows that stay as they are: past calendar years, and anything marked Final
const figFrozen = (r, thisYear) => r && (r.Final === 'Yes' || +r.Year < thisYear);
// the figures to show: saved rows where frozen, live ones otherwise
async function figuresNow() {
  await loadExpectations();
  const thisYear = new Date().getFullYear(), saved = await readFigureFile(), live = figuresFrom(await readingsForFigures()), out = new Map(saved);
  for (const [k, r] of live) if (!figFrozen(saved.get(k), thisYear)) out.set(k, r);
  return out;
}
async function saveFigures(final) {
  await loadExpectations();
  const thisYear = new Date().getFullYear(), saved = await readFigureFile(), live = figuresFrom(await readingsForFigures()), out = new Map(saved), today = todayAu();
  let n = 0;
  for (const [k, r] of live) { if (figFrozen(saved.get(k), thisYear)) continue; out.set(k, { ...r, Saved: today, Final: final && +r.Year === thisYear ? 'Yes' : '' }); n++; }
  const rows = [...out.values()].sort((a, b) => a.Year - b.Year || syOrder(a['School year']) - syOrder(b['School year']) || a.Term - b.Term);
  await writeFile(root, FIG_FILE, csvFile([FIG_HEAD, ...rows.map(r => FIG_HEAD.map(h => r[h] ?? ''))]));
  yrsCache = null;
  return { rows: rows.length, updated: n };
}
JOB_RUNNERS.figures = async d => saveFigures(d.final);

/* ---------- Summaries › Over the years ---------- */
const termsTxt2 = z => z === '' || z == null ? '–' : Math.abs(z) < 0.25 ? 'on track' : `${Math.abs(z)} term${Math.abs(z) === 1 ? '' : 's'} ${z > 0 ? 'ahead' : 'behind'}`;
const sgn = v => v === '' || v == null ? '' : Math.abs(v) < 0.01 ? '0' : (v > 0 ? '+' : '−') + Math.abs(v);
function yrsChange(a, b) {
  if (a === '' || b === '' || a == null || b == null) return '<span class="note">–</span>';
  const d = a - b; return `<span class="yrsChg ${d >= 5 ? 'up' : d <= -5 ? 'down' : ''}">${d >= 5 ? '▲' : d <= -5 ? '▼' : '●'} ${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)} points</span>`;
}
// the middle child's terms ahead or behind, one line per calendar year (newest bold)
function yrsLine(F, sy, years, w = 340, h = 190) {
  const m = { l: 40, r: 16, t: 12, b: 26 }, vals = years.flatMap(y => [1, 2, 3, 4].map(t => F.get(`${y}|${sy}|${t}`)).filter(r => r && r['Middle child (terms)'] !== '').map(r => +r['Middle child (terms)']));
  const lo = Math.min(-1, ...vals.map(v => Math.floor(v * 2) / 2)), hi = Math.max(0.5, ...vals.map(v => Math.ceil(v * 2) / 2));
  const X = t => m.l + (t - 1) / 3 * (w - m.l - m.r), Y = v => m.t + (hi - v) / (hi - lo) * (h - m.t - m.b);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(yearLabel(sy))}: middle child against expected each term, ${years.join(', ')}">`;
  for (let v = lo; v <= hi + 1e-9; v += 0.5) s += `<line x1="${m.l}" x2="${w - m.r}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${m.l - 5}" y="${Y(v) + 4}" class="ax" text-anchor="end">${sgn(v)}</text>`;
  s += `<line x1="${m.l}" x2="${w - m.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--st-ok)" stroke-width="2" stroke-dasharray="4 4"/>`;
  [1, 2, 3, 4].forEach(t => { s += `<text x="${X(t)}" y="${h - 6}" class="ax" text-anchor="middle">T${t}</text>`; });
  years.forEach((y, i) => {
    const pts = [1, 2, 3, 4].map(t => [t, F.get(`${y}|${sy}|${t}`)]).filter(([, r]) => r && r['Middle child (terms)'] !== '').map(([t, r]) => [X(t), Y(+r['Middle child (terms)'])]);
    const newest = i === years.length - 1, col = newest ? SERIES[0] : 'var(--muted)', dash = newest ? '' : i === years.length - 2 ? '6 5' : '2 4';
    if (pts.length > 1) s += `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="${newest ? 3 : 2}" stroke-dasharray="${dash}" stroke-linejoin="round"/>`;
    s += pts.map(([a, b]) => `<circle cx="${a}" cy="${b}" r="${newest ? 4 : 3}" fill="${col}"/>`).join('');
  });
  return `<div class="chart">${s}</svg></div>`;
}
const yearLabel = sy => sy === 'K' ? 'Kindergarten' : `Year ${sy}`;
function yrsLegend(years) {
  return `<div class="yrsLeg">${years.map((y, i) => { const newest = i === years.length - 1;
    return `<span><svg width="28" height="8" aria-hidden="true"><line x1="0" x2="28" y1="4" y2="4" stroke="${newest ? SERIES[0] : 'var(--muted)'}" stroke-width="${newest ? 3 : 2}" stroke-dasharray="${newest ? '' : i === years.length - 2 ? '6 5' : '2 4'}"/></svg>${y}</span>`; }).join('')}
    <span><svg width="28" height="8" aria-hidden="true"><line x1="0" x2="28" y1="4" y2="4" stroke="var(--st-ok)" stroke-width="2" stroke-dasharray="4 4"/></svg>Expected</span></div>`;
}
const yrsHow = () => howD(`Each child is compared with what the ⚑ markers expected for their school year in that term (terms ahead or behind), using their latest book read at 90%+ that term; the book’s difficulty on its own is never compared across years. “On track or above” = within half a term of expected, or ahead; children whose year has no markers are left out of the percentage. The middle child: half the children read that term are above, half below. Figures saved in ${FIG_FILE} stay as they were saved, so later changes to passages, markers or archived children don’t rewrite them; † = worked out against different ⚑ markers from today’s. A year group is about 25–50 children: a change under 5 points can be chance.`);
async function renderYears() {
  const body = $('#sumBody');
  body.innerHTML = '<p class="note">Working out the figures for each year…</p>';
  const F = yrsCache || (yrsCache = await figuresNow()), sig = markersSig();
  const years = [...new Set([...F.values()].map(r => +r.Year))].sort((a, b) => a - b), thisYear = years[years.length - 1];
  if (!years.length) { body.innerHTML = emptyHtml('No readings yet', 'Each year’s figures appear here once children have been read.'); return; }
  const sys = [...new Set([...F.values()].map(r => r['School year']))].sort((a, b) => syOrder(a) - syOrder(b));
  const termsThis = [1, 2, 3, 4].filter(t => sys.some(sy => F.get(`${thisYear}|${sy}|${t}`)));
  if (!termsThis.includes(yrsTerm)) yrsTerm = termsThis[termsThis.length - 1] || 1;
  const cmp = years.slice(-3), prev = cmp.length > 1 ? cmp[cmp.length - 2] : null, dag = r => r && r.Markers && sig && r.Markers !== sig ? '<sup title="Worked out against different ⚑ markers">†</sup>' : '';
  const g = (y, sy) => F.get(`${y}|${sy}|${yrsTerm}`), pct = r => r && r['On track or above %'] !== '' ? +r['On track or above %'] : '';
  const termChips = `<div class="yrsTerms" role="group" aria-label="Compare at"><span class="k">Compare at</span>${termsThis.map(t => `<button class="fbtn" data-yterm="${t}" aria-pressed="${t === yrsTerm}">${t === 4 ? 'End of Term 4' : `Term ${t}`}</button>`).join('')}<span class="note">· with ${cmp.slice(0, -1).join(' and ') || 'other years'} at the same point</span></div>`;
  if (yrsSy && sys.includes(yrsSy)) return renderYearGroup(F, yrsSy, cmp, termChips, dag);
  // the answer sentence: the biggest change on last year
  const ch = prev ? sys.map(sy => ({ sy, a: pct(g(thisYear, sy)), b: pct(g(prev, sy)) })).filter(x => x.a !== '' && x.b !== '').map(x => ({ ...x, d: x.a - x.b })) : [];
  const desc = x => x.d >= 10 ? 'well ahead of' : x.d >= 5 ? 'ahead of' : x.d <= -10 ? 'well behind' : x.d <= -5 ? 'behind' : 'about the same as';
  const big = [...ch].sort((p, q) => Math.abs(q.d) - Math.abs(p.d))[0], at = yrsTerm === 4 ? 'At the end of Term 4' : `In Term ${yrsTerm}`;
  const answer = !prev ? `This is the first year of figures. From next year, each year group is compared with this year at the same point.`
    : !big ? `There aren’t two years of figures for the same year group and term yet.`
    : `${at}, <b>${yearLabel(big.sy)} is ${desc(big)} last year</b> (${big.a}% on track or above, ${big.d >= 0 ? 'up' : 'down'} from ${big.b}%).${ch.filter(x => x !== big).map(x => ` ${yearLabel(x.sy)} is ${desc(x)} last year.`).join('')}`;
  body.innerHTML = `<h2 class="yrsH">How does this year compare with other years?</h2><p class="yrsAns">${answer}</p>${termChips}
    <div class="card"><table class="yg yrsTbl"><thead><tr><th>School year</th><th>Read</th>${cmp.map(y => `<th>${y}</th>`).join('')}${prev ? '<th>Change on last year</th>' : ''}<th>Middle child ${thisYear}</th>${prev ? `<th>Middle child ${prev}</th>` : ''}</tr></thead><tbody>
    ${sys.map(sy => { const a = g(thisYear, sy), b = prev && g(prev, sy), measuredNone = a && pct(a) === '' && a['Not measured'];
      return `<tr><td><button class="linkish" data-ysy="${esc(sy)}">${yearLabel(sy)}</button></td><td>${a ? a.Read : '–'}</td>${cmp.map((y, i) => { const r = g(y, sy), v = pct(r); return `<td${i === cmp.length - 1 ? ' class="yrsNow"' : ''}>${v === '' ? (r && r['Not measured'] ? '<span class="note">not measured</span>' : '–') : `${v}%${dag(r)}`}</td>`; }).join('')}
        ${prev ? `<td>${yrsChange(pct(a), pct(b))}</td>` : ''}<td>${measuredNone ? '<span class="note">no ⚑ markers</span>' : termsTxt2(a && a['Middle child (terms)'])}</td>${prev ? `<td class="note">${termsTxt2(b && b['Middle child (terms)'])}</td>` : ''}</tr>`; }).join('')}
    </tbody></table>${yrsHow()}</div>
    ${foldHtml('yrs-lines', 'Each year group, term by term', `the middle child’s line for ${cmp.join(', ')}`, `<div class="yrsGrid">${sys.filter(sy => [...F.values()].some(r => r['School year'] === sy && r['Middle child (terms)'] !== '')).map(sy => `<div class="card"><button class="linkish yrsCardH" data-ysy="${esc(sy)}">${yearLabel(sy)}</button>${yrsLine(F, sy, cmp)}</div>`).join('')}</div>
    ${yrsLegend(cmp)}<p class="note">Each line is the middle child of that year’s ${'year group'}, in terms ahead (+) or behind (−) expected. 0 = exactly where expected. Tap a school year for more.</p>`)}
    <p class="note">${esc(FIG_FILE)} in your folder holds these figures (counts only, no names). They’re saved when a new school year starts, or from Admin › Save this year’s figures.</p>`;
}
function renderYearGroup(F, sy, cmp, termChips, dag) {
  const thisYear = cmp[cmp.length - 1], prev = cmp.length > 1 ? cmp[cmp.length - 2] : null, g = (y, t) => F.get(`${y}|${sy}|${t}`);
  const a = g(thisYear, yrsTerm), b = prev && g(prev, yrsTerm), p = r => r && r['On track or above %'] !== '' ? +r['On track or above %'] : '';
  const at = yrsTerm === 4 ? 'by the end of Term 4' : `in Term ${yrsTerm}`, d = p(a) !== '' && p(b) !== '' ? p(a) - p(b) : null;
  const answer = !a ? `No ${yearLabel(sy)} figures for ${thisYear} yet.` : !b || d == null ? `${p(a) === '' ? `${yearLabel(sy)} has no ⚑ expected levels, so it isn’t measured.` : `${p(a)}% of ${yearLabel(sy)} were on track or above ${at}.`}${prev ? ` There are no ${prev} figures to compare with.` : ''}`
    : `<b>${d >= 5 ? 'Yes.' : d <= -5 ? 'No.' : 'About the same.'}</b> ${p(a)}% of ${yearLabel(sy)} were on track or above ${at}, against ${p(b)}% of last year’s ${yearLabel(sy)} at the same point. The middle child is ${termsTxt2(a['Middle child (terms)'])}; last year’s was ${termsTxt2(b['Middle child (terms)'])}.`;
  const stack = (r, h, lab) => { if (!r) return '<div class="note">–</div>'; const ks = ['wb', 'b', 'ok', 'a'], v = { wb: r['Well below'], b: r.Below, ok: r['On track'], a: r.Above };
    return `<div class="yrsStack" style="height:${h}px">${ks.map(k => `<div style="flex:${v[k]} 1 0;background:var(--st-${k})" title="${ST[k].t}: ${v[k]}">${lab && v[k] ? v[k] : ''}</div>`).join('')}</div>`; };
  const barT = t => `<div class="yrsBarRow"><b>Term ${t}</b><span class="note">${thisYear}</span>${stack(g(thisYear, t), 26, true)}<b class="r">${p(g(thisYear, t)) === '' ? '–' : p(g(thisYear, t)) + '%'}</b></div>
    ${prev ? `<div class="yrsBarRow yrsPrev"><span></span><span class="note">${prev}</span>${stack(g(prev, t), 16, false)}<span class="r note">${p(g(prev, t)) === '' ? '–' : p(g(prev, t)) + '%'}${dag(g(prev, t))}</span></div>` : ''}`;
  const tsAll = [1, 2, 3, 4].filter(t => g(thisYear, t) || (prev && g(prev, t))), others = tsAll.filter(t => t !== yrsTerm);
  const bars = (tsAll.includes(yrsTerm) ? barT(yrsTerm) : '');
  $('#sumBody').innerHTML = `<p><button class="linkish" data-ysy="">‹ All school years</button></p><h2 class="yrsH">Is ${yearLabel(sy)} doing better than last year’s ${yearLabel(sy)}?</h2><p class="yrsAns">${answer}</p>${termChips}
    <div class="yrsTiles"><div class="tile"><b>${p(a) === '' ? '–' : p(a) + '%'}</b><span>on track or above${b ? ` (${prev}: ${p(b) === '' ? '–' : p(b) + '%'})` : ''}</span></div>
      <div class="tile"><b>${a ? a['Well below'] : '–'}</b><span>well below${b ? ` (${prev}: ${b['Well below']})` : ''}</span></div>
      <div class="tile"><b>${a ? a.Read : '–'}</b><span>read that term${b ? ` (${prev}: ${b.Read})` : ''}</span></div>
      <div class="tile"><b>${termsTxt2(a && a['Middle child (terms)'])}</b><span>middle child${b ? ` (${prev}: ${termsTxt2(b['Middle child (terms)'])})` : ''}</span></div></div>
    <div class="card"><h3>Where ${yearLabel(sy)} sits against expected ${yrsTerm === 4 ? 'at the end of Term 4' : `in Term ${yrsTerm}`}</h3>${stLegend(['wb', 'b', 'ok', 'a'])}${bars || '<p class="note">No figures for this term.</p>'}${howD('Each bar counts the children read that term by status, on their latest book read at 90%+. The thin bar under it is last year’s ' + yearLabel(sy) + ' in the same term.')}</div>
    ${others.length ? foldHtml('yrs-terms', 'The other terms', others.map(t => `T${t} ${p(g(thisYear, t)) === '' ? '–' : p(g(thisYear, t)) + '%'}`).join(' · '), `<div class="card">${others.map(barT).join('')}</div>`) : ''}
    ${foldHtml('yrs-mid', 'Middle child, terms ahead or behind', `${thisYear}: ${termsTxt2(a && a['Middle child (terms)'])}${b ? ` · ${prev}: ${termsTxt2(b['Middle child (terms)'])}` : ''}`, `<div class="card">${yrsLine(F, sy, cmp, 460, 260)}${yrsLegend(cmp)}</div>`)}${yrsHow()}`;
}
$('#sumBody').addEventListener('click', e => {
  const b = e.target.closest('[data-ysy],[data-yterm]'); if (!b || sumMode !== 'yrs') return;
  if (b.dataset.yterm) yrsTerm = +b.dataset.yterm; else yrsSy = b.dataset.ysy;
  renderYears();
});
