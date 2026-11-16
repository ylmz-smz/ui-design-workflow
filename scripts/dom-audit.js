(() => {
  const findings = [];
  const visible = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const path = el => {
    if (el.id) return '#' + CSS.escape(el.id);
    const parts = [];
    for (let node = el; node && node !== document.documentElement && parts.length < 5; node = node.parentElement) {
      const siblings = node.parentElement ? [...node.parentElement.children].filter(x => x.tagName === node.tagName) : [];
      parts.unshift(node.tagName.toLowerCase() + (siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(node) + 1})` : ''));
    }
    return parts.join(' > ');
  };
  const add = (rule, severity, el, message) => findings.push({rule, severity, selector: path(el), message});
  const name = el => {
    const ids = (el.getAttribute('aria-labelledby') || '').trim().split(/\s+/);
    return (ids.map(id => document.getElementById(id)?.textContent || '').join(' ').trim() ||
      el.getAttribute('aria-label') || [...(el.labels || [])].map(x => x.textContent).join(' ') ||
      el.getAttribute('title') || (el.matches('input[type="image"]') ? el.alt : '') ||
      (el.matches('input[type="button"],input[type="submit"],input[type="reset"]') ? el.value : '') ||
      (el.matches('button,a,[role="button"]') ? el.textContent.trim() || [...el.querySelectorAll('img[alt]')].map(x => x.alt).join(' ') || el.querySelector('svg title')?.textContent : '') || '').trim();
  };
  if (!document.documentElement.lang.trim()) add('document-lang', 'warning', document.documentElement, '缺少页面语言；读屏语言需人工确认。');
  if (!document.title.trim()) add('page-title', 'warning', document.documentElement, '页面缺少标题。');
  const ids = new Set();
  document.querySelectorAll('[id]').forEach(el => {
    if (el.id && ids.has(el.id)) add('duplicate-id', 'error', el, `重复 id: ${el.id}`);
    ids.add(el.id);
  });
  document.querySelectorAll('button,a[href],[role="button"],input,select,textarea').forEach(el => {
    if (!visible(el) || el.matches('input[type="hidden"]') || el.closest('[aria-hidden="true"]')) return;
    if (!name(el)) {
      const isInput = el.matches('input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="image"]),select,textarea');
      add(isInput ? 'input-label' : 'control-name', 'error', el, isInput ? '输入控件缺少可识别名称；placeholder 不代替标签。' : '操作控件缺少可识别名称。');
    }
    const rect = el.getBoundingClientRect();
    if (innerWidth <= 600 && (rect.width < 24 || rect.height < 24)) add('small-target', 'warning', el, '触控目标小于 24px；需人工检查相邻间距和适用例外。');
  });
  document.querySelectorAll('img').forEach(el => {
    if (!visible(el)) return;
    if (!el.hasAttribute('alt')) add('image-alt', 'error', el, '图片缺少 alt；装饰图可用空 alt。');
    if (el.complete && el.naturalWidth === 0) add('broken-image', 'error', el, '可见图片未成功加载。');
  });
  const overflow = Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth || 0) > innerWidth + 1;
  if (overflow) {
    const candidates = [...document.querySelectorAll('body *')].filter(el => {
      if (!visible(el)) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1);
    }).slice(0, 12).map(path);
    findings.push({rule: 'horizontal-overflow', severity: 'error', selector: 'html', message: '页面出现横向溢出。', candidates});
  }
  return {
    url: location.href, title: document.title, viewport: {width: innerWidth, height: innerHeight},
    viewportMeta: document.querySelector('meta[name="viewport" i]')?.content || null,
    findings,
    coverage: ['document-lang', 'page-title', 'duplicate-id', 'control-name', 'input-label', 'image-alt', 'broken-image', 'horizontal-overflow', 'small-target'],
    notVerified: ['完整可访问名称算法与读屏体验', '键盘焦点顺序与焦点陷阱', '中文输入法', '颜色对比度与复杂背景', '业务功能、异常路径和权限', '动效可中断性与减少动态效果的实际表现']
  };
})()
