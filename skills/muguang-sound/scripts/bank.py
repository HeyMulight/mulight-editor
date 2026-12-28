"""Install the versioned MuLight sound bank from a local copy or its public upstream."""
import argparse, concurrent.futures, hashlib, json, os, time, urllib.request, urllib.parse, uuid, wave
from pathlib import Path
asset=Path(__file__).resolve().parents[1]/'assets'
spec=json.loads((asset/'bank.lock.json').read_text('utf8'))
target=Path(os.environ['MULIGHT_SOUND_BANK']).expanduser().resolve() if os.getenv('MULIGHT_SOUND_BANK') else asset/'sounds'
expected={f'{i:02d}.wav' for i in range(1,63)}|{'index.json','来源与使用说明.txt'}
if expected!=set(spec['files']):raise ValueError('音效清单不完整')
url='https://raw.githubusercontent.com/HeyMulight/50-sfx-studio/7b6b6e97f85d8d10e14c8558fbb8aa707cf2cb9d/skills/muguang-sound/assets/sounds/'
def same(data,name):return hashlib.sha256(data).hexdigest()==spec['files'][name]
def install(name,where,online):
    f=target/name
    if f.is_symlink():raise ValueError('音效文件是符号链接 '+name)
    if f.is_file():
        if same(f.read_bytes(),name):return
        raise ValueError('保留现有文件，不覆盖不同版本。请指定独立 MULIGHT_SOUND_BANK 目录 · '+name)
    if where:data=(where/name).read_bytes()
    elif online:
        for i in range(3):
            try:
                with urllib.request.urlopen(url+urllib.parse.quote(name),timeout=25) as r:
                    data=r.read(16*1024*1024)
                break
            except OSError:
                if i==2:raise
                time.sleep(1+i)
    else:raise FileNotFoundError('缺少 '+name+'，请先使用 --fetch 或 --from-dir 安装')
    if not same(data,name):raise ValueError('内容校验失败 '+name)
    target.mkdir(parents=True,exist_ok=True)
    tmp=target/('.bank-'+uuid.uuid4().hex)
    try:
        tmp.write_bytes(data)
        if not f.exists():os.link(tmp,f)
        if not same(f.read_bytes(),name):raise ValueError('检测到其他写入 '+name)
    finally:tmp.unlink(missing_ok=True)
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--fetch',action='store_true',help='仅下载缺少的公开音效和索引')
    mode.add_argument('--from-dir',type=Path,help='从现有音效目录离线安装')
    a=parser.parse_args()
    with concurrent.futures.ThreadPoolExecutor(4) as ex:
        list(ex.map(lambda n:install(n,a.from_dir,a.fetch),sorted(expected)))
    rows=json.loads((target/'index.json').read_text('utf8'))
    if [s['id'] for s in rows]!=list(range(1,63)):raise ValueError('索引编号错误')
    for s in rows:
        with wave.open(str(target/('%02d.wav'%s['id']))) as w:
            if (w.getframerate(),w.getnchannels(),w.getsampwidth())!=(48000,2,2) or not 0<=s['anchor']<w.getnframes()/48000:
                raise ValueError('音效参数异常 '+s['name'])
    print('通过 · 62 条 WAV，48 kHz 立体声，文件与锚点均已验证')
if __name__=='__main__':main()

