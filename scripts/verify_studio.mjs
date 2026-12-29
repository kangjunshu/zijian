import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const SAMPLES_DIR = path.join(ROOT, 'docs', 'samples');
const CHROME = '/Applications/Google Chrome Dev.app/Contents/MacOS/Google Chrome Dev';
const PORT = 8788;
const DEBUG_PORT = 9338;

fs.mkdirSync(SAMPLES_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};

function startStaticServer() {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (!urlPath.startsWith('/zijian')) {
        res.writeHead(302, { Location: '/zijian/' });
        res.end();
        return;
      }
      let rel = urlPath.replace(/^\/zijian\/?/, '');
      if (!rel || rel.endsWith('/')) rel += 'index.html';
      const filePath = path.join(DIST, rel);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        const fallback = path.join(DIST, 'index.html');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(fallback).pipe(res);
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

async function waitForEndpoint(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return r.json();
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('Timed out waiting for Chrome CDP endpoint');
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = new Map();
  }
  async open() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', ev => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method && this.events.has(msg.method)) {
        for (const fn of this.events.get(msg.method)) fn(msg.params);
      }
    });
  }
  on(method, fn) {
    if (!this.events.has(method)) this.events.set(method, []);
    this.events.get(method).push(fn);
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || 'Eval exception');
    }
    return res.result?.value;
  }
  close() {
    this.ws.close();
  }
}

async function waitForReady(cdp, targetTemplateId = null) {
  for (let i = 0; i < 60; i++) {
    const st = await cdp.eval(`
      (() => {
        const d = window.__ZIJIAN_DEBUG__;
        if (!d || !d.ready) return null;
        return d.getStatus();
      })()
    `);
    if (st && !st.isPaginating && st.pageCount > 0 && (!targetTemplateId || (st.templateId === targetTemplateId && st.snapshotTemplateId === targetTemplateId))) {
      await new Promise(r => setTimeout(r, 120));
      return st;
    }
    await new Promise(r => setTimeout(r, 120));
  }
  throw new Error(`Timed out waiting for pagination (target=${targetTemplateId})`);
}

function inspectPdfBuffer(buf) {
  const txt = buf.toString('latin1');
  const pageMatches = txt.match(/\/Type\s*\/Page\b(?!s)/g) || [];
  const fontMatches = txt.match(/\/Type\s*\/Font\b/g) || [];
  const imageMatches = txt.match(/\/Subtype\s*\/Image\b/g) || [];
  return {
    bytes: buf.length,
    pages: pageMatches.length,
    fontObjects: fontMatches.length,
    imageObjects: imageMatches.length,
  };
}

const TEMPLATES_BY_FAMILY = [
  {
    file: 'contact-sheet-literary.png',
    title: '文学与书籍（01–06）',
    ids: ['t01-prose', 't02-youth', 't03-novel', 't04-letters', 't05-essay', 't06-anthology'],
  },
  {
    file: 'contact-sheet-magazine.png',
    title: '杂志与期刊（07–12）',
    ids: ['t07-lifestyle', 't08-observation', 't09-art-journal', 't10-city', 't11-interview', 't12-reportage'],
  },
  {
    file: 'contact-sheet-oriental.png',
    title: '东方与竖排（13–18）',
    ids: ['t13-eastern-modern', 't14-vertical-classic', 't15-vertical-modern', 't16-classical-frame', 't17-ink-anthology', 't18-eastern-poetry'],
  },
  {
    file: 'contact-sheet-modern.png',
    title: '现代与极简（19–24）',
    ids: ['t19-swiss-grid', 't20-bauhaus', 't21-modernism', 't22-japanese-minimal', 't23-nordic', 't24-experimental'],
  },
  {
    file: 'contact-sheet-digital-visual.png',
    title: '数字与影像专题（25–36）',
    ids: [
      't25-wechat', 't26-indie-blog', 't27-column', 't28-reading-card', 't29-long-image', 't30-ebook',
      't31-cinema', 't32-photobook', 't33-exhibition', 't34-academic', 't35-monochrome-print', 't36-poem-sheet',
    ],
  },
];

