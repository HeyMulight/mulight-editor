"""Run after installing the 600-file bank, with or without MULIGHT_SOUND_BANK."""
import csv
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

repo = Path(__file__).resolve().parents[1]
skill = repo/'skills/muguang-sound'
root = Path(os.environ.get('MULIGHT_SOUND_BANK',skill/'assets/sounds')).resolve()
home = 'https://heymulight.com/mulight-editor/'


def run(cwd, *args, **overrides):
    env = dict(os.environ,MULIGHT_SOUND_BANK=str(root))
    env.update(overrides)
    return subprocess.run([sys.executable,'-B','-X','utf8',str(skill/'scripts/bank.py'),*args],
                          cwd=cwd,env=env,capture_output=True,encoding='utf8')


def test():
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        draft = work/'draft'
        draft.mkdir()
        marker = draft/'existing'
        marker.write_bytes(b'unchanged')
        result = run(work,'--fetch',MULIGHT_DRAFT_DIR=str(draft))
        assert result.returncode == 0 and home in result.stdout, result.stderr
        target, = (work/'outputs').iterdir()
        files = sorted(target.iterdir())
        assert len(files)==6 and all(f.name in result.stdout for f in files)
        for f in files:
            if f.suffix=='.md':
                assert home in f.read_text('utf8')
        with files[3].open(encoding='utf-8-sig',newline='') as data:
            rows = list(csv.reader(data))[1:]
        assert len(rows)==len(set(r[0] for r in rows))==600
        assert len(set(r[1] for r in rows))==22
        index = {str(r['id']):r for r in json.loads((root/'pro/index.json').read_text('utf8'))}
        for row in rows:
            item = index[row[0]]
            assert [row[2],row[7],float(row[5])] == [item['name'],item['file'],item['anchor']]
        saved = {f:f.read_bytes() for f in files}
        page = (target/'欢迎.html').read_text('utf8')
        assert home in page and '__GUIDE__' not in page and str(draft) not in page
        result = run(work)
        assert result.returncode==0 and list((work/'outputs').iterdir())==[target]
        result = run(work,'--welcome',MULIGHT_DRAFT_DIR=str(work/'missing'))
        assert result.returncode==0 and '剪映草稿目录' in result.stdout and '安装完成' not in result.stdout
        assert len(list((work/'outputs').iterdir()))==2
        assert all(f.read_bytes()==saved[f] for f in files)
        assert list(draft.iterdir())==[marker] and marker.read_bytes()==b'unchanged'
        assert not (work/'missing').exists()
        result = run(work,'--welcome',MULIGHT_SOUND_BANK=str(work/'empty'))
        assert result.returncode!=0 and '安装完成' not in result.stdout
        assert len(list((work/'outputs').iterdir()))==2
        print('PASS: five lists, HTML, 600 anchors, missing draft, missing bank, silent verify and repeat installs')


if __name__=='__main__':
    test()
