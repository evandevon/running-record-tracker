/* Reading check · pdf.js — the marked sheet as a PDF (A4), saved with each reading.
   Loaded in order by assess/index.html (after folder.js); all files share one global scope.
   The two libraries (jsPDF, html2canvas; MIT, in ../vendor) load only the first time a sheet is made.
   The sheet is drawn at twice screen resolution and placed on A4 pages, breaking pages on a blank row. */
let pdfLibs = null;
function loadScript(src) {
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('couldn’t load ' + src)); document.head.append(s); });
}
const pdfReady = () => pdfLibs || (pdfLibs = Promise.all([loadScript('../vendor/jspdf.umd.min.js'), loadScript('../vendor/html2canvas.min.js')]).catch(e => { pdfLibs = null; throw e; }));
async function sheetPdf(r) {
  const w = Math.round(r.sheetW || 800), box = document.createElement('div');
  box.className = 'sheet-render'; box.style.width = (w + 34) + 'px';   // the passage box plus the padding
  box.innerHTML = r.sheet;
  return boxToPdf(box, w + 80, baseName(r), 'Reading record');
}
// any block of the page as an A4 PDF: drawn off screen at twice screen resolution, pages break on blank rows
async function boxToPdf(box, winW, title, subject) {
  await pdfReady();
  document.body.append(box);
  const w = winW - 80;
  try {
    flattenColours(box);
    const cv = await html2canvas(box, { scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: false, windowWidth: Math.max(w + 80, innerWidth) });
    const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    const M = 10, PW = 210 - 2 * M, PH = 297 - 2 * M, perMm = cv.width / PW, pagePx = Math.floor(PH * perMm);
    let y = 0;
    while (y < cv.height) {
      let h = Math.min(pagePx, cv.height - y);
      if (y + h < cv.height) h = blankRowAbove(cv, y, h);
      const part = document.createElement('canvas'); part.width = cv.width; part.height = h;
      part.getContext('2d').drawImage(cv, 0, y, cv.width, h, 0, 0, cv.width, h);
      doc.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', M, M, PW, h / perMm, undefined, 'FAST');
      y += h; if (y < cv.height) doc.addPage();
    }
    doc.setProperties({ title, subject, creator: 'Reading check' });
    return doc.output('blob');
  } finally { box.remove(); }
}
// html2canvas can't read newer CSS colours (color-mix, color(), oklch…), so give the copy plain rgb() ones
const COLOUR_PROPS = ['color', 'background-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'outline-color', 'text-decoration-color', 'fill', 'stroke', 'caret-color', 'column-rule-color'];
let pxCtx = null;
function toRgb(c) {
  if (!pxCtx) { const k = document.createElement('canvas'); k.width = k.height = 1; pxCtx = k.getContext('2d', { willReadFrequently: true }); }
  pxCtx.clearRect(0, 0, 1, 1); pxCtx.fillStyle = '#000'; pxCtx.fillStyle = c; pxCtx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pxCtx.getImageData(0, 0, 1, 1).data;
  return `rgba(${r},${g},${b},${+(a / 255).toFixed(3)})`;
}
function flattenColours(box) {
  const odd = v => /color\(|color-mix|oklch|oklab|lab\(|lch\(|light-dark/.test(v);
  for (const el of [box, ...box.querySelectorAll('*')]) {
    const cs = getComputedStyle(el);
    for (const p of COLOUR_PROPS) { const v = cs.getPropertyValue(p); if (v && odd(v)) el.style.setProperty(p, toRgb(v), 'important'); }
    for (const p of ['background-image', 'box-shadow', 'text-shadow']) { const v = cs.getPropertyValue(p); if (v && odd(v)) el.style.setProperty(p, 'none', 'important'); }
  }
}
// the lowest fully white row in the bottom 40% of this page, so a page never cuts through a line of text
function blankRowAbove(cv, y, h) {
  const from = Math.floor(h * 0.6), strip = cv.getContext('2d').getImageData(0, y + from, cv.width, h - from).data, W = cv.width;
  for (let row = h - from - 1; row >= 0; row--) {
    let blank = true;
    for (let x = 0; x < W; x += 3) { const k = (row * W + x) * 4; if (strip[k] < 245 || strip[k + 1] < 245 || strip[k + 2] < 245) { blank = false; break; } }
    if (blank) return from + row + 1;
  }
  return h;
}
async function downloadSheet(r, btn) {
  const was = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = 'Making the PDF…'; }
  try { download(await sheetPdf(r), baseName(r) + ' - sheet.pdf'); }
  catch (e) { console.warn(e); $('#resMsg').textContent = 'Couldn’t make the PDF, so the print window will open instead. Choose Save as PDF there.'; printSheet(r); }
  finally { if (btn) { btn.disabled = false; btn.textContent = was; } }
}
$('#dsvClose').onclick = () => $('#dlgSaving').close();
