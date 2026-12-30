import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SEARCH = ROOT / 'vendor/ui-ux-pro-max/scripts/search.py'


def search(*args, cwd):
    # Block network access inside the child; the shipped catalog must be sufficient.
    code = ('import socket,runpy,sys; '
            'socket.socket.connect=lambda *a,**k: (_ for _ in ()).throw(RuntimeError("network forbidden")); '
            'sys.argv=sys.argv[1:]; runpy.run_path(sys.argv[0],run_name="__main__")')
    return subprocess.run([sys.executable, '-B', '-c', code, str(SEARCH), *args],
                          cwd=cwd, capture_output=True, text=True, timeout=30, check=True)


class BundleTest(unittest.TestCase):
    def test_offline_search_from_unrelated_directory(self):
        with tempfile.TemporaryDirectory() as work:
            result = json.loads(search('form validation recovery', '--domain', 'ux', '--json', cwd=work).stdout)
            self.assertGreater(result['count'], 0)
            self.assertEqual(result['domain'], 'ux')
            self.assertTrue(any('Error' in str(row) or 'error' in str(row) for row in result['results']))

    def test_tokens_and_stack_lookup_are_local(self):
        with tempfile.TemporaryDirectory() as work:
            tokens = json.loads(search('enterprise dashboard', '--design-system', '--tokens', 'dtcg', cwd=work).stdout)
            self.assertEqual(tokens['color']['primary']['$type'], 'color')
            self.assertTrue(tokens['color']['primary']['$value'].startswith('#'))
            vue = json.loads(search('composition reactivity computed', '--stack', 'vue', '--json', cwd=work).stdout)
            self.assertEqual(vue['stack'], 'vue')
            self.assertGreater(vue['count'], 0)

    def test_persistence_preserves_existing_design_decisions(self):
        with tempfile.TemporaryDirectory() as work:
            search('enterprise dashboard', '--design-system', '--persist', '-p', 'Checked', '--output-dir', work, cwd=work)
            masters = list(Path(work).rglob('MASTER.md'))
            self.assertEqual(len(masters), 1)
            masters[0].write_text('KEEP PROJECT DECISIONS\n', encoding='utf-8')
            search('coffee shop', '--design-system', '--persist', '-p', 'Checked', '--output-dir', work, cwd=work)
            self.assertEqual(masters[0].read_text(encoding='utf-8'), 'KEEP PROJECT DECISIONS\n')

    def test_preview_generation(self):
        with tempfile.TemporaryDirectory() as work:
            search('coffee shop landing page', '--design-system', '--persist', '--preview', '-p', 'Preview', '--output-dir', work, cwd=work)
            previews = list(Path(work).rglob('preview.html'))
            self.assertEqual(len(previews), 1)
            self.assertIn('<html', previews[0].read_text(encoding='utf-8').lower())

    def test_integrity_checker_detects_changed_vendor_file(self):
        spec = importlib.util.spec_from_file_location('doctor', ROOT / 'scripts/doctor.py')
        doctor = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(doctor)
        self.assertTrue(doctor.verify_bundle()['ok'])
        with tempfile.TemporaryDirectory() as work:
            clone = Path(work) / 'bundle'
            shutil.copytree(ROOT, clone, ignore=shutil.ignore_patterns('__pycache__'))
            target = clone / 'vendor/ui-ux-pro-max/data/colors.csv'
            target.write_bytes(target.read_bytes() + b'\nchanged')
            result = doctor.verify_bundle(clone)
            self.assertFalse(result['ok'])
            self.assertTrue(any('colors.csv' in error for error in result['errors']))


    def test_integrity_checker_rejects_missing_files_links_and_invalid_evals(self):
        spec = importlib.util.spec_from_file_location('doctor', ROOT / 'scripts/doctor.py')
        doctor = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(doctor)
        with tempfile.TemporaryDirectory() as work:
            clone = Path(work) / 'bundle'
            shutil.copytree(ROOT, clone, ignore=shutil.ignore_patterns('.git', 'dist', '__pycache__'))
            (clone / 'agents/openai.yaml').unlink()
            (clone / 'assets/tokens.css').unlink()
            (clone / 'references/prototype-patterns.md').unlink()
            evals = clone / 'evals/evals.json'
            data = json.loads(evals.read_text(encoding='utf-8'))
            bad = dict(data['evals'][0], prompt='')
            data['evals'].append(bad)
            evals.write_text(json.dumps(data), encoding='utf-8')
            result = doctor.verify_bundle(clone)
            self.assertFalse(result['ok'])
            for expected in ('agents/openai.yaml', 'DESIGN.md -> assets/tokens.css', 'prototype-patterns.md', '重复的评估 ID', '缺少 prompt'):
                self.assertTrue(any(expected in error for error in result['errors']), result)


if __name__ == '__main__':
    unittest.main()
