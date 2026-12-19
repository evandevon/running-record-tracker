/* Reading check · export.js — one student's summary as a single HTML file, recordings inside it (20 Dec 2026, Ev).
   The file opens in any browser, offline, with nothing next to it: the difficulty chart (year levels, groups), every
   reading with its results, and a player for each recording (the audio is written into the file as data: URIs, so
   it grows by about 0.5 MB a recording). Saved to Downloads and a copy in the student's folder.
   Loaded after views.js; uses sumData, fileIn, levelShown, stuStatus, ST, fitOf, fmtDate, safeName, writeFile, download. */

// a copy of a chart or legend with its computed look written onto each element, so it looks the same with no app CSS
const EXP_PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight',
  'color', 'background-color', 'border', 'border-radius', 'display', 'align-items', 'gap', 'margin', 'padding', 'white-space', 'width', 'height', 'text-anchor'];
function styledCopy(el) {
  const c = el.cloneNode(true), a = [el, ...el.querySelectorAll('*')], b = [c, ...c.querySelectorAll('*')];
  a.forEach((x, i) => { const cs = getComputedStyle(x), y = b[i];
    // width and height only for small HTML parts (swatches); SVG shapes keep their own geometry
    const sizeOk = i > 0 && !(x instanceof SVGElement);
    y.setAttribute('style', EXP_PROPS.filter(p => sizeOk || (p !== 'width' && p !== 'height')).map(p => { const v = cs.getPropertyValue(p); return v && v !== 'auto' && v !== 'normal' ? `${p}:${v}` : ''; }).filter(Boolean).join(';'));
    y.removeAttribute('tabindex'); y.removeAttribute('class'); });
  if (c.tagName === 'svg') { c.setAttribute('width', '100%'); c.removeAttribute('height'); }
  return c.outerHTML;
}
const blobToDataUrl = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
const audioType = n => /\.wav$/i.test(n) ? 'audio/wav' : /\.webm$/i.test(n) ? 'audio/webm' : /\.m4a$/i.test(n) ? 'audio/mp4' : 'audio/mpeg';

