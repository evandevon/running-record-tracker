/* Reading check · parent.js — One student's Parent view, for parent–teacher interviews (20 Dec 2026, Ev).
   A calm screen to show a family: one plain sentence on how their child is going, their book level over time (the
   expected line only if ticked), every recording to play, and the words they can read and are practising. No other
   children, no group names, no "below". Two printouts: a one-page take-home summary, and word cards of up to 7 words.
   Loaded after export.js; uses sumData, lineChart, yearBands, styledCopy, suggestWords, fileIn, fitOf, wcpmGuide. */
let parentView = false, pvExp = false, pvWords = null, pvAudio = null;
const PV_CARD = 7;      // words on a card

const firstName = n => String(n || '').split(' ')[0];
// what to say: the sentence, what we're working on, and how to help at home
function parentText(D, S) {
  const R = D.reads, z = R[R.length - 1], nm = firstName(D.name), yNow = new Date().getFullYear();
  const thisYear = R.filter(x => x.when && x.when.getFullYear() === yNow), a = (thisYear.length ? thisYear : R).find(x => x.diff != null), lv = levelShown(R);
  const guide = z ? wcpmGuide(z.year, z.term) : null, slow = guide != null && z.wcpm != null && z.wcpm < guide * 0.9;
  let main;
  if (D.st.finished) main = `${nm} has finished the decodable reading checks and is reading beyond them.`;
  else {
    const acc = z.acc == null ? '' : z.acc >= 95 ? 'reads almost every word correctly' : z.acc >= 90 ? 'reads most words correctly' : 'is working on reading each word correctly';
    const pace = guide == null || z.wcpm == null ? '' : slow ? ', and is building up speed' : ', at a good pace';
    main = acc ? `${nm} ${acc}${pace}.` : `${nm} has had ${R.length} reading check${R.length === 1 ? '' : 's'}.`;
  }
  const more = a && lv && lv.diff > a.diff ? `${nm} has moved up to harder books ${thisYear.length ? 'this year' : 'since the first check'} (difficulty ${a.diff} to ${lv.diff}).` : lv ? `${nm} is reading books at difficulty ${lv.diff}.` : '';
  const focus = [], help = [];
  const comp = [...R].reverse().find(x => x.comp != null);
  if (comp && comp.comp < 75) { focus.push(['Understanding what they read', 'answering “why” and “how” questions, not just “what happened”']); help.push('Stop now and then to ask “Why do you think…?”', 'Ask them to tell you the story in their own words afterwards.'); }
  if (z.acc != null && z.acc < 90) { focus.push(['Reading each word carefully', 'looking all the way through a word and sounding it out']); help.push('Let them have a go at a tricky word before you help: “Sound it out, then check it makes sense.”'); }
  if (slow) { focus.push(['Smoother reading', 'reading in phrases, with expression, rather than word by word']); help.push('Read a favourite book again: second and third readings build smooth reading.'); }
  const prac = (S && S.tricky || []).slice(0, 5).map(w => w.w);
  if (prac.length) { focus.push(['Words to practise', prac.join(', ') + ' (on their word cards)']); help.push('Practise the word cards for a few minutes, a few times a week.'); }
  if (!focus.length) { focus.push(['Keep reading widely', 'longer books, and talking about them']); help.push('Read together every day, and talk about the story.'); }
  return { main, more, focus, help: [...new Set(help)] };
}

