import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdtemp, mkdir, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export function findBrowser(explicit) {
  const candidates = [explicit, process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe')];
  return candidates.find(p => p && existsSync(p));
}

export function validateOptions(options) {
  const url = new URL(options.url);
  if (!['http:', 'https:', 'file:'].includes(url.protocol)) throw new Error('URL 仅支持 http、https 或 file。');
  const widths = options.widths || [390, 1440];
  if (!Array.isArray(widths) || !widths.length || widths.some(n => !Number.isInteger(n) || n < 240 || n > 3840)) throw new Error('宽度必须是 240–3840 的整数。');
  const waitMs = options.waitMs ?? 500;
  if (!Number.isInteger(waitMs) || waitMs < 0 || waitMs > 10000) throw new Error('等待时间必须为 0–10000 毫秒。');
  if (options.mobile !== undefined && typeof options.mobile !== 'boolean') throw new Error('mobile 必须是布尔值。');
  return {...options, url: url.href, widths: [...new Set(widths)], waitMs};
}

class CDP {
  constructor(socket) {
    this.socket = socket; this.nextId = 0; this.pending = new Map(); this.listeners = new Set();
    socket.addEventListener('message', ({data}) => {
      const message = JSON.parse(data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        clearTimeout(pending.timer); this.pending.delete(message.id);
        message.error ? pending.reject(new Error(message.error.message)) : pending.resolve(message.result);
      } else for (const listener of this.listeners) listener(message);
    });
    const fail = () => {
      for (const pending of this.pending.values()) { clearTimeout(pending.timer); pending.reject(new Error('浏览器连接已关闭。')); }
      this.pending.clear();
    };
    socket.addEventListener('close', fail); socket.addEventListener('error', fail);
  }
  send(method, params = {}, sessionId) {
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`浏览器命令超时: ${method}`)); }, 15000);
      this.pending.set(id, {resolve, reject, timer});
      this.socket.send(JSON.stringify({id, method, params, ...(sessionId ? {sessionId} : {})}));
    });
  }
}

