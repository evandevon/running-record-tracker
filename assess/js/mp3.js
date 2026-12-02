/* Reading check · mp3.js — MP3 encoding (LAME) and ID3 tags.
   Loaded in order by assess/index.html; all files share one global scope. */
/* ---------- MP3 (LAME encoder from ../vendor/lame.min.js) ---------- */
async function decodeToMono(blob) {
  const ctx = new OfflineAudioContext(1, 1, 44100);
  const ab = await ctx.decodeAudioData(await blob.arrayBuffer());
  const n = ab.length, ch = ab.numberOfChannels, mono = new Float32Array(n);
  for (let c = 0; c < ch; c++) { const d = ab.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / ch; }
  return { samples: mono, rate: ab.sampleRate };
}
async function encodeMp3(samples, rate) {
  const enc = new lamejs.Mp3Encoder(1, rate, 64), block = 1152, parts = [];
  for (let i = 0, k = 0; i < samples.length; i += block, k++) {
    const len = Math.min(block, samples.length - i), chunk = new Int16Array(len);
    for (let j = 0; j < len; j++) { let v = samples[i + j]; v = v < -1 ? -1 : v > 1 ? 1 : v; chunk[j] = v < 0 ? v * 0x8000 : v * 0x7fff; }
    const out = enc.encodeBuffer(chunk); if (out.length) parts.push(new Uint8Array(out.buffer, out.byteOffset, out.length));
    if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
  }
  const end = enc.flush(); if (end.length) parts.push(new Uint8Array(end.buffer, end.byteOffset, end.length));
  return parts;
}
function id3Tag(t) {
  const u16 = s => { s = String(s); const b = new Uint8Array(2 + s.length * 2); b[0] = 0xFF; b[1] = 0xFE; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); b[2 + i * 2] = c & 255; b[3 + i * 2] = c >> 8; } return b; };
  const cat = a => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
  const frame = (id, data) => { const h = new Uint8Array(10); for (let i = 0; i < 4; i++) h[i] = id.charCodeAt(i); const n = data.length; h[4] = n >>> 24 & 255; h[5] = n >>> 16 & 255; h[6] = n >>> 8 & 255; h[7] = n & 255; return cat([h, data]); };
  const Z = Uint8Array.of(0, 0), ENC = Uint8Array.of(1), ENG = Uint8Array.of(0x65, 0x6e, 0x67), frames = [];
  for (const id of ['TIT2', 'TPE1', 'TALB', 'TYER']) if (t[id]) frames.push(frame(id, cat([ENC, u16(t[id])])));
  if (t.COMM) frames.push(frame('COMM', cat([ENC, ENG, u16(''), Z, u16(t.COMM)])));
  if (t.USLT) frames.push(frame('USLT', cat([ENC, ENG, u16('Passage'), Z, u16(t.USLT)])));
  const body = cat(frames), n = body.length;
  return cat([Uint8Array.of(0x49, 0x44, 0x33, 3, 0, 0, n >>> 21 & 127, n >>> 14 & 127, n >>> 7 & 127, n & 127), body]);
}
function tick() { const s = elapsed() || 0; oneMinute(s); $('#clock').textContent = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; }
async function copy(text, label, where = '#copyMsg') {
  try { await navigator.clipboard.writeText(text); $(where).textContent = '✓ ' + label + ' copied.'; }
  catch { $(where).textContent = 'Copying is blocked here. Use the Data (CSV) download instead.'; }
}
$('#btnCopyRow').onclick = () => copy(sheetColumns().map(c => String(c[1]).replace(/[\t\n]/g, ' ')).join('\t'), 'Spreadsheet row (' + sheetColumns().length + ' columns)');
$('#btnCopyHead').onclick = () => copy(sheetColumns().map(c => c[0]).join('\t'), 'Column headers');
