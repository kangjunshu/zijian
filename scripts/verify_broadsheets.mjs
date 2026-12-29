import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT_DIR = path.join(ROOT, 'docs', 'samples', 'broadsheet');
const CHROME = '/Applications/Google Chrome Dev.app/Contents/MacOS/Google Chrome Dev';
const PORT = 8789;
const DEBUG_PORT = 9341;

fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
};

function startServer() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (!urlPath.startsWith('/zijian')) {
        res.writeHead(302, { Location: '/zijian/' });
        res.end();
        return;
      }
      let rel = urlPath.replace(/^\/zijian\/?/, '');
      if (!rel || rel.endsWith('/')) rel += 'index.html';
      const fp = path.join(DIST, rel);
      const target = fs.existsSync(fp) && !fs.statSync(fp).isDirectory() ? fp : path.join(DIST, 'index.html');
      res.writeHead(200, { 'Content-Type': MIME[path.extname(target)] || 'application/octet-stream' });
      fs.createReadStream(target).pipe(res);
    });
    srv.listen(PORT, '127.0.0.1', () => resolve(srv));
  });
}

async function waitEndpoint(url) {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(url); if (r.ok) return r.json(); } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('CDP endpoint timeout');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.seq = 0;
    this.pend = new Map();
    this.events = new Map();
  }
  async open() {
    await new Promise((res, rej) => {
      this.ws.addEventListener('open', res, { once: true });
      this.ws.addEventListener('error', rej, { once: true });
    });
    this.ws.addEventListener('message', ev => {
      const m = JSON.parse(String(ev.data));
      if (m.id && this.pend.has(m.id)) {
        const p = this.pend.get(m.id);
        this.pend.delete(m.id);
        m.error ? p.rej(new Error(m.error.message)) : p.res(m.result);
      } else if (m.method && this.events.has(m.method)) {
        for (const fn of this.events.get(m.method)) fn(m.params);
      }
    });
  }
  on(m, fn) {
    if (!this.events.has(m)) this.events.set(m, []);
    this.events.get(m).push(fn);
  }
  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((res, rej) => {
      this.pend.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'Eval error');
    return r.result?.value;
  }
  close() { this.ws.close(); }
}

async function waitReady(cdp, templateId = null, docId = null) {
  for (let i = 0; i < 120; i++) {
    const st = await cdp.eval(`window.__ZIJIAN_DEBUG__?.ready ? window.__ZIJIAN_DEBUG__.getStatus() : null`);
    if (
      st &&
      !st.isPaginating &&
      st.pageCount > 0 &&
      (!templateId || (st.templateId === templateId && st.snapshotTemplateId === templateId)) &&
      (!docId || st.docId === docId)
    ) {
      await new Promise(r => setTimeout(r, 140));
      return st;
    }
    await new Promise(r => setTimeout(r, 140));
  }
  throw new Error(`Timeout waiting for ${templateId}/${docId}`);
}

function inspectPdf(buf) {
  const s = buf.toString('latin1');
  return {
    bytes: buf.length,
    pages: (s.match(/\/Type\s*\/Page\b(?!s)/g) || []).length,
    fontObjects: (s.match(/\/Type\s*\/Font\b/g) || []).length,
    imageObjects: (s.match(/\/Subtype\s*\/Image\b/g) || []).length,
  };
}

const SERIES_GROUPS = [
  { file: 'cs-classic.png', title: '经典大报系列（01–06）', ids: ['n01-classic-6col', 'n02-traditional-8col', 'n03-deep-feature', 'n04-front-news', 'n05-multi-module', 'n06-investigative'] },
  { file: 'cs-humanities.png', title: '当代人文系列（07–12）', ids: ['n07-humanities-observer', 'n08-literary-supplement', 'n09-youth-literary', 'n10-city-chronicle', 'n11-commentary', 'n12-independent-culture'] },
  { file: 'cs-swiss.png', title: '瑞士网格系列（13–18）', ids: ['n13-swiss-12col', 'n14-asymmetric-module', 'n15-giant-headline', 'n16-geometric-type', 'n17-rational-bw', 'n18-minimal-international'] },
  { file: 'cs-oriental.png', title: '东方报刊系列（19–24）', ids: ['n19-modern-chinese-serif', 'n20-eastern-supplement', 'n21-mixed-oriental', 'n22-vertical-culture', 'n23-contemporary-east', 'n24-experimental-chinese'] },
  { file: 'cs-visual.png', title: '影像报刊系列（25–30）', ids: ['n25-photo-broadsheet', 'n26-film-culture', 'n27-visual-narrative', 'n28-large-image-multicolumn', 'n29-documentary-photo', 'n30-art-exhibition'] },
  { file: 'cs-experimental.png', title: '实验性报刊系列（31–36）', ids: ['n31-indie-art-paper', 'n32-heavy-weight-type', 'n33-unequal-columns', 'n34-whitespace-lab', 'n35-spread-narrative', 'n36-modular-free'] },
];

