"""Run without changing the host user's preferences or opening an editor."""
from pathlib import Path
import tempfile,sys,unittest,os,shutil
from unittest.mock import patch
repo=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(repo))
import install
sys.path.insert(0,str(repo/'skills/muguang-sound/scripts'))
import monitor

class Onboarding(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name).resolve()
    def test_preferences(self):
        f=self.root/'AGENTS.md'
        original=b'\xef\xbb\xbf# Personal\r\nExisting context'
        f.write_bytes(original)
        install.preference(self.root,True)
        added=f.read_bytes()
        self.assertTrue(added.startswith(original))
        self.assertEqual(next(self.root.glob('*.bak')).read_bytes(),original)
        install.preference(self.root,True)
        self.assertEqual(added,f.read_bytes())
        install.preference(self.root,False)
        self.assertEqual(f.read_bytes().rstrip(),original)
        override=self.root/'AGENTS.override.md'
        override.write_text('custom')
        with self.assertRaises(ValueError):install.preference(self.root,True)
        self.assertEqual(override.read_text(),'custom')
    def test_incomplete_upgrade(self):
        new=self.root/'src'
        old=self.root/'profile/skills'
        for folder in (new,old):
            for name in (install.NAME,install.EDITOR):
                path=folder/name
                path.mkdir(parents=True)
                (path/'SKILL.md').write_text('---\nname: '+name+'\n---\nmuguang-sound\n'+folder.name)
        custom=old/install.NAME/'custom.txt'
        custom.write_text('local')
        with patch.object(install,'SOURCE',new/install.NAME),patch.object(install,'check_layers',side_effect=ValueError):
            with self.assertRaises(ValueError):install.install_at(old/install.NAME,self.root)
        self.assertEqual(custom.read_text(),'local')
        for name in (install.EDITOR,install.NAME):self.assertTrue((old/name/'SKILL.md').read_text().endswith('skills'))
    def test_live_monitor_required(self):
        p=self.root/'outputs'/'fresh'
        with self.assertRaises(SystemExit):monitor.require_visible(p,timeout=0)
        self.assertFalse(p.exists())
    def test_in_app_navigation(self):
        root=repo/'skills'/install.NAME
        page=(root/'assets/desk/monitor.html').read_text('utf8')
        for key in ['id="mlFinish" hidden','href="沐光剪辑台.html"','打开多轨剪辑台','href="../../#sounds"','href="../../#voices"','!x.info.edit','Number(d.rev)!==x.info.rev']:
            self.assertIn(key,page)
        for name in ['desk/direct.js','multitrack/voices.js','codex.html']:
            self.assertIn('返回制作监看',(root/'assets'/name).read_text('utf8'))
        for name in [install.NAME,install.EDITOR]:
            text=(repo/'skills'/name/'SKILL.md').read_text('utf8')
            self.assertNotIn('--reveal-monitor',text)
            self.assertIn('打开多轨剪辑台',text)
            self.assertIn('open_in_codex',text)
    def test_monitor_read_only(self):
        self.assertFalse(monitor.visible(self.root,'../other',timeout=0))
        self.assertFalse(monitor.visible(self.root,'a'*24,timeout=0))
        self.assertFalse(list(self.root.iterdir()))
    def test_release(self):
        install.check_layers(repo/'skills'/install.NAME)

if __name__=='__main__':unittest.main()
