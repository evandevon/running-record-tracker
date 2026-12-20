/* Reading check · zip.js — a small .zip writer and reader for backups (21 Dec 2026). No library and no network.
   Files are stored, not compressed (MP3s don't shrink, and CSVs are small), so a backup is quick and needs little memory:
   the zip is a Blob made of headers and the original File objects. CRC-32 is worked out in 4 MB slices.
   Limits: plain zip (no Zip64), so under 4 GB and 65,535 files; the guide offers a backup without recordings when bigger.
   makeZip([{ path, file }], job) → Blob · readZip(blob) → [{ path, size, blob }] (stored entries only). */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
async function crc32Of(blob) {
  let c = 0xFFFFFFFF;
  for (let at = 0; at < blob.size; at += 4 << 20) {
    const b = new Uint8Array(await blob.slice(at, at + (4 << 20)).arrayBuffer());
    for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
  }
  return (c ^ 0xFFFFFFFF) >>> 0;
}
const ZIP_LIMIT = 4 * 1024 * 1024 * 1024 - 64 * 1024 * 1024;      // keep well under 4 GB
function dosTime(d) { return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() }; }
async function makeZip(entries, job) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  for (const e of entries) {
    if (job) job.step(e.path.split('/').pop(), 'Backing up');
    const name = enc.encode(e.path), crc = await crc32Of(e.file), size = e.file.size, t = dosTime(new Date(e.file.lastModified || Date.now()));
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, t.time, true); h.setUint16(12, t.date, true); h.setUint32(14, crc, true); h.setUint32(18, size, true); h.setUint32(22, size, true);
    h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(h.buffer, name, e.file);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, t.time, true); c.setUint16(14, t.date, true); c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true);
    c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(c.buffer, name);
    off += 30 + name.length + size;
    if (off > ZIP_LIMIT) throw Object.assign(new Error('too big'), { why: 'The backup would be over 4 GB. Choose the backup without recordings.' });
  }
  const cdSize = central.reduce((a, p) => a + p.byteLength, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}
async function readZip(blob) {
  const tailLen = Math.min(blob.size, 22 + 65535), tail = new DataView(await blob.slice(blob.size - tailLen).arrayBuffer());
  let e = -1; for (let i = tailLen - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Not a zip file');
  const n = tail.getUint16(e + 10, true), cdSize = tail.getUint32(e + 12, true), cdOff = tail.getUint32(e + 16, true);
  const cd = new DataView(await blob.slice(cdOff, cdOff + cdSize).arrayBuffer()), dec = new TextDecoder(), out = [];
  for (let i = 0, p = 0; i < n; i++) {
    if (cd.getUint32(p, true) !== 0x02014b50) throw new Error('Damaged zip file');
    const method = cd.getUint16(p + 10, true), size = cd.getUint32(p + 24, true), nl = cd.getUint16(p + 28, true), xl = cd.getUint16(p + 30, true), cl = cd.getUint16(p + 32, true), lo = cd.getUint32(p + 42, true);
    const path = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nl));
    const lh = new DataView(await blob.slice(lo, lo + 30).arrayBuffer()), start = lo + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
    if (method === 0 && !path.endsWith('/')) out.push({ path, size, blob: blob.slice(start, start + size) });
    p += 46 + nl + xl + cl;
  }
  return out;
}