const RANDOM_12_IDS = [
  'n01-classic-6col', 'n02-traditional-8col', 'n04-front-news', 'n05-multi-module',
  'n08-literary-supplement', 'n12-independent-culture', 'n13-swiss-12col', 'n15-giant-headline',
  'n21-mixed-oriental', 'n22-vertical-culture', 'n25-photo-broadsheet', 'n33-unequal-columns',
];

async function captureSpecimenPair(cdp, fullFile, zoomFile, sheetIndex = 0) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 1460, deviceScaleFactor: 1, mobile: false });
  await cdp.eval(`
    (() => {
      document.getElementById('zj-bs-stage')?.remove();
      const portal = document.querySelector('.zijian-print-portal');
      const sheets = Array.from(portal.querySelectorAll('.bs-sheet'));
      const src = sheets[${sheetIndex}] || sheets[0];
      const stage = document.createElement('div');
      stage.id = 'zj-bs-stage';
      stage.style.cssText = 'position:fixed;inset:0;background:#e4e0d8;display:flex;align-items:center;justify-content:center;z-index:99999;overflow:hidden;';
      const w = src.getBoundingClientRect().width || (parseFloat(src.style.width) * 3.7795);
      const h = src.getBoundingClientRect().height || (parseFloat(src.style.height) * 3.7795);
      // Force layout by temporarily unhiding
      const cl = src.cloneNode(true);
      const cw = parseFloat(src.style.width) * 3.7795;
      const ch = parseFloat(src.style.height) * 3.7795;
      const sc = Math.min(1120 / cw, 1380 / ch);
      const wrap = document.createElement('div');
      wrap.style.cssText = 'width:' + (cw * sc) + 'px;height:' + (ch * sc) + 'px;overflow:hidden;box-shadow:0 8px 36px rgba(0,0,0,0.18);background:#fff;';
      cl.style.transform = 'scale(' + sc + ')';
      cl.style.transformOrigin = 'top left';
      cl.style.margin = '0';
      wrap.appendChild(cl);
      stage.appendChild(wrap);
      document.body.appendChild(stage);
    })()
  `);
  await new Promise(r => setTimeout(r, 150));
  const fullShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT_DIR, fullFile), Buffer.from(fullShot.data, 'base64'));
  await cdp.eval(`document.getElementById('zj-bs-stage')?.remove();`);

  // 1:1 zoomed inspection crop (top-left masthead + headline + lead body columns + punctuation)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp.eval(`
    (() => {
      document.getElementById('zj-bs-zoom')?.remove();
      const portal = document.querySelector('.zijian-print-portal');
      const sheets = Array.from(portal.querySelectorAll('.bs-sheet'));
      const src = sheets[${sheetIndex}] || sheets[0];
      const stage = document.createElement('div');
      stage.id = 'zj-bs-zoom';
      stage.style.cssText = 'position:fixed;inset:0;background:#e4e0d8;z-index:99999;overflow:hidden;';
      const cl = src.cloneNode(true);
      cl.style.margin = '0';
      cl.style.position = 'absolute';
      cl.style.left = '0';
      cl.style.top = '-280px';
      stage.appendChild(cl);
      document.body.appendChild(stage);
    })()
  `);
  await new Promise(r => setTimeout(r, 150));
  const zoomShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT_DIR, zoomFile), Buffer.from(zoomShot.data, 'base64'));
  await cdp.eval(`document.getElementById('zj-bs-zoom')?.remove();`);
}

async function main() {
  const srv = await startServer();
  const userDataDir = `/tmp/zijian-bs-chrome-${Date.now()}`;
  const proc = spawn(
    CHROME,
    [
      '--headless=new', '--no-sandbox', '--no-proxy-server', '--disable-gpu',
      '--disable-dev-shm-usage', `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${userDataDir}`, '--window-size=1440,900', 'about:blank',
    ],
    { stdio: 'ignore' }
  );

  const consoleErrors = [];
  const pageErrors = [];
  const metrics = [];

  try {
    const targets = await waitEndpoint(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
    const cdp = new CDP((targets.find(t => t.type === 'page') || targets[0]).webSocketDebuggerUrl);
    await cdp.open();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    cdp.on('Runtime.consoleAPICalled', ev => {
      if (ev.type === 'error') {
        const txt = ev.args.map(a => a.value || a.description || '').join(' ');
        if (!/fonts\.googleapis|jsdelivr|ERR_CONNECTION|Failed to load resource/i.test(txt)) consoleErrors.push(txt);
      }
    });
    cdp.on('Runtime.exceptionThrown', ev => pageErrors.push(ev.exceptionDetails?.text || 'exception'));

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/zijian/` });
    await waitReady(cdp);

    // UI Desktop screenshot
    await new Promise(r => setTimeout(r, 260));
    fs.writeFileSync(path.join(OUT_DIR, 'ui-desktop.png'), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

    // UI Mobile screenshot & overflow check
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/zijian/` });
    await waitReady(cdp);
    const mobileOverflow = await cdp.eval(`document.documentElement.scrollWidth > window.innerWidth + 1`);
    fs.writeFileSync(path.join(OUT_DIR, 'ui-mobile.png'), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

    // Specimen 1: 5k pure-text literary broadsheet
    await cdp.eval(`window.__ZIJIAN_DEBUG__.loadSample('bs-5k-lit'); window.__ZIJIAN_DEBUG__.setTemplate('n08-literary-supplement');`);
    await waitReady(cdp, 'n08-literary-supplement', 'sample-5k-literary');
    await captureSpecimenPair(cdp, 'specimen-1-5k-full.png', 'specimen-1-5k-zoom.png', 0);

    // Specimen 2: 10k multi-chapter humanities broadsheet
    await cdp.eval(`window.__ZIJIAN_DEBUG__.loadSample('bs-10k-hum'); window.__ZIJIAN_DEBUG__.setTemplate('n01-classic-6col');`);
    await waitReady(cdp, 'n01-classic-6col', 'sample-10k-humanities');
    await captureSpecimenPair(cdp, 'specimen-2-10k-full.png', 'specimen-2-10k-zoom.png', 0);

    // Specimen 3: Photo culture broadsheet (6 images)
    await cdp.eval(`window.__ZIJIAN_DEBUG__.loadSample('bs-photo'); window.__ZIJIAN_DEBUG__.setTemplate('n25-photo-broadsheet');`);
    await waitReady(cdp, 'n25-photo-broadsheet', 'sample-photo-culture');
    await captureSpecimenPair(cdp, 'specimen-3-photo-full.png', 'specimen-3-photo-zoom.png', 0);

    // Specimen 4: Continuous 8-page long-form broadsheet (600x750mm) + real PDF!
    await cdp.eval(`window.__ZIJIAN_DEBUG__.loadSample('bs-8pages'); window.__ZIJIAN_DEBUG__.setTemplate('n01-classic-6col');`);
    const st8 = await waitReady(cdp, 'n01-classic-6col', 'sample-8pages-long');
    await captureSpecimenPair(cdp, 'specimen-4-page1-full.png', 'specimen-4-zoom.png', 0);

    // All-pages contact sheet for Specimen 4
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1520, height: 920, deviceScaleFactor: 1, mobile: false });
    await cdp.eval(`
      (() => {
        document.getElementById('zj-8p')?.remove();
        const portal = document.querySelector('.zijian-print-portal');
        const sheets = Array.from(portal.querySelectorAll('.bs-sheet'));
        const board = document.createElement('div');
        board.id = 'zj-8p';
        board.style.cssText = 'position:fixed;inset:0;background:#e4e0d8;padding:24px;z-index:99999;font-family:"PingFang SC",sans-serif;overflow:hidden;';
        const title = document.createElement('div');
        title.textContent = '样报四 · 连续多版大开本长文报纸（600×750mm · 实测共 ' + sheets.length + ' 版）';
        title.style.cssText = 'font-size:17px;font-weight:600;margin-bottom:14px;border-bottom:1px solid #bbb;padding-bottom:6px;';
        board.appendChild(title);
        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:16px;';
        for (const s of sheets.slice(0, 8)) {
          const cw = parseFloat(s.style.width) * 3.7795;
          const ch = parseFloat(s.style.height) * 3.7795;
          const sc = Math.min(340 / cw, 380 / ch);
          const cell = document.createElement('div');
          cell.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;';
          const f = document.createElement('div');
          f.style.cssText = 'width:' + (cw * sc) + 'px;height:' + (ch * sc) + 'px;overflow:hidden;box-shadow:0 3px 12px rgba(0,0,0,0.16);background:#fff;';
          const cl = s.cloneNode(true);
          cl.style.transform = 'scale(' + sc + ')';
          cl.style.transformOrigin = 'top left';
          cl.style.margin = '0';
          f.appendChild(cl);
          const lbl = document.createElement('div');
          lbl.textContent = '第 ' + s.dataset.bsPage + ' 版 · ' + s.dataset.bsRole;
          lbl.style.cssText = 'font-size:11.5px;color:#333;';
          cell.appendChild(f); cell.appendChild(lbl); grid.appendChild(cell);
        }
        board.appendChild(grid);
        document.body.appendChild(board);
      })()
    `);
    await new Promise(r => setTimeout(r, 150));
    fs.writeFileSync(path.join(OUT_DIR, 'specimen-4-8pages-sheet.png'), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    await cdp.eval(`document.getElementById('zj-8p')?.remove();`);

    // Export real 600x750mm searchable vector PDF of Specimen 4!
    await cdp.eval(`window.__ZIJIAN_DEBUG__.enterPrintMode();`);
    await new Promise(r => setTimeout(r, 220));
    const pdfRes = await cdp.send('Page.printToPDF', {
      printBackground: true,
      preferCSSPageSize: true,
      marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0,
    });
    const pdfBuf = Buffer.from(pdfRes.data, 'base64');
    fs.writeFileSync(path.join(OUT_DIR, 'specimen-8pages-600x750.pdf'), pdfBuf);
    const pdfInfo = inspectPdf(pdfBuf);
    await cdp.eval(`window.__ZIJIAN_DEBUG__.exitPrintMode();`);

    // Specimen 5: 12 diverse broadsheet designs for the SAME article
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1560, height: 1120, deviceScaleFactor: 1, mobile: false });
    await cdp.eval(`
      (() => {
        document.getElementById('zj-r12')?.remove();
        const b = document.createElement('div');
        b.id = 'zj-r12';
        b.style.cssText = 'position:fixed;inset:0;background:#e4e0d8;padding:24px;z-index:99999;font-family:"PingFang SC",sans-serif;';
        b.innerHTML = '<div style="font-size:17px;font-weight:600;margin-bottom:14px;border-bottom:1px solid #bbb;padding-bottom:6px;">样报五 · 同一篇文章（《光影、渡口与缓慢的城》）随机生成的 12 套不同报纸版式</div><div id="zj-r12-grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;"></div>';
        document.body.appendChild(b);
      })()
    `);
    for (const id of RANDOM_12_IDS) {
      await cdp.eval(`window.__ZIJIAN_DEBUG__.loadSample('bs-10k-hum'); window.__ZIJIAN_DEBUG__.setTemplate(${JSON.stringify(id)});`);
      await waitReady(cdp, id, 'sample-10k-humanities');
      await cdp.eval(`
        (() => {
          const g = document.getElementById('zj-r12-grid');
          const s = window.__ZIJIAN_DEBUG__.getSnapshot();
          const el = document.querySelector('.zijian-print-portal .bs-sheet');
          const cw = parseFloat(el.style.width) * 3.7795;
          const ch = parseFloat(el.style.height) * 3.7795;
          const sc = Math.min(260 / cw, 285 / ch);
          const card = document.createElement('div');
          card.style.cssText = 'background:#faf8f4;border:1px solid #cfc8bc;padding:8px;display:flex;flex-direction:column;align-items:center;gap:5px;height:320px;box-sizing:border-box;';
          const f = document.createElement('div');
          f.style.cssText = 'width:' + (cw * sc) + 'px;height:' + (ch * sc) + 'px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.14);background:#fff;';
          const cl = el.cloneNode(true);
          cl.style.transform = 'scale(' + sc + ')'; cl.style.transformOrigin = 'top left'; cl.style.margin = '0';
          f.appendChild(cl);
          const m = document.createElement('div');
          m.style.cssText = 'font-size:11.5px;color:#1d1b18;white-space:nowrap;';
          m.textContent = s.template.number + ' ' + s.template.name + ' · ' + s.template.grid.columns + '栏 · ' + s.pages.length + '版';
          card.appendChild(f); card.appendChild(m); g.appendChild(card);
        })()
      `);
    }
    await new Promise(r => setTimeout(r, 150));
    fs.writeFileSync(path.join(OUT_DIR, 'specimen-5-random12-sheet.png'), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    await cdp.eval(`document.getElementById('zj-r12')?.remove();`);

    // ALL 36 Newspaper Templates across 6 series contact sheets (front + body)
    for (const grp of SERIES_GROUPS) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1520, height: 820, deviceScaleFactor: 1, mobile: false });
      await cdp.eval(`
        (() => {
          document.getElementById('zj-cs')?.remove();
          const b = document.createElement('div');
          b.id = 'zj-cs';
          b.style.cssText = 'position:fixed;inset:0;background:#e8e4dc;padding:24px;z-index:99999;font-family:"PingFang SC",sans-serif;';
          b.innerHTML = '<div style="font-size:17px;font-weight:600;margin-bottom:14px;border-bottom:1px solid #bbb;padding-bottom:6px;">字间大开本报纸版式库 — ' + ${JSON.stringify(grp.title)} + '</div><div id="zj-cs-g" style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;"></div>';
          document.body.appendChild(b);
        })()
      `);
      for (const id of grp.ids) {
        await cdp.eval(`window.__ZIJIAN_DEBUG__.loadSample('bs-10k-hum'); window.__ZIJIAN_DEBUG__.setTemplate(${JSON.stringify(id)});`);
        await waitReady(cdp, id, 'sample-10k-humanities');
        const info = await cdp.eval(`
          (() => {
            const g = document.getElementById('zj-cs-g');
            const s = window.__ZIJIAN_DEBUG__.getSnapshot();
            const sheets = Array.from(document.querySelectorAll('.zijian-print-portal .bs-sheet'));
            const picks = sheets.length > 1 ? [sheets[0], sheets[1]] : [sheets[0]];
            const card = document.createElement('div');
            card.style.cssText = 'background:#faf8f4;border:1px solid #cfc8bc;padding:10px;display:flex;flex-direction:column;gap:8px;height:345px;box-sizing:border-box;overflow:hidden;';
            const row = document.createElement('div');
            row.style.cssText = 'flex:1;display:flex;align-items:center;justify-content:center;gap:10px;background:#e2ded6;padding:8px;overflow:hidden;';
            for (const el of picks) {
              const cw = parseFloat(el.style.width) * 3.7795;
              const ch = parseFloat(el.style.height) * 3.7795;
              const sc = Math.min(205 / cw, 260 / ch);
              const f = document.createElement('div');
              f.style.cssText = 'width:' + (cw * sc) + 'px;height:' + (ch * sc) + 'px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.14);background:#fff;flex-shrink:0;';
              const cl = el.cloneNode(true);
              cl.style.transform = 'scale(' + sc + ')'; cl.style.transformOrigin = 'top left'; cl.style.margin = '0';
              f.appendChild(cl); row.appendChild(f);
            }
            const m = document.createElement('div');
            m.style.cssText = 'display:flex;justify-content:space-between;font-size:12px;color:#1d1b18;';
            m.innerHTML = '<strong>' + s.template.number + ' ' + s.template.name + '</strong><span style="color:#666;">' + s.template.grid.columns + '栏 · ' + s.size.widthMm + '×' + s.size.heightMm + ' · ' + s.pages.length + '版</span>';
            card.appendChild(row); card.appendChild(m); g.appendChild(card);
            return {
              id: s.templateId,
              name: s.template.name,
              columns: s.template.grid.columns,
              pages: s.pages.length,
              durationMs: s.durationMs,
              missing: s.integrity.missingChars,
              dups: s.integrity.duplicateChars,
              collisions: s.integrity.moduleCollisions,
              ok: s.integrity.ok,
            };
          })()
        `);
        if (info.id !== id) throw new Error(`Template mismatch: wanted ${id}, got ${info.id}`);
        metrics.push(info);
      }
      await new Promise(r => setTimeout(r, 140));
      fs.writeFileSync(path.join(OUT_DIR, grp.file), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
      await cdp.eval(`document.getElementById('zj-cs')?.remove();`);
    }

    const summary = {
      timestamp: new Date().toISOString(),
      consoleErrors,
      pageErrors,
      mobileOverflow,
      specimen4Pages: st8.pageCount,
      specimen4Pdf: pdfInfo,
      templatesVerified: metrics.length,
      allTemplatesOk: metrics.every(m => m.ok),
      metrics,
    };
    fs.writeFileSync(path.join(OUT_DIR, 'broadsheet-metrics.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify({
      consoleErrors: consoleErrors.length,
      pageErrors: pageErrors.length,
      mobileOverflow,
      specimen4Pages: st8.pageCount,
      specimen4Pdf: pdfInfo,
      templatesVerified: metrics.length,
      allTemplatesOk: summary.allTemplatesOk,
    }, null, 2));
    if (consoleErrors.length || pageErrors.length || mobileOverflow || !summary.allTemplatesOk) process.exitCode = 1;
    cdp.close();
  } finally {
    proc.kill('SIGKILL');
    srv.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

main().catch(err => { console.error(err); process.exit(1); });
