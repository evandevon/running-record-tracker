/* Reading check · views.js — the Summaries tabs added on 9 Dec 2026 (Ev chose them from the mock-ups):
     My class      a classroom teacher's own class: the class in reading order, what they get wrong, reading group ideas,
                   how the class has moved (middle-half band, tap names for their own lines), then today's sections
     Groups        one school year at a time, then that year's classes and groups: a prioritised list, the ticked groups
                   against the rest of the year, then today's group summary sections
     Whole school  for leaders: are readings happening in every class, and how many are on track (exact numbers)
     One student   unchanged (summary.js), plus Mark as finished
   Shared rules: a child's level is their latest book read at 90%+ (levelOf, status.js); finished children (Students.csv
   Finished = a date) are Beyond decodables, never counted as on track (19 Dec 2026), and drop out of lists and "read this term" counts; every chart has a short
   "How it's worked out" note. Loaded after summary.js. */
const yrName = y => y === 'K' ? 'Kindergarten' : y ? 'Year ' + y : 'No year set';
const yearsInRoster = () => [...new Set(roster.map(x => x.year || ''))].sort((a, b) => (yearIndex(a) ?? 99) - (yearIndex(b) ?? 99));
// a method note: closed by default (answer first, detail when asked); opened for printing (summary.js beforeprint)
const howD = t => `<details class="how"><summary>How it’s worked out</summary><div>${t}</div></details>`;
const howP = t => howD(t);
const capFirst = t => t ? t[0].toUpperCase() + t.slice(1) : t;
const ageChip = (s, R, st) => {      // "▼ 1 term behind", "● On track", "◆ Beyond decodables", "— Not measured for Year 4", "? Not read"
  if (!s) return '<span class="note">–</span>';
  if (s === 'f') return `<span class="st st-f" title="${esc(ST.f.n)}">${ST.f.i} ${ST.f.t}</span>`;
  if (s === 'n') return stChip('n');
  if (s === 'nm') return `<span class="st st-nm" title="${esc(ST.nm.n)}">${ST.nm.i} Not measured for ${esc(yrName(st && st.year) || 'their year')}</span>`;
  const d = levelOf(R), t = d ? termsOff(d.diff, d.exp) : null;
  return `<span class="st st-${s}" title="${esc(ST[s].n)}">${ST[s].i} ${t != null ? esc(capFirst(termsTxt(t))) : ST[s].t}</span>`; };
function sparkC(vals, colour, w = 100, h = 26) {
  if (vals.length < 2) return '<span class="note">–</span>';
  const mn = Math.min(...vals), mx = Math.max(...vals), sx = (w - 8) / (vals.length - 1), Y = v => mx === mn ? h / 2 : h - 4 - (v - mn) / (mx - mn) * (h - 8);
  const pts = vals.map((v, i) => [4 + i * sx, Y(v)]);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${colour}" stroke-width="2"/><circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="3" fill="${colour}"/></svg>`;
}
const curTkNow = () => `${new Date().getFullYear()} T${curTerm()}`;