async function exportSummaryHtml() {
  const D = sumData; if (!D || !D.reads.length) { say('Choose a student with readings first.'); return; }
  const b = $('#btnSumHtml'); if (b) { b.disabled = true; b.textContent = 'Making the file…'; }
  const R = D.reads, job = busyStart('Making the summary file', R.length);
  try {
    // recordings, newest first in the table
    const rows = [];
    let bytes = 0;
    for (const x of [...R].reverse()) {
      job.step(x.rec || x.passage, 'Adding');
      let audio = '';
      if (x.rec && D.sDir) { const f = await fileIn(D.sDir, x.rec); if (f) { bytes += f.size; const url = await blobToDataUrl(new Blob([f], { type: audioType(x.rec) })); audio = `<audio controls preload="none" src="${url}"></audio>`; } }
      const fit = fitOf(x.acc), st = statusOf(x.diff, x.exp);
      rows.push(`<tr><td>${esc(x.when ? fmtDate(x.when) : x.date)}</td><td>${esc(x.passage)}${x.label ? `<br><small>${esc(x.label)}</small>` : ''}</td><td class="n">${x.diff ?? '–'}${x.exp != null ? `<br><small>expected ${x.exp}</small>` : ''}</td>
        <td class="n">${x.acc != null ? x.acc + '%' : '–'}${fit ? `<br><small>${fit.i} ${fit.t}</small>` : ''}</td><td class="n">${x.wcpm ?? '–'}</td><td>${st ? `${ST[st].i} ${ST[st].t}` : '–'}</td>
        <td>${esc((x.groups || []).join(', ')) || '<small>not recorded</small>'}</td><td>${esc(x.note || '')}</td><td>${audio || '<small>no recording</small>'}</td></tr>`);
    }
    const s = stuStatus(D.st, R), lv = levelShown(R), yr = D.st.year ? yrName(D.st.year) : '';
    const answer = s === 'f' ? `${ST.f.i} Beyond decodables: finished the decodable checks${D.st.finished ? ' on ' + esc(D.st.finished) : ''}.`
      : s === 'nm' ? `${ST.nm.i} Not measured: there are no expectations for ${esc(yr || 'their year')}.`
      : s && ST[s] ? `${ST[s].i} ${ST[s].t} for their age${lv ? `: reads well at difficulty ${lv.diff}${lv.exp != null ? ` (expected ${lv.exp})` : ''}` : ''}.` : '';
    const chart = $('#chDiff svg') ? styledCopy($('#chDiff svg')) : '', legend = $('#lgDiff') ? styledCopy($('#lgDiff')) : '', note = $('#chGrpNote') ? $('#chGrpNote').textContent : '';
    const today = new Date(), ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const title = `${D.name}: reading summary`;
    const html = `<!DOCTYPE html>
<html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>body{font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1b2130;background:#f6f7fb;margin:0}main{max-width:1100px;margin:0 auto;padding:24px}
h1{font-size:28px;margin:0}h2{font-size:20px;margin:28px 0 10px}.sub{color:#5d6577;margin:4px 0 16px}.answer{background:#eef0ff;border:1px solid #c7c9f5;border-radius:14px;padding:14px 18px;font-size:18px}
.card{background:#fff;border:1px solid #e3e6ee;border-radius:14px;padding:16px;margin:12px 0;overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;padding:8px;border-bottom:1px solid #e3e6ee;vertical-align:top}
th{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#5d6577}td.n{white-space:nowrap}small{color:#5d6577}audio{width:220px;max-width:100%}.foot{color:#5d6577;font-size:13px;margin-top:24px}
@media print{body{background:#fff}audio{display:none}.card{break-inside:avoid}}</style></head>
<body><main><h1>${esc(D.name)}</h1><p class="sub">${[esc(D.st.cls || ''), esc(yr)].filter(Boolean).join(' · ')} · ${R.length} reading${R.length === 1 ? '' : 's'}, ${fmtDate(R[0].when)} – ${fmtDate(R[R.length - 1].when)} · made ${fmtDate(today)}</p>
${answer ? `<p class="answer"><b>${answer}</b></p>` : ''}
<h2>Difficulty over time</h2><div class="card">${chart}${legend}${note ? `<p><small>${esc(note)}</small></p>` : ''}<p><small>Difficulty is the level of the passage read. The dotted line is what was expected for their year and term.</small></p></div>
<h2>Every reading, newest first</h2><div class="card"><table><thead><tr><th>Date</th><th>Passage</th><th>Difficulty</th><th>Accuracy</th><th>Words correct a minute</th><th>For their age</th><th>Groups</th><th>Note</th><th>Recording</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
<p class="foot">Made with Reading check. This file holds recordings of a child reading: share it only with their family and school staff. Everything is inside this one file, so it works offline.</p>
</main></body></html>`;
    const name = `${safeName(D.name)} - reading summary ${ymd}.html`, blob = new Blob([html], { type: 'text/html' });
    download(blob, name);
    let where = '';
    if (D.sDir) { try { await writeFile(D.sDir, name, blob); where = ` and saved in Students › ${safeName(D.name)}`; } catch (e) { console.warn(e); } }
    say(`✓ Summary file downloaded${where} (${Math.max(1, Math.round(blob.size / 1e5) / 10)} MB${bytes ? ', recordings included' : ''}).`);
  } catch (e) { console.warn(e); say('Couldn’t make the summary file. Try again.'); }
  finally { job.done(); if (b) { b.disabled = false; b.textContent = '⬇ Summary file'; } }
}
$('#sumBody').addEventListener('click', e => { if (e.target.closest('#btnSumHtml')) exportSummaryHtml(); });
