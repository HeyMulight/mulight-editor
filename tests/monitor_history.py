"""Local tests for the read-only history panel. Does not open Jianying."""
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'skills/muguang-sound/scripts'))
import history_panel as hist
import monitor

class Monitoring(unittest.TestCase):
    def setUp(self):
        scratch=tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.workspace=Path(scratch.name).resolve()
        hist.signal_file(self.workspace).parent.mkdir(parents=True)
        self.project=self.workspace/'outputs'/'test project'

    def test_follow_and_log(self):
        p=self.project
        ident=hist.target(self.workspace,p)
        self.assertFalse(p.exists())
        p.mkdir(parents=True)
        monitor.begin(p)
        first=hist.read(hist.signal_file(self.workspace))
        self.assertEqual(first['id'],ident)
        for n in range(170):
            monitor.emit(p,2,'shot '+str(n))
        self.assertEqual(hist.library(self.workspace)[0]['count'],171)
        self.assertEqual(first,hist.read(hist.signal_file(self.workspace)))
        monitor.emit(p,3,'waiting',phase='review')
        monitor.emit(p,4,'mix')
        self.assertNotEqual(first,hist.read(hist.signal_file(self.workspace)))
        self.assertEqual(hist.snapshot(p)[1]['history'][-1][1],'mix')

    def test_legacy(self):
        p=self.project
        p.mkdir(parents=True)
        f=p/'工程.json'
        raw=dict(format='MU2',title='A <test>',id='x',rev=1,linked=False,
                 data=dict(clips=[]),video=dict(frames=120,fps=24))
        f.write_bytes(hist.encoded(raw))
        prior=f.read_bytes()
        card=hist.library(self.workspace)[0]
        self.assertEqual(card['count'],0)
        self.assertEqual(card['seconds'],5)
        self.assertNotIn(b'<test>',hist.encoded(card))
        self.assertEqual(f.read_bytes(),prior)
        self.assertEqual(list(p.iterdir()),[f])

    def test_scope(self):
        for p in [self.workspace/'work'/'test',self.project/'tmp',self.workspace/'outputs'/'..'/'other']:
            with self.assertRaises(ValueError):hist.target(self.workspace,p)
        for name in ['../other','工程.json','media/../secrets.wav','media/key.html','制作进度.js','revisions/v012/../a.mp4']:
            self.assertIsNone(hist.MEDIA.fullmatch(name))
        self.assertIsNotNone(hist.MEDIA.fullmatch('revisions/v021/预览.mp4'))

if __name__=='__main__':unittest.main()