const SPECIMENS = [
  { file: 'specimen-01-prose.png', id: 't01-prose', label: '01 当代散文' },
  { file: 'specimen-07-lifestyle.png', id: 't07-lifestyle', label: '07 生活杂志' },
  { file: 'specimen-14-vertical.png', id: 't14-vertical-classic', label: '14 传统竖排' },
  { file: 'specimen-19-swiss.png', id: 't19-swiss-grid', label: '19 瑞士网格' },
  { file: 'specimen-22-minimal.png', id: 't22-japanese-minimal', label: '22 日式极简' },
  { file: 'specimen-31-cinema.png', id: 't31-cinema', label: '31 电影手记' },
];

const PDF_SAMPLES = [
  { file: 'sample-01-prose-8p.pdf', id: 't01-prose' },
  { file: 'sample-14-vertical-8p.pdf', id: 't14-vertical-classic' },
  { file: 'sample-19-swiss-8p.pdf', id: 't19-swiss-grid' },
];

async function main() {
  const server = await startStaticServer();
  const userDataDir = `/tmp/zijian-chrome-${Date.now()}`;
  const chromeProc = spawn(
    CHROME,
    [
      '--headless=new',
      '--no-sandbox',
      '--no-proxy-server',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${userDataDir}`,
      '--window-size=1440,900',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  const consoleErrors = [];
  const pageErrors = [];
  const results = [];
  const pdfStats = [];

  try {
    const targets = await waitForEndpoint(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
    const pageTarget = targets.find(t => t.type === 'page') || targets[0];
    const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.open();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });

    cdp.on('Runtime.consoleAPICalled', ev => {
      if (ev.type === 'error') {
        const text = ev.args.map(a => a.value || a.description || '').join(' ');
        // Ignore external font CDN network blocks in offline sandbox
        if (/fonts\.googleapis|jsdelivr|ERR_CONNECTION|Failed to load resource/i.test(text)) return;
        consoleErrors.push(text);
      }
    });
    cdp.on('Runtime.exceptionThrown', ev => {
      pageErrors.push(ev.exceptionDetails?.text || 'exception');
    });

    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/zijian/` });
    await waitForReady(cdp);

    // 1. Desktop Studio UI screenshot
    await new Promise(r => setTimeout(r, 300));
    const deskShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SAMPLES_DIR, 'ui-desktop.png'), Buffer.from(deskShot.data, 'base64'));

    // 2. Mobile 390x844 UI screenshot & horizontal overflow check (fresh mobile reload)
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/zijian/` });
    await waitForReady(cdp);
    await new Promise(r => setTimeout(r, 250));
    const mobileOverflow = await cdp.eval(
      `document.documentElement.scrollWidth > window.innerWidth + 1`
    );
    const mobShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SAMPLES_DIR, 'ui-mobile.png'), Buffer.from(mobShot.data, 'base64'));

    // Restore desktop viewport for verification & contact sheets
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // 3. Test ALL 36 templates & collect stats
    const allIds = TEMPLATES_BY_FAMILY.flatMap(g => g.ids);
    for (const id of allIds) {
      const sampleId = id === 't36-poem-sheet' || id === 't18-eastern-poetry' ? 'poem' : 'essay-8p';
      await cdp.eval(`window.__ZIJIAN_DEBUG__.loadSample(${JSON.stringify(sampleId)}); window.__ZIJIAN_DEBUG__.setTemplate(${JSON.stringify(id)});`);
      await waitForReady(cdp, id);
      const snapMeta = await cdp.eval(`
        (() => {
          const s = window.__ZIJIAN_DEBUG__.getSnapshot();
          if (!s) return null;
          return {
            resolvedId: s.template.id,
            name: s.template.name,
            number: s.template.number,
            paper: s.paper.widthMm + 'x' + s.paper.heightMm,
            pages: s.pages.length,
            durationMs: s.durationMs,
            usedDom: s.usedDomMeasurement,
            missingChars: s.integrity.missingChars,
            duplicateChars: s.integrity.duplicateChars,
            outOfOrder: s.integrity.outOfOrderCount,
            droppedImages: s.integrity.droppedImages,
            droppedFootnotes: s.integrity.droppedFootnotes,
            overflowPages: s.integrity.overflowPages,
            ok: s.integrity.ok,
          };
        })()
      `);
      if (!snapMeta || snapMeta.resolvedId !== id) {
        throw new Error(`Template ID mismatch! Requested ${id}, got ${snapMeta?.resolvedId}`);
      }
      results.push({ id, sampleId, ...snapMeta });
    }

    // 4. Generate 6 representative specimen screenshots (cover + body pages)
    await cdp.eval(`window.__ZIJIAN_DEBUG__.loadSample('essay-8p');`);
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 820,
      deviceScaleFactor: 1,
      mobile: false,
    });

    for (const spec of SPECIMENS) {
      await cdp.eval(`window.__ZIJIAN_DEBUG__.setTemplate(${JSON.stringify(spec.id)});`);
      await waitForReady(cdp, spec.id);
      await cdp.eval(`
        (() => {
          window.__ZIJIAN_DEBUG__.enterPrintMode();
          const portal = document.querySelector('.zijian-print-portal');
          if (!portal) return;
          document.getElementById('zj-spec-stage')?.remove();
          const stage = document.createElement('div');
          stage.id = 'zj-spec-stage';
          stage.style.cssText = 'position:fixed;inset:0;background:#e8e4dc;display:flex;align-items:center;justify-content:center;gap:28px;padding:24px;z-index:99999;overflow:hidden;';
          const pages = Array.from(portal.querySelectorAll('.page-sheet'));
          const picks = [pages[0], pages.find(p => p.dataset.pageKind === 'body') || pages[1]].filter(Boolean);
          for (const src of picks) {
            const clone = src.cloneNode(true);
            const h = parseFloat(src.style.height) || 794;
            const scale = Math.min(0.86, 720 / h);
            const wrap = document.createElement('div');
            wrap.style.cssText = 'width:' + (parseFloat(src.style.width) * scale) + 'px;height:' + (Math.min(720, h * scale)) + 'px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,0.14);background:#fff;';
            clone.style.transform = 'scale(' + scale + ')';
            clone.style.transformOrigin = 'top left';
            clone.style.margin = '0';
            clone.style.boxShadow = 'none';
            wrap.appendChild(clone);
            stage.appendChild(wrap);
          }
          document.body.appendChild(stage);
        })()
      `);
      await new Promise(r => setTimeout(r, 140));
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(SAMPLES_DIR, spec.file), Buffer.from(shot.data, 'base64'));
      await cdp.eval(`document.getElementById('zj-spec-stage')?.remove(); window.__ZIJIAN_DEBUG__.exitPrintMode();`);
    }

    // 5. Generate 5 contact sheets covering ALL 36 templates (real cover/body miniature renders)
    for (const group of TEMPLATES_BY_FAMILY) {
      const cols = group.ids.length > 6 ? 4 : 3;
      const rows = Math.ceil(group.ids.length / cols);
      const sheetW = 1440;
      const sheetH = rows * 340 + 70;
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: sheetW,
        height: sheetH,
        deviceScaleFactor: 1,
        mobile: false,
      });

      await cdp.eval(`
        (() => {
          document.getElementById('zj-cs-board')?.remove();
          const board = document.createElement('div');
          board.id = 'zj-cs-board';
          board.style.cssText = 'position:fixed;inset:0;background:#edeae3;padding:24px 28px;z-index:99999;font-family:"PingFang SC","Noto Sans SC",sans-serif;overflow:hidden;';
          const h = document.createElement('div');
          h.textContent = ${JSON.stringify('字间 · 模板联系表 — ' + group.title)};
          h.style.cssText = 'font-size:18px;font-weight:600;color:#1d1b18;margin-bottom:16px;padding-bottom:8px;border-bottom:1px solid #c8c0b4;';
          board.appendChild(h);
          const grid = document.createElement('div');
          grid.id = 'zj-cs-grid';
          grid.style.cssText = 'display:grid;grid-template-columns:repeat(${cols},1fr);gap:18px;';
          board.appendChild(grid);
          document.body.appendChild(board);
        })()
      `);

      for (const id of group.ids) {
        const sampleId = id === 't36-poem-sheet' || id === 't18-eastern-poetry' ? 'poem' : 'essay-8p';
        await cdp.eval(`window.__ZIJIAN_DEBUG__.loadSample(${JSON.stringify(sampleId)}); window.__ZIJIAN_DEBUG__.setTemplate(${JSON.stringify(id)});`);
        await waitForReady(cdp, id);
        await cdp.eval(`
          (() => {
            const grid = document.getElementById('zj-cs-grid');
            const s = window.__ZIJIAN_DEBUG__.getSnapshot();
            const portal = document.querySelector('.zijian-print-portal');
            if (!grid || !s || !portal) return;
            const sheets = Array.from(portal.querySelectorAll('.page-sheet'));
            const cover = sheets[0];
            const body = sheets.find(p => p.dataset.pageKind === 'body') || sheets[1] || sheets[0];

            const card = document.createElement('div');
            card.style.cssText = 'box-sizing:border-box;min-width:0;background:#faf8f4;border:1px solid #d5cec2;padding:10px;display:flex;flex-direction:column;gap:8px;height:300px;overflow:hidden;';
            const row = document.createElement('div');
            row.style.cssText = 'flex:1;min-width:0;display:flex;justify-content:center;align-items:center;gap:8px;background:#e4e0d8;padding:8px;overflow:hidden;';
            for (const src of (cover && body && cover !== body ? [cover, body] : [cover]).filter(Boolean)) {
              const w = parseFloat(src.style.width) || 559;
              const h = Math.min(1200, parseFloat(src.style.height) || 794);
              const sc = ${cols === 4 ? 'Math.min(0.22, 196 / h, 118 / w)' : 'Math.min(0.26, 208 / h, 145 / w)'};
              const frame = document.createElement('div');
              frame.style.cssText = 'width:' + (w * sc) + 'px;height:' + (Math.min(208, h * sc)) + 'px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.12);background:#fff;flex-shrink:0;';
              const cl = src.cloneNode(true);
              cl.style.transform = 'scale(' + sc + ')';
              cl.style.transformOrigin = 'top left';
              cl.style.margin = '0';
              cl.style.boxShadow = 'none';
              frame.appendChild(cl);
              row.appendChild(frame);
            }
            const meta = document.createElement('div');
            meta.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;font-size:12px;color:#1d1b18;gap:6px;white-space:nowrap;overflow:hidden;';
            meta.innerHTML = '<strong style="overflow:hidden;text-overflow:ellipsis;">' + s.template.number + ' ' + s.template.name + '</strong><span style="font-size:10.5px;color:#666;flex-shrink:0;">' + s.paper.widthMm + '×' + s.paper.heightMm + ' · ' + s.pages.length + '页</span>';
            card.appendChild(row);
            card.appendChild(meta);
            grid.appendChild(card);
          })()
        `);
      }

      await new Promise(r => setTimeout(r, 150));
      const csShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(SAMPLES_DIR, group.file), Buffer.from(csShot.data, 'base64'));
      await cdp.eval(`document.getElementById('zj-cs-board')?.remove();`);
    }

    // 6. Generate 3 real searchable vector 8-page sample PDFs via CDP Page.printToPDF
    await cdp.eval(`window.__ZIJIAN_DEBUG__.loadSample('essay-8p');`);
    for (const pSpec of PDF_SAMPLES) {
      await cdp.eval(`window.__ZIJIAN_DEBUG__.setTemplate(${JSON.stringify(pSpec.id)});`);
      await waitForReady(cdp, pSpec.id);
      await cdp.eval(`window.__ZIJIAN_DEBUG__.enterPrintMode();`);
      await new Promise(r => setTimeout(r, 200));
      const pdfRes = await cdp.send('Page.printToPDF', {
        printBackground: true,
        preferCSSPageSize: true,
        marginTop: 0,
        marginBottom: 0,
        marginLeft: 0,
        marginRight: 0,
      });
      const buf = Buffer.from(pdfRes.data, 'base64');
      fs.writeFileSync(path.join(SAMPLES_DIR, pSpec.file), buf);
      const info = inspectPdfBuffer(buf);
      pdfStats.push({ file: pSpec.file, id: pSpec.id, ...info });
      await cdp.eval(`window.__ZIJIAN_DEBUG__.exitPrintMode();`);
    }

    const report = {
      timestamp: new Date().toISOString(),
      consoleErrors,
      pageErrors,
      mobileOverflow,
      templatesVerified: results.length,
      allTemplatesOk: results.every(r => r.ok),
      pdfStats,
      results,
    };
    fs.writeFileSync(path.join(SAMPLES_DIR, 'verification-metrics.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({
      consoleErrors: consoleErrors.length,
      pageErrors: pageErrors.length,
      mobileOverflow,
      templatesVerified: results.length,
      allTemplatesOk: report.allTemplatesOk,
      pdfStats,
    }, null, 2));

    if (consoleErrors.length || pageErrors.length || mobileOverflow || !report.allTemplatesOk) {
      console.error('ISSUES DETECTED:', { consoleErrors, pageErrors, mobileOverflow, failing: results.filter(r => !r.ok) });
      process.exitCode = 1;
    }

    cdp.close();
  } finally {
    chromeProc.kill('SIGKILL');
    server.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
