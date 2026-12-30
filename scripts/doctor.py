#!/usr/bin/env python3
"""Check the installed bundle and local runtimes without installing anything."""
import argparse
import csv
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


REQUIRED_BUNDLE_FILES = (
    'SKILL.md', 'DESIGN.md', 'assets/tokens.css', 'INSTALL.md', 'THIRD_PARTY_NOTICES.md',
    'agents/openai.yaml', 'evals/evals.json',
    'scripts/browser-audit.mjs', 'scripts/dom-audit.js',
    'vendor/manifest.json',
)


def verify_evals(path):
    """Check eval definitions, not whether a model passes them."""
    try:
        data = json.loads(path.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return ['无法读取评估定义: evals/evals.json']
    if not isinstance(data, dict) or data.get('skill_name') != 'ui-design-workflow':
        return ['评估定义的 skill_name 不正确']
    cases = data.get('evals')
    if not isinstance(cases, list) or not cases:
        return ['评估用例必须是非空列表']
    errors = []
    ids = set()
    for index, case in enumerate(cases, 1):
        if not isinstance(case, dict):
            errors.append(f'评估用例 #{index} 必须是对象')
            continue
        case_id = case.get('id')
        if type(case_id) is not int or case_id <= 0:
            errors.append(f'评估用例 #{index} 的 ID 必须为正整数')
        elif case_id in ids:
            errors.append(f'重复的评估 ID: {case_id}')
        else:
            ids.add(case_id)
        for field in ('prompt', 'expected_output'):
            if not isinstance(case.get(field), str) or not case[field].strip():
                errors.append(f'评估用例 #{index} 缺少 {field}')
        files = case.get('files')
        if not isinstance(files, list) or any(not isinstance(f, str) for f in files):
            errors.append(f'评估用例 #{index} 的 files 必须为字符串列表')
    return errors


def verify_bundle(root=ROOT):
    errors = [f'缺少安装包文件: {name}' for name in REQUIRED_BUNDLE_FILES
              if not (root / name).is_file()]
    evals = root / 'evals/evals.json'
    if evals.is_file():
        errors.extend(verify_evals(evals))
    manifest_path = root / 'vendor/manifest.json'
    sources = json.loads(manifest_path.read_text(encoding='utf-8'))['sources'] if manifest_path.is_file() else []
    for source in sources:
        files = source['files']
        if not any('/licenses/' in f['bundled_path'] for f in files):
            errors.append('缺少许可: ' + source['repo'])
        for item in files:
            target = root / item['bundled_path']
            if not target.is_file() or hashlib.sha256(target.read_bytes()).hexdigest() != item['sha256']:
                errors.append('缺失或已改变: ' + item['bundled_path'])
    for file in [root / 'SKILL.md', root / 'DESIGN.md', *(root / 'references').glob('*.md')]:
        if not file.is_file():
            continue
        for target in re.findall(r'\]\(([^)]+)\)', file.read_text(encoding='utf-8')):
            if '://' in target or target.startswith('#'):
                continue
            dest = (file.parent / target.split('#')[0]).resolve()
            if (dest != root and root not in dest.parents) or not dest.is_file():
                errors.append('失效的内部引用: ' + str(file.relative_to(root)) + ' -> ' + target)
    counts = {}
    for file in (root / 'vendor/ui-ux-pro-max/data').glob('*.csv'):
        with file.open(encoding='utf-8-sig', newline='') as stream:
            counts[file.stem] = sum(1 for _ in csv.DictReader(stream))
    return {'ok': not errors, 'errors': errors, 'sources': len(sources), 'catalog_rows': counts}


def environment():
    node = shutil.which('node')
    node_version = None
    if node:
        result = subprocess.run([node, '--version'], capture_output=True, text=True, timeout=5)
        node_version = result.stdout.strip() if result.returncode == 0 else None
    major = int(node_version.lstrip('v').split('.')[0]) if node_version else 0
    candidates = [os.environ.get('CHROME_PATH'),
                  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
                  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
                  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
    for base in [os.environ.get('PROGRAMFILES'), os.environ.get('LOCALAPPDATA')]:
        if base:
            candidates.append(str(Path(base) / 'Google/Chrome/Application/chrome.exe'))
    browser = next((p for p in candidates if p and Path(p).is_file()), None)
    return {'python': sys.version.split()[0], 'python_ok': sys.version_info >= (3, 10),
            'node': node_version, 'node_ok': major >= 22, 'browser': browser,
            'browser_started': False,
            'note': '存在可执行文件不证明具备浏览器运行权限；需实际 audit 验证。'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--verify-only', action='store_true', help='只检查包完整性，不探测运行环境')
    args = parser.parse_args()
    result = {'bundle': verify_bundle()}
    if not args.verify_only:
        result['environment'] = environment()
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result['bundle']['ok'] else 1


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(2)
