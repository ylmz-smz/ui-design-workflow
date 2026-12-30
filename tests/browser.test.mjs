import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {audit, findBrowser, validateOptions} from '../scripts/browser-audit.mjs';

test('reject invalid target schemes and viewport values', () => {
  assert.throws(() => validateOptions({url: 'javascript:alert(1)'}));
  assert.throws(() => validateOptions({url: 'https://example.com', widths: [NaN]}));
  assert.throws(() => validateOptions({url: 'https://example.com', widths: [12]}));
  assert.throws(() => validateOptions({url: 'https://example.com', waitMs: Infinity}));
});

test('report uses the responsive grid and keeps the disclosure usable', {skip: !findBrowser(), timeout: 60000}, async () => {
  const work = await mkdtemp(path.join(tmpdir(), 'ui-grid-'));
  try {
    const fixture = new URL('./fixtures/report.html', import.meta.url);
    const page = (await readFile(fixture, 'utf8')).replace('<link', `<base href="${fixture.href}"><link`);
    // Run against the rendered CSS. The audit collects uncaught assertions in runtimeErrors.
    const probe = `<script>
      const main = document.querySelector('main');
      const bounds = selector => document.querySelector(selector).getBoundingClientRect();
      const check = (ok, message) => { if (!ok) throw Error(innerWidth + ': ' + message); };
      const [columns, inset, gap] = innerWidth < 640 ? [4,16,16] : innerWidth < 1024 ? [8,24,20] : [12,32,24];
      const grid = getComputedStyle(main);
      check(grid.gridTemplateColumns.split(' ').length === columns, 'columns');
      check(parseFloat(grid.columnGap) === gap && parseFloat(grid.paddingLeft) === inset, 'spacing');
      const a = bounds('section'), b = bounds('aside');
      check(a.left === bounds('header').left, 'header alignment');
      check(innerWidth < 1024 ? b.top > a.bottom && a.width === b.width :
        a.top === b.top && Math.abs(b.left - a.right - gap) < 1 && Math.abs(a.width - 2*b.width - gap) < 1, 'panes');
      const summary = document.querySelector('summary');
      check(bounds('summary').height >= 44, 'target');
      summary.focus();
      summary.click();
      check(document.activeElement === summary && bounds('details p').height > 0, 'disclosure');
      document.documentElement.style.fontSize = '200%';
      check(bounds('summary').height >= 88, 'text scaling');
      document.title = 'grid verified';
    </script>`;
    const file = path.join(work, 'report.html');
    await writeFile(file, page.replace('</html>', probe + '</html>'));
    const report = await audit({url: pathToFileURL(file).href, out: work, widths: [320,390,639,640,768,1023,1024,1440], waitMs: 0});
    assert.deepEqual(report.runtimeErrors, []);
    assert.equal(report.errors, 0, JSON.stringify(report.captures.flatMap(c => c.findings)));
    assert.ok(report.captures.every(c => c.title === 'grid verified'));
  } finally {
    await rm(work, {recursive: true, force: true});
  }
});

test('browser catches regressions and does not invent errors on corrected page', {skip: !findBrowser(), timeout: 60000}, async () => {
  const good = `<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>表单</title>
    <style>*{box-sizing:border-box}body{margin:0;padding:24px;font:16px sans-serif}main{max-width:600px}input,button{font:inherit;min-height:44px;max-width:100%}</style>
    <main><h1>创建项目</h1><form><label for="project">项目名称</label><input id="project" name="project"><button type="button">保存项目</button></form></main></html>`;
  const bad = `<!doctype html><html><title>问题页面</title><style>body{margin:0}.wide{width:1800px}</style>
    <div class="wide">溢出内容</div><button></button><input placeholder="姓名"><div id="same"></div><div id="same"></div><img src="/missing.png"></html>`;
  const server = http.createServer((req, res) => {
    if (req.url === '/missing.png') {res.writeHead(404); res.end(); return;}
    res.writeHead(req.url === '/failed' ? 404 : 200, {'Content-Type': 'text/html; charset=utf-8'});
    res.end(req.url === '/bad' ? bad : good);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const work = await mkdtemp(path.join(tmpdir(), 'ui-bundle-test-'));
  try {
    const broken = await audit({url: base + '/bad', out: path.join(work, 'bad'), widths: [390], waitMs: 0});
    const rules = new Set(broken.captures[0].findings.map(f => f.rule));
    for (const rule of ['document-lang', 'duplicate-id', 'control-name', 'input-label', 'image-alt', 'broken-image', 'horizontal-overflow']) assert.ok(rules.has(rule), rule);
    const clean = await audit({url: base + '/good', out: path.join(work, 'good'), widths: [390, 1440], waitMs: 0});
    assert.equal(clean.errors, 0);
    assert.equal(clean.warnings, 0);
    assert.equal(clean.captures.length, 2);
    for (const capture of clean.captures) {
      const png = await readFile(path.join(work, 'good', capture.screenshot));
      assert.equal(png.subarray(1, 4).toString(), 'PNG');
      assert.ok(capture.notVerified.includes('中文输入法'));
    }
    const saved = JSON.parse(await readFile(path.join(work, 'good', 'report.json'), 'utf8'));
    assert.equal(saved.errors, clean.errors);
    const failed = await audit({url: base + '/failed', out: path.join(work, 'failed'), widths: [390], waitMs: 0});
    assert.equal(failed.captures[0].httpStatus, 404);
    assert.ok(failed.captures[0].findings.some(f => f.rule === 'http-status'));
    const mobile = await audit({url: base + '/bad', out: path.join(work, 'mobile'), widths: [390], mobile: true, waitMs: 0});
    assert.ok(mobile.captures[0].findings.some(f => f.rule === 'mobile-viewport'));
    assert.equal(mobile.captures[0].emulation.mobile, true);
    const cleanMobile = await audit({url: base + '/good', out: path.join(work, 'clean-mobile'), widths: [390], mobile: true, waitMs: 0});
    assert.equal(cleanMobile.errors, 0);
    const mobilePng = await readFile(path.join(work, 'clean-mobile', cleanMobile.captures[0].screenshot));
    assert.equal(mobilePng.readUInt32BE(16), 390);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await rm(work, {recursive: true, force: true});
  }
});