export async function audit(options) {
  const opts = validateOptions(options);
  if (Number(process.versions.node.split('.')[0]) < 22 || typeof WebSocket === 'undefined') throw new Error('浏览器检查需要 Node.js 22+。');
  const browser = findBrowser(opts.browser);
  if (!browser) throw new Error('未找到 Chrome/Edge/Chromium；请设置 CHROME_PATH 为可执行文件路径。');
  const profile = await mkdtemp(path.join(tmpdir(), 'ui-audit-'));
  const out = path.resolve(opts.out);
  let child, cdp;
  try {
    await mkdir(out, {recursive: true});
    child = spawn(browser, ['--headless=new', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
      `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-sync', 'about:blank'], {stdio: ['ignore', 'ignore', 'pipe']});
    const endpoint = await new Promise((resolve, reject) => {
      let stderr = '';
      const timer = setTimeout(() => reject(new Error('浏览器启动超时。')), 15000);
      child.once('error', e => { clearTimeout(timer); reject(e); });
      child.once('exit', (code, signal) => { clearTimeout(timer); reject(new Error(`浏览器提前退出: ${signal || code}。检查运行权限或浏览器路径。`)); });
      child.stderr.on('data', data => {
        stderr = (stderr + data).slice(-8192);
        const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) { clearTimeout(timer); resolve(match[1]); }
      });
    });
    const socket = new WebSocket(endpoint);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('浏览器连接超时。')), 10000);
      socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, {once: true});
      socket.addEventListener('error', () => { clearTimeout(timer); reject(new Error('无法连接浏览器。')); }, {once: true});
    });
    cdp = new CDP(socket);
    const {targetId} = await cdp.send('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await cdp.send('Target.attachToTarget', {targetId, flatten: true});
    const send = (method, params) => cdp.send(method, params, sessionId);
    await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
    const runtimeErrors = [];
    const documents = [];
    cdp.listeners.add(event => {
      if (event.sessionId === sessionId && event.method === 'Runtime.exceptionThrown') runtimeErrors.push((event.params.exceptionDetails.exception?.description || event.params.exceptionDetails.text).slice(0, 500));
      if (event.sessionId === sessionId && event.method === 'Network.responseReceived' && event.params.type === 'Document') documents.push(event.params);
    });
    const expression = await readFile(path.join(here, 'dom-audit.js'), 'utf8');
    const captures = [];
    for (const width of opts.widths) {
      await send('Emulation.setDeviceMetricsOverride', {width, height: 900, deviceScaleFactor: 1, mobile: !!opts.mobile});
      await send('Emulation.setTouchEmulationEnabled', {enabled: !!opts.mobile || width <= 600});
      let loaded = false;
      let frameId;
      const onLoad = event => { if (event.sessionId === sessionId && event.method === 'Page.loadEventFired') loaded = true; };
      cdp.listeners.add(onLoad);
      try {
        const nav = await send('Page.navigate', {url: opts.url});
        frameId = nav.frameId;
        if (nav.errorText) throw new Error(`页面导航失败: ${nav.errorText}`);
        const deadline = Date.now() + 15000;
        while (!loaded && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 100));
        if (!loaded) throw new Error('页面加载超时，未生成通过结果。');
      } finally { cdp.listeners.delete(onLoad); }
      await new Promise(resolve => setTimeout(resolve, opts.waitMs));
      const evaluated = await send('Runtime.evaluate', {expression, returnByValue: true});
      if (evaluated.exceptionDetails || !evaluated.result.value) throw new Error('页面检查脚本执行失败。');
      const result = evaluated.result.value;
      result.emulation = {width, height: 900, mobile: !!opts.mobile};
      if (opts.mobile && (!result.viewportMeta || result.viewport.width > width + 1)) result.findings.push({rule: 'mobile-viewport', severity: 'error', selector: 'html', message: '手机布局视口未匹配设备宽度；检查 viewport 声明与固定宽度内容。'});
      const documentResponse = documents.findLast(item => item.frameId === frameId)?.response;
      result.httpStatus = documentResponse?.status ?? null;
      if (documentResponse?.status >= 400) result.findings.push({rule: 'http-status', severity: 'error', selector: 'document', message: `页面返回 HTTP ${documentResponse.status}。`});
      const metrics = await send('Page.getLayoutMetrics');
      const size = metrics.cssContentSize || metrics.contentSize;
      const height = Math.min(Math.max(900, Math.ceil(size.height)), 16000);
      const shot = await send('Page.captureScreenshot', opts.mobile ? {format: 'png', captureBeyondViewport: false} :
        {format: 'png', captureBeyondViewport: true, clip: {x: 0, y: 0, width, height, scale: 1}});
      const screenshot = `audit-${width}.png`;
      await writeFile(path.join(out, screenshot), Buffer.from(shot.data, 'base64'));
      captures.push({...result, screenshot, screenshotMode: opts.mobile ? 'mobile-viewport' : 'full-page',
        screenshotHeight: opts.mobile ? 900 : height, screenshotTruncated: size.height > (opts.mobile ? result.viewport.height : height)});
    }
    const report = {schemaVersion: 1, auditedAt: new Date().toISOString(), target: opts.url,
      scope: '当前页面初始渲染；启发式 DOM 检查与截图。未提交表单、未点击业务操作，未使用个人浏览器资料。',
      captures, runtimeErrors,
      errors: captures.reduce((n, c) => n + c.findings.filter(f => f.severity === 'error').length, 0) + runtimeErrors.length,
      warnings: captures.reduce((n, c) => n + c.findings.filter(f => f.severity === 'warning').length, 0)};
    await writeFile(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    return report;
  } finally {
    cdp?.socket.close();
    if (child && child.exitCode === null) {
      child.kill();
      await new Promise(resolve => {
        const timer = setTimeout(() => { child.kill('SIGKILL'); resolve(); }, 2000);
        child.once('exit', () => { clearTimeout(timer); resolve(); });
      });
    }
    await rm(profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 100}).catch(() => {});
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.length === 0) {
    console.log('node browser-audit.mjs --url URL --out DIRECTORY [--widths 390,1440] [--mobile] [--browser PATH] [--wait-ms 500]\n默认检查桌面布局视口；--mobile 启用手机布局模拟，截取可见视口。\n退出码: 0=已完成且无 error；1=发现 error；2=执行失败。warning 和未验证项仍需人工检查。'); return;
  }
  const map = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--mobile') { map[args[i]] = true; continue; }
    if (!['--url', '--out', '--widths', '--browser', '--wait-ms'].includes(args[i]) || !args[i + 1]) throw new Error(`无效参数: ${args[i]}`);
    const key = args[i];
    map[key] = args[i + 1]; i++;
  }
  if (!map['--url'] || !map['--out']) throw new Error('--url 和 --out 必填。');
  const report = await audit({url: map['--url'], out: map['--out'], browser: map['--browser'], mobile: !!map['--mobile'],
    widths: map['--widths']?.split(',').map(Number), waitMs: map['--wait-ms'] === undefined ? undefined : Number(map['--wait-ms'])});
  console.log(JSON.stringify({report: path.resolve(map['--out'], 'report.json'), errors: report.errors, warnings: report.warnings}));
  process.exitCode = report.errors ? 1 : 0;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 2; });
}