async function renderParent() {
  const D = sumData, R = D.reads, nm = firstName(D.name);
  if (!pvWords || pvWords.name !== D.name) { pvWords = { name: D.name, S: null }; try { pvWords.S = await suggestWords(D.name, { known: 28, tricky: 28, hard: 7 }); } catch (e) { console.warn(e); } }
  if (!parentView || sumData !== D) return;
  const S = pvWords.S, T = parentText(D, S), yr = D.st.year ? yrName(D.st.year) : '';
  const recs = R.map((x, i) => ({ x, i })).filter(o => o.x.rec);
  const wordRow = (t, ws, c) => ws && ws.length ? `<div class="pvWords" style="--c:${c}"><h4>${t}</h4><p>${ws.map(w => `<span>${esc(w.w)}</span>`).join(' ')}</p></div>` : '';
  $('#sumBody').innerHTML = `
    <div class="sumHead"><h2>${esc(D.name)}</h2>${pvSwitch()}<span class="note">${[esc(D.st.cls || ''), esc(yr)].filter(Boolean).join(' · ')} · ${R.length} reading check${R.length === 1 ? '' : 's'}</span></div>
    <div class="pvTools"><label><input type="checkbox" id="pvExp"${pvExp ? ' checked' : ''}> Show the expected line</label><button type="button" class="btn" id="pvPrint">🖶 Print for home</button><button type="button" class="btn" id="pvCards"${S ? '' : ' disabled'}>🖶 Print word cards</button></div>
    <div class="answer pvAnswer"><b>${esc(T.main)}</b> ${esc(T.more)}</div>
    <section class="card sumCard"><h3>${esc(nm)}’s book level</h3><div class="chart" id="pChart"></div>
      <p class="note">Each dot is one reading check. Higher means harder books. The labels on the right show which year each level is usually read in.${pvExp ? ' The dashed line is what’s typical for their year.' : ''}</p></section>
    <section class="card sumCard"><h3>Hear ${esc(nm)} reading · ${recs.length} recording${recs.length === 1 ? '' : 's'}</h3>
      ${recs.length ? `<div class="pvRecs">${recs.map(({ x, i }, k) => `<div class="pvRec"><button type="button" class="btn" data-prec="${i}" aria-label="Play ${esc(x.passage)}, ${esc(fmtDate(x.when))}">▶</button><div><b>${esc(fmtDate(x.when))}</b> · ${esc(x.passage)}<br><span class="note">Difficulty ${x.diff ?? '–'}${x.acc != null ? ` · ${x.acc}% of words right` : ''}</span></div>${k === 0 && recs.length > 1 ? '<span class="pvTag">First</span>' : k === recs.length - 1 && recs.length > 1 ? '<span class="pvTag">Latest</span>' : ''}</div>`).join('')}</div>
      ${recs.length > 1 ? '<button type="button" class="btn pri" id="pvFirstLast">▶ Play the first and latest, one after the other</button>' : ''}` : '<p class="note">No recordings saved.</p>'}</section>
    <div class="sumTwo">
      <section class="card sumCard"><h3>What we’re working on</h3><ul class="pvList">${T.focus.map(([h, t]) => `<li><b>${esc(h)}</b>: ${esc(t)}.</li>`).join('')}</ul></section>
      <section class="card sumCard"><h3>How to help at home</h3><ul class="pvList">${T.help.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>
    </div>
    <section class="card sumCard"><h3>${esc(nm)}’s words</h3>${S ? wordRow('Words I can read', S.known, '#0f766e') + wordRow('Words to practise', S.tricky, '#1d4ed8') + wordRow('Challenge words', S.hard, '#6d28d9') || '<p class="note">Words appear after a few reading checks.</p>' : '<p class="note">Words appear after a few reading checks.</p>'}
      <p class="note">From the words in their reading checks: read correctly the last two times, still tricky, or hard last time.</p></section>
    <p class="note">The Parent view leaves out other children, group names and comparisons with other children. Switch back to Teacher view for the full detail.</p>`;
  drawParent();
}
const pvSwitch = () => `<span class="seg pvSeg" role="group" aria-label="View"><button type="button" class="btn sm" data-pv="0" aria-pressed="${!parentView}">Teacher view</button><button type="button" class="btn sm" data-pv="1" aria-pressed="${parentView}">Parent view</button></span>`;
function drawParent() {
  const D = sumData, el = $('#pChart'); if (!D || !el) return;
  const pts = D.reads.filter(x => x.diff != null).map(x => ({ x: x.when, y: x.diff, tip: [`${fmtDate(x.when)}: ${x.passage}`, `Difficulty ${x.diff}${x.acc != null ? ` · ${x.acc}% of words right` : ''}`] }));
  const exp = D.reads.filter(x => x.exp != null).map(x => ({ x: x.when, y: x.exp, tip: [`Typical for ${yrName(x.year)} Term ${x.term}: ${x.exp}`] }));
  lineChart(el, [{ name: firstName(D.name), colour: SERIES[0], pts }, ...(pvExp && exp.length ? [{ name: 'Typical for their year', colour: 'var(--muted)', pts: exp, dash: true }] : [])],
    { min: 1, max: 100, pad: 6, name: 'Book level', tall: true, yearBands: yearBands() });
}

// recordings: one player at a time; "first and latest" plays both in turn
async function pvPlay(i, then) {
  const D = sumData, x = D.reads[i]; if (!x || !x.rec) return;
  const f = await fileIn(D.sDir, x.rec); if (!f) { say('That recording isn’t in the folder.'); return; }
  if (pvAudio) { pvAudio.pause(); URL.revokeObjectURL(pvAudio.src); }
  pvAudio = new Audio(URL.createObjectURL(f)); pvAudio.onended = () => { if (then) then(); };
  document.querySelectorAll('[data-prec]').forEach(b => b.textContent = '▶'); const b = $(`[data-prec="${i}"]`); if (b) b.textContent = '❚❚';
  pvAudio.play().catch(e => console.warn(e)); say(`Playing ${fmtDate(x.when)}: ${x.passage}`);
}