/* ---------- which students a tab shows ---------- */
let grpYear = null, grpPick = new Set(), clsTemp = '';
function curGroups() {
  if (sumMode === 'cls') { const c = $('#sumClass').value; return c ? [{ id: 'c:' + c, kind: 'Class', name: c, has: st => st.cls === c }] : []; }
  if (sumMode !== 'grp') return [];
  const Y = grpYear; if (Y === null) return [];
  const inY = st => (st.year || '') === Y, yr = { id: 'y:' + Y, kind: 'School year', name: yrName(Y), has: inY };
  const ticked = [...grpPick].map(id => { const g = groupById(id); return g ? { ...g, has: st => inY(st) && g.has(st) } : null; }).filter(Boolean);
  if (!ticked.length) return [yr];
  const tg = ticked.filter(g => g.kind === 'Group'), out = ticked.slice(0, SERIES.length - (tg.length ? 1 : 0));
  if (tg.length) out.push({ id: 'rest', kind: 'Rest', rest: true, name: `Rest of ${yrName(Y)}`, has: st => inY(st) && !tg.some(g => g.has(st)) });
  return out;
}
// My class: the class remembered on this computer (rrt-myclass), or one opened from Whole school for now
function fillClassChoice() {
  const cs = [...new Set(roster.map(x => x.cls).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  let mine = ''; try { mine = localStorage.getItem('rrt-myclass') || ''; } catch { }
  const want = clsTemp && cs.includes(clsTemp) ? clsTemp : cs.includes(mine) ? mine : cs[0] || '';
  $('#sumClass').innerHTML = cs.map(c => `<option value="${esc(c)}">${esc(c)}${c === mine ? ' (my class)' : ''}</option>`).join('') || '<option value="">No classes yet</option>';
  $('#sumClass').value = want;
}
$('#sumClass').addEventListener('change', () => { clsTemp = ''; try { localStorage.setItem('rrt-myclass', $('#sumClass').value); } catch { } fillClassChoice(); renderGroups(); });
// Groups: one year, then any of that year's classes and groups (groups never mix years)
function fillGroupPicker() {
  const ys = yearsInRoster(); if (!ys.length) { $('#sumPick').innerHTML = ''; return; }
  if (grpYear === null || !ys.includes(grpYear)) { grpYear = ys.includes('1') ? '1' : ys[0]; grpPick = new Set(); }
  const inY = roster.filter(st => (st.year || '') === grpYear), G = groupings();
  const cls = G.filter(g => g.kind === 'Class' && inY.some(g.has)), grs = G.filter(g => g.kind === 'Group' && inY.some(g.has));
  grpPick = new Set([...grpPick].filter(id => [...cls, ...grs].some(g => g.id === id)));
  const chip = g => { const on = grpPick.has(g.id), i = curGroups().findIndex(x => x.id === g.id), n = inY.filter(g.has).length;
    return `<button class="gchip" data-gid="${esc(g.id)}" aria-pressed="${on}"${on && i >= 0 ? ` style="--c:${SERIES[i]}"` : ''}><i aria-hidden="true"></i>${esc(g.name)}${g.kind === 'Group' && n < roster.filter(g.has).length ? ` <span class="note">(${esc(yrName(grpYear))} children)</span>` : ''}</button>`; };
  $('#sumPick').innerHTML = `<div class="gpRow"><span class="gpK">Year</span><span class="gchipY" role="group" aria-label="School year">${ys.map(y => `<button data-gyear="${esc(y)}" aria-pressed="${y === grpYear}">${esc(y === 'K' ? 'K' : y ? 'Year ' + y : 'No year')}</button>`).join('')}</span><span class="note">One year at a time</span></div>
    ${cls.length ? `<div class="gpRow"><span class="gpK">Classes</span>${cls.map(chip).join('')}<span class="note">None ticked = all of ${esc(yrName(grpYear))}</span></div>` : ''}
    ${grs.length ? `<div class="gpRow"><span class="gpK">Groups</span>${grs.map(chip).join('')}<span class="note">Only groups with ${esc(yrName(grpYear))} children</span></div>` : ''}`;
}
$('#sumPick').addEventListener('click', e => {
  const y = e.target.closest('[data-gyear]');
  if (y) { grpYear = y.dataset.gyear; grpPick = new Set(); fillGroupPicker(); renderGroups(); return; }
  const b = e.target.closest('[data-gid]'); if (!b) return;
  const id = b.dataset.gid;
  if (grpPick.has(id)) grpPick.delete(id); else if (grpPick.size < SERIES.length - 1) grpPick.add(id); else { say(`Up to ${SERIES.length - 1} at once: untick one first.`); return; }
  fillGroupPicker(); renderGroups();
});
function showingLine(G, students) {
  const t = [...grpPick].map(groupById).filter(Boolean), cl = t.filter(g => g.kind === 'Class').map(g => g.name), gr = t.filter(g => g.kind === 'Group').map(g => g.name);
  const n = students.filter(st => G.some(g => !g.rest && g.has(st)) || !G.some(g => !g.rest)).length;
  return `${yrName(grpYear)} · ${cl.length ? cl.join(', ') : 'all classes'} · ${gr.length ? gr.join(', ') : 'all groups'} · ${n} child${n === 1 ? '' : 'ren'}`;
}

/* ---------- Groups: the prioritised list ---------- */
const priOff = r => r.s === 'n' ? -999 : r.d ? r.d.diff - r.d.exp : 0;      // never read first, then most behind
function prioHtml(rows) {
  const G = curGroups(), main = G.filter(g => !g.rest);
  const L = rows.filter(r => r.s !== 'f' && main.some(g => g.has(r.st)))
    .sort((a, b) => priOff(a) - priOff(b) || (a.z ? +a.z.when : 0) - (b.z ? +b.z.when : 0));
  return `<section class="card sumCard"><div class="prio"><table><thead><tr><th>Child</th><th>Class</th><th>Groups</th><th>For their age</th><th>Book level, last 4</th><th>Questions right</th><th>Last read</th></tr></thead><tbody>
    ${L.map(r => { const lv = r.R.filter(x => x.diff != null).slice(-4).map(x => x.diff), cq = r.R.filter(x => x.comp != null), c = cq[cq.length - 1];
      return `<tr><td><button class="linkbtn" data-open="${esc(r.st.name)}">${esc(r.st.name)}</button></td><td>${esc(r.st.cls)}</td><td>${(r.st.groups || []).map(g => `<span class="gTag">${esc(g)}</span>`).join(' ') || '<span class="note">–</span>'}</td>
        <td>${ageChip(r.s, r.R, r.st)}</td><td>${sparkC(lv, '#257de0')}</td><td>${c ? `<b>${c.comp}%</b> ${sparkC(cq.slice(-4).map(x => x.comp), '#7c3aed', 56, 22)}` : '<span class="note">not asked</span>'}</td><td>${wksAgo(r.z && r.z.when)}</td></tr>`; }).join('')
      || '<tr><td colspan="7" class="note">Nobody here yet.</td></tr>'}</tbody></table></div>
    ${howP('Never read first, then most behind for their age (their latest book read at 90%+ against what their year should read this term); children equally behind, longest since their last reading first. Finished readers aren’t listed. <span style="color:#1d6fd0;font-weight:600">Blue line</span>: book level over their last 4 readings. <span style="color:#7c3aed;font-weight:600">Purple line</span>: % of comprehension questions right over the same readings.')}</section>`;
}
/* ---------- Groups: the ticked groups against the rest of their year ---------- */
function cmpHtml(G) {
  if (!G.some(g => g.rest)) return `<section class="card sumCard"><p class="note">Tick one or more of ${esc(yrName(grpYear))}’s groups above to see them against the rest of ${esc(yrName(grpYear))}.</p></section>`;
  return `<section class="card sumCard"><div class="chart" id="gCmp"></div><div class="slegend" id="lgCmp"></div>
    ${howP(`Each line is a group’s average terms behind or ahead for their age, each term (from each child’s latest book read at 90%+ that term). “Rest of ${esc(yrName(grpYear))}” is every ${esc(yrName(grpYear))} child not in a ticked group. Groups are who’s in them now. The shaded band is on track.`)}</section>`;
}
function drawGroupExtras(k) {
  if (k !== 'cmp' || !$('#gCmp')) return;
  const series = grpG.map((g, i) => {
    const kids = grpRows.filter(r => g.has(r.st)), tks = [...new Set(kids.flatMap(r => r.R.map(x => x.tk)).filter(Boolean))];
    const pts = tks.map(tk => { const vals = [], whens = [];
      for (const r of kids) { const rs = r.R.filter(x => x.tk === tk && x.diff != null && x.exp != null); if (!rs.length) continue;
        const d = levelOf(rs) || rs[rs.length - 1], off = (d.diff - d.exp) / termStep(); vals.push(levelOf(rs) ? off : Math.min(off, -0.5)); whens.push(+rs[rs.length - 1].when); }
      return vals.length ? { x: new Date(mean(whens)), y: Math.round(mean(vals) * 10) / 10, tip: [`${g.name}: ${termsTxt(Math.round(mean(vals) * 2) / 2, true)}`, `${tk} · ${vals.length} child${vals.length === 1 ? '' : 'ren'} read`] } : null; })
      .filter(Boolean).sort((a, b) => a.x - b.x);
    return { name: g.name, colour: g.rest ? 'var(--muted)' : SERIES[i], pts, dash: !!g.rest };
  });
  lineChart($('#gCmp'), series, { name: 'Terms behind or ahead', pad: 0.5, okBand: 2 / termStep(), refs: [[0, 'on track']], legend: $('#lgCmp') });
}
// the dashed "typical words per minute" line on the average WCPM chart: for each grouping that is all one school year
function guideSeries(G) {
  return G.map((g, i) => { const ys = [...new Set(roster.filter(g.has).map(st => st.year).filter(Boolean))]; if (ys.length !== 1) return null;
    const pts = byTerm(readsOf(g), 'wcpm').map(p => ({ x: p.x, y: wcpmGuide(ys[0], +p.tk.split(' T')[1]), tip: [`Typical for ${yrName(ys[0])} ${p.tk.split(' ')[1].replace('T', 'Term ')}`, 'Hasbrouck & Tindal (2017), middle reader'] })).filter(p => p.y != null);
    return pts.length ? { name: `Typical for ${yrName(ys[0])}${G.length > 1 ? ` (${g.name})` : ''}`, colour: g.rest ? 'var(--muted)' : SERIES[i], pts, dash: true } : null; })
    .filter(Boolean).filter((s, i, a) => a.findIndex(x => x.name.split(' (')[0] === s.name.split(' (')[0]) === i);
}

/* ---------- My class: the overview ---------- */
function classAnswerHtml(rows) {
  const n = rows.length, ok = rows.filter(r => okOrAbove(r.s)).length, fin = rows.filter(r => r.s === 'f').length, nm = rows.filter(r => r.s === 'nm').length, mN = rows.filter(r => measured(r.s)).length;
  const behind = rows.filter(r => r.s === 'b' || r.s === 'wb'), stale = behind.filter(r => !r.z || Date.now() - r.z.when >= 28 * 864e5).length, never = rows.filter(r => r.s === 'n').length;
  const order = [...rows].sort((a, b) => { const g = r => r.s === 'f' ? 3 : r.s === 'n' ? 0 : r.s === 'b' || r.s === 'wb' ? 1 : 2;
    return g(a) - g(b) || (a.z ? +a.z.when : 0) - (b.z ? +b.z.when : 0); });
  return `<div class="answer"><b>${mN ? `${ok} of ${mN} ${mN === 1 ? 'is' : 'are'} on track for their age.` : 'Nobody here can be compared with their age yet.'}</b>${fin ? ` ${fin} ${fin === 1 ? 'is' : 'are'} beyond decodables.` : ''}${nm ? ` ${nm} can’t be measured: their year has no ⚑ expectations.` : ''}
      ${behind.length ? `${behind.length} ${behind.length === 1 ? 'is' : 'are'} behind${stale ? `, and ${stale} of them ${stale === 1 ? 'hasn’t' : 'haven’t'} been read for 4 weeks or more` : ''}.` : 'Nobody is behind.'}${never ? ` ${never} ${never === 1 ? 'hasn’t' : 'haven’t'} been read yet.` : ''}</div>`;
}
function classOrderHtml(rows) {
  const n = rows.length;
  const order = [...rows].sort((a, b) => { const g = r => r.s === 'f' ? 3 : r.s === 'n' ? 0 : r.s === 'b' || r.s === 'wb' ? 1 : 2;
    return g(a) - g(b) || (a.z ? +a.z.when : 0) - (b.z ? +b.z.when : 0); });
  return `
      <section class="card sumCard"><h3>The whole class, in reading order</h3><p class="note">Start at the top. ${n} children; scroll for the rest.</p>
        <div class="prio"><table><thead><tr><th>Child</th><th>Last read</th><th>Last book was</th><th>For their age</th></tr></thead><tbody>
        ${order.map(r => `<tr${r.s === 'f' ? ' class="fin"' : ''}><td><button class="linkbtn" data-open="${esc(r.st.name)}">${esc(r.st.name)}</button></td><td>${r.s === 'f' ? '–' : wksAgo(r.z && r.z.when)}</td><td>${r.s === 'f' ? `Finished decodables ${esc(r.st.finished)}` : fitChip(r.z)}</td><td>${ageChip(r.s, r.R, r.st)}</td></tr>`).join('')}</tbody></table></div>
        ${howP('Never read first, then children behind for their age, then everyone else; in each, longest since their last reading first. Beyond decodables sit at the bottom.<br><b>Last book was</b>: accuracy on their latest book. ↑ Too easy 95%+ (move up a level) · ✓ Just right 90–94% (stay) · ↓ Too hard under 90% (step down).<br><b>For their age</b>: their latest book read at 90% or better, against where their year should be this term. Within half a term = on track.')}
        <p class="gActLine" id="clsErrLine"></p>
        ${foldHtml('cls-err', 'What the class gets wrong', 'counting…', `<p class="note" id="clsErrSub">Share of all errors this term.</p><div id="clsErr"><p class="note">Counting…</p></div>
        ${howP(`Every error marked in this class’s readings in Term ${curTerm()}, grouped by mark. Self-corrections, hesitations and sounding out aren’t errors, so they aren’t counted.`)}`, { headId: 'fhErr' })}</section>`;
}
let clsErrRun = 0;
async function drawClassOverview(rows) {
  const run = ++clsErrRun, tk = curTkNow(), counts = {}; let total = 0;
  for (const r of rows) { const sDir = allData[r.st.name] && allData[r.st.name].sDir; if (!sDir) continue;
    for (const x of r.R.filter(x => x.tk === tk && x.base)) {
      const f = await fileIn(sDir, x.base + ' - words.csv'); if (!f || run !== clsErrRun) continue;
      const w = parseCsv(await f.text()), cM = (w[0] || []).indexOf('Marks');
      for (const row of w.slice(1)) for (const t of String(row[cM] || '').split(';').map(s => s.trim()).filter(Boolean)) if (ERRORS.has(t) || t === 'Inserted') { counts[t] = (counts[t] || 0) + 1; total++; } } }
  if (run !== clsErrRun || !$('#clsErr')) return;
  if (!total) { $('#clsErr').innerHTML = `<p class="note">No errors marked in Term ${curTerm()} yet.</p>`; if ($('#fhErr')) $('#fhErr').textContent = 'no errors marked this term'; if ($('#clsErrLine')) $('#clsErrLine').textContent = ''; return; }
  $('#clsErrSub').textContent = `Share of all errors this term (${total}).`;
  const ks = Object.keys(counts).sort((a, b) => counts[b] - counts[a]), mx = counts[ks[0]], pc = t => Math.round(counts[t] / total * 100);
  $('#clsErr').innerHTML = ks.map(t => `<div class="hbar" title="${esc(t)}: ${counts[t]}"><span class="hl">${esc(t)}</span><span class="ht"><i style="width:${(counts[t] / mx * 100).toFixed(1)}%;background:var(${VAR[t]})"></i></span><b>${pc(t)}%</b><span class="note">${counts[t]} of ${total}</span></div>`).join('');
  // the sentence under the reading order, tied to the reading group idea that works on it
  const tip = { Substituted: 'a word that looks or sounds similar. The <b>Slow down and self-check</b> idea works on this', Mispronounced: 'The <b>Decoding</b> idea works on this', Omitted: 'The <b>Slow down and self-check</b> idea works on this', Told: 'The <b>Decoding</b> idea works on this', Inserted: 'The <b>Slow down and self-check</b> idea works on this' }[ks[0]];
  if ($('#clsErrLine')) $('#clsErrLine').innerHTML = `<b>Most mistakes are ${esc(({ Substituted: 'swapped words', Mispronounced: 'words said wrongly', Omitted: 'skipped words', Told: 'words they were told', Inserted: 'added words' })[ks[0]] || ks[0].toLowerCase())}</b> (${pc(ks[0])}% of ${total} errors this term)${tip ? `. ${tip.replace(/^a word/, 'Usually a word')}` : ''}.`;
  if ($('#fhErr')) $('#fhErr').textContent = ks.slice(0, 3).map(t => `${t} ${pc(t)}%`).join(' · ');
}
/* ---------- My class: how the class has moved (middle-half band, middle line, expected; tap names for lines) ---------- */
let bandSel = [];
function bandChart() {
  const el = $('#gBand'), rows = grpRows.filter(r => r.s !== 'f'); if (!el) return;
  const tks = [...new Set(rows.flatMap(r => r.R.map(x => x.tk)).filter(Boolean))].sort((a, b) => { const [ya, ta] = a.split(' T'), [yb, tb] = b.split(' T'); return ya - yb || ta - tb; }).slice(-6);
  bandSel = bandSel.filter(n => grpRows.some(r => r.st.name === n));
  const names = [...grpRows].sort((a, b) => a.st.name.localeCompare(b.st.name));
  const colOf = n => ['#c2410c', '#0f766e', '#7c3aed', '#be185d'][bandSel.indexOf(n) % 4];
  $('#bandNames').innerHTML = names.map(r => { const on = bandSel.includes(r.st.name); return `<button data-band="${esc(r.st.name)}" aria-pressed="${on}"${on ? ` style="--c:${colOf(r.st.name)}"` : ''}>${esc(r.st.name)}</button>`; }).join('') + (bandSel.length ? '<button data-band="" aria-pressed="false">Clear</button>' : '');
  if (!tks.length) { el.innerHTML = emptyHtml('No readings yet', 'The band appears once a few children have been read in a term.'); $('#lgBand').innerHTML = ''; return; }
  const lvl = (r, tk) => { const d = levelOf(r.R.filter(x => x.tk === tk)); return d ? d.diff : null; };
  const q = (a, p) => { const b = [...a].sort((x, y) => x - y), i = (b.length - 1) * p, lo = Math.floor(i); return b[lo] + (b[Math.ceil(i)] - b[lo]) * (i - lo); };
  const yrs = rows.map(r => r.st.year).filter(Boolean), yr = yrs.sort((a, b) => yrs.filter(v => v === b).length - yrs.filter(v => v === a).length)[0];
  const P = tks.map(tk => { const v = rows.map(r => lvl(r, tk)).filter(x => x != null); return v.length ? { tk, lo: q(v, 0.25), mid: q(v, 0.5), hi: q(v, 0.75), n: v.length, exp: yr ? expected(yr, +tk.split(' T')[1]) : null } : { tk, n: 0 }; });
  const lines = bandSel.map(n => { const r = grpRows.find(x => x.st.name === n); return { n, c: colOf(n), pts: tks.map((tk, i) => [i, lvl(r, tk)]).filter(p => p[1] != null) }; });
  const all = [...P.flatMap(p => p.n ? [p.lo, p.hi, p.exp] : []), ...lines.flatMap(l => l.pts.map(p => p[1]))].filter(v => v != null);
  const W = el.clientWidth || 800, H = 280, m = { l: 40, r: 120, t: 14, b: 30 }, y0 = Math.max(0, Math.floor((Math.min(...all) - 4) / 4) * 4), y1 = Math.ceil((Math.max(...all) + 4) / 4) * 4;
  const X = i => m.l + (tks.length < 2 ? (W - m.l - m.r) / 2 : i / (tks.length - 1) * (W - m.l - m.r)), Y = v => m.t + (1 - (v - y0) / (y1 - y0 || 1)) * (H - m.t - m.b);
  const Pn = P.map((p, i) => ({ ...p, i })).filter(p => p.n), path = f => Pn.map((p, k) => `${k ? 'L' : 'M'}${X(p.i).toFixed(1)} ${Y(f(p)).toFixed(1)}`).join(' ');
  const band = Pn.length ? `${path(p => p.hi)} ${[...Pn].reverse().map(p => `L${X(p.i).toFixed(1)} ${Y(p.lo).toFixed(1)}`).join(' ')} Z` : '';
  const E = P.map((p, i) => ({ ...p, i })).filter(p => p.exp != null);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Middle half of the class, term by term, against the expected level${bandSel.length ? ', with ' + bandSel.join(', ') : ''}">
    ${niceTicks(y0, y1, 4).map(t => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}" class="grid"/><text x="${m.l - 6}" y="${Y(t) + 4}" class="ax" text-anchor="end">${t}</text>`).join('')}
    ${tks.map((tk, i) => `<text x="${X(i)}" y="${H - 8}" class="ax" text-anchor="middle">${esc(tk.split(' ')[1].replace('T', 'Term '))}</text>`).join('')}
    ${band ? `<path d="${band}" fill="var(--accent)" fill-opacity=".14"><title>Middle half of the class</title></path><path d="${path(p => p.mid)}" fill="none" stroke="var(--accent)" stroke-width="3"/>` : ''}
    ${Pn.map(p => `<circle cx="${X(p.i)}" cy="${Y(p.mid)}" r="4" fill="var(--accent)"><title>${esc(p.tk)}: middle child ${Math.round(p.mid)}, middle half ${Math.round(p.lo)}–${Math.round(p.hi)} (${p.n} read at 90%+)</title></circle>`).join('')}
    ${E.length > 1 ? `<path d="${E.map((p, k) => `${k ? 'L' : 'M'}${X(p.i)} ${Y(p.exp)}`).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="6 6"/>` : E.map(p => `<line x1="${X(p.i) - 20}" x2="${X(p.i) + 20}" y1="${Y(p.exp)}" y2="${Y(p.exp)}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="6 6"/>`).join('')}
    ${E.length ? `<text x="${X(E[E.length - 1].i) + 8}" y="${Y(E[E.length - 1].exp) + 4}" class="ax" style="fill:var(--ink)">expected</text>` : ''}
    ${lines.map(l => `${l.pts.length > 1 ? `<polyline points="${l.pts.map(p => `${X(p[0])},${Y(p[1])}`).join(' ')}" fill="none" stroke="${l.c}" stroke-width="2"/>` : ''}${l.pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="4.5" fill="${l.c}"><title>${esc(l.n)}, ${esc(tks[p[0]])}: ${p[1]}</title></circle>`).join('')}
      ${l.pts.length ? `<text x="${X(l.pts[l.pts.length - 1][0]) + 10}" y="${Y(l.pts[l.pts.length - 1][1]) + 4}" class="ax" style="fill:var(--ink)">${esc(l.n)}</text>` : ''}`).join('')}</svg>`;
  $('#lgBand').innerHTML = `<span><svg width="26" height="12" aria-hidden="true"><rect x="1" y="1" width="24" height="10" fill="var(--accent)" fill-opacity=".2"/><line x1="1" x2="25" y1="6" y2="6" stroke="var(--accent)" stroke-width="2.5"/></svg>Middle half · middle child</span><span><svg width="26" height="10" aria-hidden="true"><line x1="1" x2="25" y1="5" y2="5" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 4"/></svg>Expected${yr ? ` (${esc(yrName(yr))})` : ''}</span>`;
}
$('#sumBody').addEventListener('click', e => {
  const b = e.target.closest('[data-band]'); if (!b) return;
  const n = b.dataset.band; if (!n) bandSel = []; else if (bandSel.includes(n)) bandSel = bandSel.filter(x => x !== n); else { bandSel.push(n); if (bandSel.length > 4) bandSel.shift(); }
  bandChart();
});

/* ---------- One student: Mark as finished ---------- */
const todayAu = () => new Date().toLocaleDateString('en-AU', { day: '2-digit', month: '2-digit', year: 'numeric' });
function finBtnHtml(st) {
  if (!root || rosterSample || !st || !roster.some(x => x.name === st.name)) return '';
  return st.finished ? `<span class="st st-f" title="Finished the decodable checks on ${esc(st.finished)}">${ST.f.i} ${ST.f.t}</span><button class="btn sm finBtn" data-fin="0">Undo finished</button>`
    : `<button class="btn sm finBtn" data-fin="1" title="For a child who no longer needs reading checks: shown as Beyond decodables (not counted as on track or behind) and drop out of lists">✓ Mark as finished</button>`;
}
$('#sumBody').addEventListener('click', async e => {
  const b = e.target.closest('[data-fin]'); if (!b || !sumData) return;
  const name = sumData.name, first = name.split(' ')[0], on = b.dataset.fin === '1';
  if (on && !(await ask(`<b>Mark ${esc(first)} as finished?</b> ${esc(first)} no longer needs reading checks. Their readings stay. They show as Beyond decodables (not counted as on track or behind), and drop out of the reading lists, flags and “read this term” counts. You can undo this.`, 'Mark as finished', 'Cancel'))) return;
  b.disabled = true;
  try { await editStudents(r => r.name === name ? { finished: on ? todayAu() : '' } : null); }
  catch (err) { console.warn(err); b.disabled = false; say('Not saved: close Students.csv in Excel, then try again.'); return; }
  allData = null; wantStudent = name; await openSummaries(true);
  say(on ? `✓ ${first} is marked as finished.` : `✓ ${first} is back in the reading checks.`);
});

/* ---------- Whole school: are readings happening, and how many are on track ---------- */
function renderSchool() {
  const now = Date.now(), tk = curTkNow(), rows = roster.map(st => { const R = (allData[st.name] || { reads: [] }).reads; return { st, R, z: R[R.length - 1], s: stuStatus(st, R) }; });
  const live = rows.filter(r => r.s !== 'f'), readT = live.filter(r => r.R.some(x => x.tk === tk));
  const behind = live.filter(r => r.s === 'b' || r.s === 'wb'), recent = behind.filter(r => r.z && now - r.z.when < 28 * 864e5);
  const okN = rows.filter(r => okOrAbove(r.s)).length, mN = rows.filter(r => measured(r.s)).length, tgt = tgtPref(), pc = (a, b) => b ? Math.round(a / b * 100) : 0;
  const classes = [...new Set(roster.map(x => x.cls).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const C = classes.map(c => { const rs = rows.filter(r => r.st.cls === c), lv = rs.filter(r => r.s !== 'f'), rd = lv.filter(r => r.R.some(x => x.tk === tk)), bh = lv.filter(r => r.s === 'b' || r.s === 'wb'), bhR = bh.filter(r => r.z && now - r.z.when < 28 * 864e5), ok = rs.filter(r => okOrAbove(r.s));
    return { c, n: rs.filter(r => measured(r.s)).length, lv: lv.length, rd: rd.length, bh: bh.length, bhR: bhR.length, ok: ok.length, short: (lv.length && rd.length / lv.length < 0.8) || (bh.length && bhR.length / bh.length < 0.5) }; });
  const shortC = C.filter(x => x.short);
  const ys = yearsInRoster().filter(Boolean), Yc = ys.map(y => { const rs = rows.filter(r => r.st.year === y); return { y, n: rs.filter(r => measured(r.s)).length, ok: rs.filter(r => okOrAbove(r.s)).length, f: rs.filter(r => r.s === 'f').length, nm: rs.filter(r => r.s === 'nm').length }; });
  const mbar = (a, b) => `<span class="mbar"><i style="--w:${pc(a, b)}%"></i><span>${a}/${b}</span></span>`;
  $('#sumBody').innerHTML = `<div class="answer"><b>${shortC.length ? `${shortC.length} of ${C.length} class${C.length === 1 ? '' : 'es'} need${shortC.length === 1 ? 's' : ''} more readings.` : 'Readings are happening in every class.'}</b>
      ${shortC.length ? `Check ${shortC.map(x => esc(x.c)).join(', ')}: the shaded rows below show what’s missing.` : `${okN} of ${mN} children who can be measured are on track or above.`}</div>
    <div class="tiles gTiles">
      ${tile('Read this term', `${pc(readT.length, live.length)}%`, `${readT.length} of ${live.length} still in the program · ${live.length - readT.length} not yet${rows.length - live.length ? ` · ${rows.length - live.length} beyond decodables` : ''}`)}
      ${tile('Behind, and read in the last 4 weeks', `${recent.length} of ${behind.length}`, 'Children behind should be read every 4 weeks')}
      ${tile('On track or above', `${okN} of ${mN}`, `${pc(okN, mN)}% of those measured · target ${tgt}%`)}
    </div>
    <h2 class="secH2">Are readings happening in each class?</h2>
    <section class="card sumCard"><p class="note">Tap a class to open its own summary.</p><div class="tblWrap"><table class="schTbl"><thead><tr><th>Class</th><th>Read this term</th><th>Behind, read in the last 4 weeks</th><th>On track or above</th><th></th></tr></thead><tbody>
      ${C.map(x => `<tr${x.short ? ' class="short"' : ''}><td><b>${esc(x.c)}</b></td><td>${mbar(x.rd, x.lv)}</td><td>${x.bh ? mbar(x.bhR, x.bh) : '<span class="note">nobody behind</span>'}</td><td>${x.n ? `${x.ok}/${x.n} · ${pc(x.ok, x.n)}%` : '<span class="note">not measured</span>'}</td><td><button class="linkbtn" data-opencls="${esc(x.c)}">Open ${esc(x.c)} →</button></td></tr>`).join('')}</tbody></table></div>
      <details class="how"><summary>How it’s worked out</summary><div>Read this term: children with a reading since Term ${curTerm()} began. Beyond decodables are left out.<br>Behind, read in the last 4 weeks: children behind for their age who had a reading in the last 4 weeks.<br>A class is shaded when under 80% have been read this term, or under half of those behind were read lately.</div></details></section>
    <h2 class="secH2">How is each year group going?</h2>
    <section class="card sumCard"><div id="schStrips"></div><p class="note">${stLegend()} Each child’s latest book read at 90% or better, against their year’s ⚑ markers. Beyond decodables and Not measured are counted on their own, never as on track.</p></section>
    ${foldHtml('sch-target', 'Each year group against the target', `${Yc.filter(x => x.n).map(x => `${esc(yrName(x.y))} ${pc(x.ok, x.n)}%`).join(' · ')} · target ${tgt}%`, `    <div class="ovRow"><section class="card sumCard"><div class="quadSet"><label>School target <input type="number" id="tgtPct" min="10" max="100" step="5">% on track or above</label></div><div class="trendCards" id="gTrend"></div>
      <p class="note">The share of each year group on track or above, term by term. Dotted green = the school target. A hollow dot means fewer than half were read that term.</p></section>
      <section class="card sumCard"><h3>Now</h3><div class="answer" style="font-size:15px;padding:10px 12px;margin-bottom:12px"><b>Only books read at 90% accuracy or better count.</b></div>
        <div class="yrCounts">${Yc.map(x => `<span>${esc(yrName(x.y))}</span><span>${x.n ? `<b>${x.ok} of ${x.n}</b> measured · ${pc(x.ok, x.n)}%` : '<span class="note">not measured</span>'}${x.f ? ` · ${x.f} beyond decodables` : ''}${x.nm ? ` · ${x.nm} not measured` : ''}</span>`).join('')}<span class="tot">All</span><span class="tot"><b>${okN} of ${mN}</b> measured · ${pc(okN, mN)}%</span></div>
        <details class="how"><summary>How it’s worked out</summary><div>On track or above: their latest book read at 90% or better is at their year’s level for this term, or higher (within half a term counts).<br>Percentages use only children who can be measured. Beyond decodables (finished the decodable checks) and Not measured (their year has no ⚑ markers) are counted on their own, never as on track.<br>Speed isn’t part of it.</div></details></section></div>`)}`;
  schRows = rows; drawSchool();
}
let schRows = [];
function drawSchool() {
  if (!$('#gTrend')) return;
  const G = yearsInRoster().filter(Boolean).map(y => ({ id: 'y:' + y, name: yrName(y), has: st => st.year === y }));
  trendCards(G, schRows.map(r => ({ ...r })));
  if ($('#schStrips')) classSnapshot($('#schStrips'), G.map((g, i) => ({ g, colour: SERIES[i], rows: schRows.filter(r => g.has(r.st)) })), 'strips');
}
$('#sumBody').addEventListener('click', e => {
  const b = e.target.closest('[data-opencls]'); if (!b) return;
  clsTemp = b.dataset.opencls; sumMode = 'cls'; openSummaries();
});
// a tab chosen by hand goes back to the teacher's own class (capture: before the tab's own handler opens it)
document.addEventListener('click', e => { if (e.target.closest('[data-smode]')) clsTemp = ''; }, true);

/* ---------- One student: the suggested word list (suggestWords in stulists.js) ---------- */
let sugRun = 0, sugNow = null;
async function fillSuggest() {
  const run = ++sugRun, name = sumData && sumData.name; if (!name || !$('#sugWords')) return;
  const S = await suggestWords(name); if (run !== sugRun || !$('#sugWords')) return;
  sugNow = S;
  if (!S || !S.seen) { $('#sugWords').innerHTML = '<p class="note">No marked words yet: this appears after their first saved reading.</p>'; return; }
  const col = (t, sub, L, cls) => `<div class="sugCol ${cls}"><b>${t} <span class="note">(${L.length})</span></b><span class="note">${sub}</span><div class="chips">${L.map(w => `<span class="chip sugChip ${cls}" title="${esc(`Read ${w.n} time${w.n === 1 ? '' : 's'}: ${w.hist.map(h => ({ clean: '✓', shaky: '~', err: '✗', told: 'told' })[h.o]).join(' ')}`)}">${esc(w.w)}</span>`).join('') || '<span class="note">none yet</span>'}</div></div>`;
  const first = name.split(' ')[0], picked = [...S.known, ...S.tricky, ...S.hard].map(w => w.w);
  $('#sugWords').innerHTML = `<div class="sugGrid">${col('Known', 'read cleanly the last two times: for confidence', S.known, 'k')}${col('Trickier', 'shaky or wrong at some point: practise these', S.tricky, 't')}${col('Very hard', 'wrong more than once, or told last time: a small stretch', S.hard, 'h')}</div>
    <div class="bar" style="margin-top:10px">${picked.length ? `<button class="btn sm pri" id="sugAdd">＋ Add these ${picked.length} to ${esc(first)}’s word lists</button>` : ''}<span class="note">Hover a word to see how each reading went (✓ clean · ~ shaky · ✗ wrong).</span></div>
    ${howP(`From every word ${esc(first)} has read in a passage (${S.seen} different words; names left out). <b>Known</b>: read with no marks at least twice, including the last two times; longer words and words from harder passages first. <b>Trickier</b>: self-corrected, hesitated, sounded out or wrong at some point, but not stuck. <b>Very hard</b>: wrong the last time and more than once before, or told the last time.`)}`;
}
$('#sumBody').addEventListener('click', async e => {
  if (e.target.id !== 'sugAdd' || !sugNow || !sumData) return;
  const b = e.target, name = sumData.name; b.disabled = true;
  try { const made = await addSuggestedList(name, sugNow); wantStudent = name; await openSummaries(); say(`✓ Added ${made.length} colour-coded list${made.length === 1 ? '' : 's'} to ${name.split(' ')[0]}’s word lists (${made.map(x => x.split(' · ')[0]).join(', ')}). Words tick themselves off as they’re read.`); }
  catch (err) { console.warn(err); b.disabled = false; say('Not saved: is their word lists file open in Excel?'); }
});

/* ---------- My class / Groups: everyone's suggested word lists, to see and print (9 Dec 2026, Ev) ----------
   One card per child (suggestWords in stulists.js). "Print word cards" prints four cards to an A4 page, with dashed
   lines to cut along, for teachers to hand out. On the printout the lists have child-friendly names. */
const KID_NAMES = { known: 'Words I can read', tricky: 'Words to practise', hard: 'Challenge words' };
let cwRun = 0, cwData = [], cwKinds = { known: true, tricky: true, hard: true };
async function fillClassWords(rows) {
  const run = ++cwRun, box = $('#gWords'); if (!box) return;
  const kids = rows.filter(r => r.R.length).map(r => r.st).sort((a, b) => a.name.localeCompare(b.name));
  if (!kids.length) { box.innerHTML = '<p class="note">No readings yet: word lists appear after each child’s first saved reading.</p>'; return; }
  box.innerHTML = `<p class="note">Working out ${kids.length} children’s words…</p>`;
  const job = busyStart('Working out word lists', kids.length), out = [];
  try {
    for (const st of kids) { job.step(`${st.name}’s readings`); const S = await suggestWords(st.name); if (run !== cwRun) return; if (S && S.seen) out.push({ st, S }); }
  } finally { job.done(); }
  cwData = out; drawClassWords();
}
function drawClassWords() {
  const box = $('#gWords'); if (!box) return;
  const row = (K, L) => L.length ? `<div class="cwRow"><span class="cwK" style="--c:${K.c}">${K.t.replace(' words', '')}</span><span class="chips">${L.map(w => `<span class="chip sugChip ${K.k[0]}">${esc(w.w)}</span>`).join('')}</span></div>` : '';
  box.innerHTML = cwData.length ? `<div class="cwGrid">${cwData.map(({ st, S }) => `<div class="cwCard"><button class="linkbtn" data-open="${esc(st.name)}"><b>${esc(st.name)}</b></button>
    ${SUG_KINDS.filter(K => cwKinds[K.k]).map(K => row(K, S[K.k] || [])).join('') || '<p class="note">None of the ticked lists.</p>'}</div>`).join('')}</div>`
    : '<p class="note">No marked words yet.</p>';
}
function printClassWords() {
  if (!cwData.length) { say('No word lists to print yet.'); return; }
  const kinds = SUG_KINDS.filter(K => cwKinds[K.k]); if (!kinds.length) { say('Tick at least one list to print.'); return; }
  const first = cwData.map(d => d.st.name.split(' ')[0]), dup = n => first.filter(x => x === n).length > 1;
  const nameOf = st => { const [f, ...r] = st.name.split(' '); return dup(f) && r.length ? `${f} ${r[r.length - 1][0]}.` : f; };
  $('#sheetPrint').innerHTML = `<div class="cwPrint">${cwData.map(({ st, S }) => `<div class="cwPCard"><h2>${esc(nameOf(st))}</h2>
    ${kinds.map(K => (S[K.k] || []).length ? `<div class="cwPRow" style="--c:${K.c}"><h3>${KID_NAMES[K.k]}</h3><p>${S[K.k].map(w => `<span>${esc(w.w)}</span>`).join(' ')}</p></div>` : '').join('')}</div>`).join('')}</div>`;
  window.print();
}
$('#sumBody').addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.cwk; if (!k) return; cwKinds[k] = e.target.checked; drawClassWords(); });
$('#sumBody').addEventListener('click', e => { if (e.target.id === 'cwPrint') printClassWords(); });

/* ---------- the next passage to give a child (9 Dec 2026, Ev: every screen says what to do next) ----------
   From the latest reading's book fit: Too easy → the nearest harder passage; Just right → another at about the same
   difficulty (within 2); Too hard → the nearest easier one. One they haven't read if there is one. */
function nextPassage(readTitles, diff, acc) {
  const f = fitOf(acc); if (!f || diff == null) return null;
  const L = (myPass && myPass.length ? myPass : PASSAGES).filter(p => p.num != null), done = new Set(readTitles.filter(Boolean).map(orcName));
  const fresh = p => !done.has(orcName(p.title));
  const pool = f.k === 'easy' ? L.filter(p => p.num > diff).sort((a, b) => a.num - b.num)
    : f.k === 'hard' ? L.filter(p => p.num < diff).sort((a, b) => b.num - a.num)
    : L.filter(p => Math.abs(p.num - diff) <= 2).sort((a, b) => Math.abs(a.num - diff) - Math.abs(b.num - diff) || (fresh(b) - fresh(a)) || b.num - a.num);      // ties: unread, then the harder one
  // nearest first, but skip ahead past read ones only while they're at the same difficulty as the nearest
  const near = pool.length ? pool[0].num : null, pick = pool.find(p => fresh(p) && (f.k === 'right' || p.num === near || Math.abs(p.num - near) <= 2)) || pool[0];
  return { f, p: pick || null, fresh: pick ? fresh(pick) : false };
}
const passName = p => String(p.title).replace(/^L\d+\s*/, '');
// one line: "Next time: move up to The Kite (difficulty 26)."
function nextStepHtml(readTitles, diff, acc) {
  const n = nextPassage(readTitles, diff, acc); if (!n) return '';
  const what = n.f.k === 'easy' ? 'move up to' : n.f.k === 'hard' ? 'step down to' : 'stay at about this difficulty, with';
  const body = n.p ? `${what} <b>${esc(passName(n.p))}</b> (difficulty ${n.p.num})${n.fresh ? '' : ', which they’ve read before'}.`
    : n.f.k === 'easy' ? 'a harder passage, but there isn’t one in your folder yet.' : n.f.k === 'hard' ? 'an easier passage, but there isn’t one in your folder yet.' : 'stay at about this difficulty.';
  return `<p class="nextStep"><span class="fit fit-${n.f.k}">${n.f.i} ${n.f.t}</span> Next time: ${body}</p>`;
}

/* ---------- Summaries text size: A− / A+, remembered in this browser (9 Dec 2026). Scales the summary body (charts
   redraw to fit). 90% to 150% in 10% steps. ---------- */
let sumZoom = (() => { try { const v = +localStorage.getItem('rrt-sumzoom'); return v >= 0.9 && v <= 1.5 ? v : 1; } catch { return 1; } })();
function applySumZoom(redraw) {
  $('#sumBody').style.zoom = sumZoom === 1 ? '' : sumZoom;
  $('#sumSmaller').disabled = sumZoom <= 0.9; $('#sumBigger').disabled = sumZoom >= 1.5;
  $('#sumBigger').title = `Bigger text (now ${Math.round(sumZoom * 100)}%)`;
  if (redraw) dispatchEvent(new Event('resize'));      // charts are drawn to their box's width
}
for (const [id, d] of [['#sumSmaller', -0.1], ['#sumBigger', 0.1]]) $(id).addEventListener('click', () => {
  sumZoom = Math.round(Math.min(1.5, Math.max(0.9, sumZoom + d)) * 10) / 10;
  try { localStorage.setItem('rrt-sumzoom', sumZoom); } catch { }
  applySumZoom(true);
});
applySumZoom(false);

/* ---------- a suggested passage when a child is chosen to read (15 Dec 2026, Ev) ----------
   From their latest reading's book fit (the same rule as "Next time" after a reading). With no readings yet: the passage
   nearest what's expected for their school year this term, from the ⚑ markers on the Difficulty ladder. The suggestion is
   chosen in the passage list, with a one-line reason; the teacher can pick any other. A passage the teacher picked
   themselves is never replaced: they get a "Use the suggestion" button instead. */
let passAuto = false, passSugIdx = null, passSugFor = '', passManualFor = null;
async function suggestFor(name) {
  const st = roster.find(x => x.name === name); if (!st) return null;
  if (st.finished) return { why: `${esc(name.split(' ')[0])} is marked as finished (Beyond decodables), so there’s no passage to suggest.` };
  let reads = [];
  if (root && typeof readStudent === 'function') { try { reads = (await readStudent(name)).reads || []; } catch { } }
  const z = [...reads].reverse().find(x => x.acc != null && x.diff != null);
  const idxOf = p => p ? PASSAGES.findIndex(q => q.title === p.title) : -1;
  if (z) {
    const n = nextPassage(reads.map(x => x.passage), z.diff, z.acc); if (!n || !n.p) return null;
    const what = n.f.k === 'easy' ? 'so move up' : n.f.k === 'hard' ? 'so step down' : 'so stay at about this difficulty';
    return { i: idxOf(n.p), p: n.p, why: `Last read <b>${esc(passName({ title: z.passage }))}</b> (difficulty ${z.diff}) at ${Math.round(z.acc)}%${z.when ? ` on ${esc(fmtDate(z.when))}` : ''}: <b>${n.f.t.toLowerCase()}</b>, ${what}${n.fresh ? '' : '. They’ve read this one before'}.` };
  }
  if (!st.year) return { why: `No readings yet. Set ${esc(name.split(' ')[0])}’s school year (＋ Students › School years &amp; groups) to get a suggestion.` };
  if (!expectations.length && typeof loadExpectations === 'function') { try { await loadExpectations(); } catch { } }
  const term = +$('#termSel').value || null, s = term ? suggestPassage(st.year, term) : null;
  if (!s || s.e == null || !PASSAGES[s.i]) return { why: `No readings yet, and no ⚑ marker on the Difficulty ladder covers ${esc(yearName(st.year))}${term ? ` in Term ${term}` : ''}.` };
  return { i: s.i, p: PASSAGES[s.i], why: `No readings yet. Expected for <b>${esc(yearName(st.year))}</b> in Term ${term}: about difficulty ${s.e} (from the ⚑ markers on the Difficulty ladder).` };
}
async function showSuggestion(fill = true) {
  const el = $('#passSug'), name = $('#student').value;
  if (!name || t0 !== null) { el.hidden = true; passSugIdx = null; return; }
  passSugFor = name; const s = await suggestFor(name);
  if (passSugFor !== name || t0 !== null) return;      // another child was chosen while this was worked out
  if (!s) { el.hidden = true; passSugIdx = null; return; }
  passSugIdx = s.p && s.i >= 0 ? s.i : null;
  const cur = $('#passageSel').value;
  if (fill && passSugIdx != null && (cur === '' || passAuto) && String(passSugIdx) !== cur) {      // fill it in, unless the teacher chose one
    $('#passageSel').value = passSugIdx; passAuto = true; $('#passageSel').dispatchEvent(new Event('change'));
  }
  const on = passSugIdx != null && $('#passageSel').value === String(passSugIdx);
  el.innerHTML = passSugIdx == null ? `<span class="psK">No suggestion</span> ${s.why}`
    : `<span class="psK">★ Suggested${on ? ' and chosen' : ''}:</span> <b>${esc(passName(s.p))}</b> (difficulty ${s.p.num}). ${s.why}
       ${on ? '<span class="note">Choose a different passage above if you like.</span>' : '<button class="btn sm" id="passSugUse" type="button">Use the suggestion</button>'}`;
  el.hidden = false;
}
// a passage picked by hand for the previous child can be replaced; one picked before any child was chosen is kept
$('#student').addEventListener('change', () => { passAuto = passManualFor !== ''; passManualFor = null; setTimeout(showSuggestion, 60); });
$('#passageSel').addEventListener('change', e => { if (e.isTrusted) { passAuto = false; passManualFor = $('#student').value; } if (t0 === null && $('#student').value) setTimeout(() => showSuggestion(false), 0); });
$('#termSel').addEventListener('change', () => setTimeout(showSuggestion, 0));
$('#passSug').addEventListener('click', e => { if (e.target.id !== 'passSugUse' || passSugIdx == null) return; $('#passageSel').value = passSugIdx; passAuto = true; $('#passageSel').dispatchEvent(new Event('change')); });
