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


def verify_bundle(root=ROOT):
    errors = []
    manifest = json.loads((root / 'vendor/manifest.json').read_text(encoding='utf-8'))
    for source in manifest['sources']:
        files = source['files']
        if not any('/licenses/' in f['bundled_path'] for f in files):
            errors.append('缺少许可: ' + source['repo'])
        for item in files:
            target = root / item['bundled_path']
            if not target.is_file() or hashlib.sha256(target.read_bytes()).hexdigest() != item['sha256']:
                errors.append('缺失或已改变: ' + item['bundled_path'])
    for file in [root / 'SKILL.md', *(root / 'references').glob('*.md')]:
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
    return {'ok': not errors, 'errors': errors, 'sources': len(manifest['sources']), 'catalog_rows': counts}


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