// printouts go through #sheetPrint, like the class word cards
function printTakeHome() {
  const D = sumData, nm = firstName(D.name), T = parentText(D, pvWords && pvWords.S), yr = D.st.year ? yrName(D.st.year) : '';
  const chart = $('#pChart svg') ? styledCopy($('#pChart svg')) : '';
  $('#sheetPrint').innerHTML = `<div class="pvPrint"><header><h1>${esc(nm)}’s reading</h1><span>${[esc(D.st.cls || ''), esc(yr), `Term ${curTerm()}, ${new Date().getFullYear()}`].filter(Boolean).join(' · ')}</span></header>
    <p class="pvBig"><b>${esc(T.main)}</b> ${esc(T.more)}</p>${chart}<p class="pvSmall">Each dot is one reading check. Higher means harder books.</p>
    <div class="pvCols"><div><h2>What we’re working on</h2><ul>${T.focus.map(([h, t]) => `<li><b>${esc(h)}</b>: ${esc(t)}.</li>`).join('')}</ul></div>
    <div><h2>How you can help</h2><ul>${T.help.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div></div>
    <h2>Reading checks</h2><p class="pvSmall">${D.reads.map(x => `${esc(fmtDate(x.when))} · ${esc(x.passage)}${x.acc != null ? ` · ${x.acc}% of words right` : ''}`).join('<br>')}</p>
    <p class="pvSmall">Questions? Talk to ${esc(nm)}’s teacher.</p></div>`;
  window.print();
}
function printWordCards() {
  const D = sumData, S = pvWords && pvWords.S, nm = firstName(D.name); if (!S) return;
  const kinds = [['known', 'Words I can read', 'Read these fast, like a race', '#0f766e'], ['tricky', 'Words to practise', 'Say them, then spell them', '#1d4ed8'], ['hard', 'Challenge words', 'Look, say, cover, write, check', '#6d28d9']];
  const cards = [];
  for (const [k, t, sub, c] of kinds) { const ws = S[k] || [], n = Math.ceil(ws.length / PV_CARD);
    for (let j = 0; j < n; j++) cards.push(`<div class="cwPCard pvCard" style="--c:${c}"><h2>${esc(nm)}: ${t}${n > 1 ? ` · ${j + 1} of ${n}` : ''}</h2><p class="pvSub">${sub}</p><p class="pvW">${ws.slice(j * PV_CARD, (j + 1) * PV_CARD).map(w => `<span>${esc(w.w)}</span>`).join(' ')}</p></div>`); }
  if (!cards.length) { say('No words to put on cards yet.'); return; }
  cards.push(`<div class="cwPCard pvCard"><h2>How to use the cards</h2><ol class="pvHow"><li>Read the cards together, 3–5 minutes.</li><li>Words read quickly three days in a row move to “Words I can read”.</li><li>Spelling: look, say, cover, write, check.</li><li>Keep it short and fun. Stop while it’s still easy.</li></ol></div>`);
  $('#sheetPrint').innerHTML = `<div class="cwPrint">${cards.join('')}</div>`;
  window.print();
}

$('#sumBody').addEventListener('click', e => {
  const v = e.target.closest('[data-pv]');
  if (v) { const on = v.dataset.pv === '1'; if (on === parentView) return; parentView = on; if (pvAudio) pvAudio.pause(); if (on) renderParent(); else { renderSummary(); } return; }
  const p = e.target.closest('[data-prec]');
  if (p) { const i = +p.dataset.prec; if (pvAudio && !pvAudio.paused && p.textContent === '❚❚') { pvAudio.pause(); p.textContent = '▶'; } else pvPlay(i); return; }
  if (e.target.closest('#pvFirstLast')) { const recs = sumData.reads.map((x, i) => x.rec ? i : -1).filter(i => i >= 0); pvPlay(recs[0], () => pvPlay(recs[recs.length - 1])); return; }
  if (e.target.closest('#pvPrint')) { printTakeHome(); return; }
  if (e.target.closest('#pvCards')) printWordCards();
});
$('#sumBody').addEventListener('change', e => { if (e.target.id === 'pvExp') { pvExp = e.target.checked; renderParent(); } });
addEventListener('resize', () => { if (parentView && $('#pChart')) drawParent(); });
