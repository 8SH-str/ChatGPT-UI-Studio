import tempfile
import tomllib
import unittest
from pathlib import Path
import studio


class DesktopTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        self.file = self.home / 'config.toml'
        self.file.write_text('# keep\n[desktop]\nsansFontSize=14\nother=true\n[project]\nx=1\n')

    def data(self):
        return tomllib.loads(self.file.read_text())

    def test_switch_restore(self):
        before = self.data()
        studio.apply('system', home=self.home)
        settings = self.data()['desktop']
        self.assertEqual(settings[studio.LIGHT]['surface'], '#e7f5ee')
        self.assertEqual(settings[studio.DARK]['surface'], '#172330')
        studio.apply('light', 'paper', 16, 18, home=self.home)
        self.assertEqual(self.data()['desktop'][studio.LIGHT]['surface'], '#fbf3df')
        self.file.write_text(self.file.read_text().replace('x=1','x=2'))
        studio.apply('restore', home=self.home)
        before['project']['x'] = 2
        self.assertEqual(self.data(), before)
        self.assertIn('# keep', self.file.read_text())

    def test_reject(self):
        before = self.file.read_bytes()
        for args in [('system','mint',18),('dark','night'),('bad',)]:
            with self.assertRaises(ValueError):
                studio.apply(*args, home=self.home)
        self.assertEqual(self.file.read_bytes(), before)

    def test_existing_theme(self):
        self.file.write_text('[desktop]\nappearanceDarkChromeTheme={surface="#010203"}\n')
        before = self.data()
        studio.apply('dark', home=self.home)
        studio.apply('restore', home=self.home)
        self.assertEqual(self.data(), before)
