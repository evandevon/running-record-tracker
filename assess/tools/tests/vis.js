const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const out = {};
  for (const scheme of ['light', 'dark']) {
  const p = await b.newPage({ viewport: { width: 1366, height: 900 }, colorScheme: scheme });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8800/assess/'); await p.evaluate(() => localStorage.setItem('rrt-fr-skip', '1'));
  await p.evaluate(() => startDemo()); await p.waitForTimeout(6000);
  const audit = () => p.evaluate(() => {
    const parse = c => { const k = c.match(/color\(srgb ([^)]+)\)/); if (k) { const v = k[1].split(/[ \/]+/).filter(Boolean).map(Number); return { r: v[0] * 255, g: v[1] * 255, b: v[2] * 255, a: v[3] ?? 1 }; } const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v[3] ?? 1 }; };
    const lum = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const blend = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
    const bgOf = el => { const stack = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; } }
      let bg = { r: 255, g: 255, b: 255, a: 1 }; if (stack.length && stack[stack.length - 1].a < 1) bg = parse(getComputedStyle(document.body).backgroundColor) || bg;
      for (const c of stack.reverse()) bg = blend(c, bg); return bg; };
    const res = { fails: [], sizes: {}, fams: {}, weights: {}, lh: {}, n: 0 };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) { const t = walker.currentNode; if (!t.textContent.trim()) continue; const el = t.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
      const r = el.getBoundingClientRect(); if (!r.width || !r.height || el.closest('[hidden],dialog:not([open]),svg')) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
      const fg0 = parse(cs.color); if (!fg0) continue; const bg = bgOf(el), fg = blend({ ...fg0, a: fg0.a * op }, bg);
      const L1 = lum(fg), L2 = lum(bg), cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const fs = parseFloat(cs.fontSize), fw = +cs.fontWeight, large = fs >= 24 || (fs >= 18.66 && fw >= 700), need = large ? 3 : 4.5;
      res.n++; const key = Math.round(fs * 2) / 2; res.sizes[key] = (res.sizes[key] || 0) + 1; res.fams[cs.fontFamily.split(',')[0]] = (res.fams[cs.fontFamily.split(',')[0]] || 0) + 1; res.weights[fw] = (res.weights[fw] || 0) + 1;
      const lhr = cs.lineHeight === 'normal' ? 'normal' : (parseFloat(cs.lineHeight) / fs).toFixed(2); res.lh[lhr] = (res.lh[lhr] || 0) + 1;
      if (cr < need) { const sel = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '');
        res.fails.push({ sel, txt: t.textContent.trim().slice(0, 30), cr: +cr.toFixed(2), need, fs, fg: cs.color, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})` }); }
    }
    return res; });
  const views = {}; const blank = async () => p.evaluate(() => [...document.querySelectorAll('main > section, .view')].filter(e => e.offsetParent).length);
  const go = async (name, fn, wait = 2500) => { await p.evaluate(fn); await p.waitForTimeout(wait); views[name] = await audit(); await p.screenshot({ path: `vis-${scheme}-${name}.png`, fullPage: false }); };
  await go('home', () => showView('home'));
  await go('termcheck', () => showView('record'));
  await go('record', () => { const d = [...document.querySelectorAll('dialog[open]')].find(x => x.querySelector('#dtT')); d && d.querySelector('.btn.pri, button.pri')?.click();
    const s = $('#student'); s.value = [...s.options].find(o => o.value)?.value; s.dispatchEvent(new Event('change'));
    const q = $('#passageSel'); q.value = [...q.options].find(o => o.value)?.value; q.dispatchEvent(new Event('change')); }, 2500);
  await go('students', () => showView('students'));
  await go('passages', () => $('#navPassages').click());
  await go('ladder', () => $('#dlgLibrary [data-tab="d"]').click(), 1200);
  await go('wordlists', () => $('#dlgLibrary [data-tab="l"]').click(), 1200);
  await p.evaluate(() => $('#dlgLibrary').close()); await p.waitForTimeout(300);
  await go('myclass', () => showView('sum'), 4000);
  await p.click('[data-smode="one"]').catch(() => {}); await p.waitForTimeout(500);
  await p.evaluate(() => { const s = $('#sumStudent'); s.value = [...s.options].find(o => o.value)?.value; s.dispatchEvent(new Event('change')); }); await p.waitForTimeout(3000);
  views.student = await audit(); await p.screenshot({ path: `vis-${scheme}-student.png` });
  out[scheme] = { views, errs }; await p.close();
  }
  fs.writeFileSync('vis.json', JSON.stringify(out, null, 1)); await b.close();
})();
