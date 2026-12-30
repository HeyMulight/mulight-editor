"""Verify MuLight's legacy bank or install the 600-file bank from a pinned, audited manifest."""
import argparse, hashlib, json, os, tempfile, urllib.request, urllib.parse, uuid, zipfile, time, shutil
from pathlib import Path
import soundlib
import urllib.error
asset=Path(__file__).resolve().parents[1]/'assets'
target=Path(os.environ['MULIGHT_SOUND_BANK']).expanduser().resolve() if os.getenv('MULIGHT_SOUND_BANK') else asset/'sounds'
base=json.loads((asset/'bank.lock.json').read_text('utf8'))['files']
edition=json.loads((asset/'sfx600.lock.json').read_text('utf8'))
legacy_url='https://raw.githubusercontent.com/HeyMulight/mulight-sfx/6d10fbc39b9f0559c52c7d88a7ee2267c283c398/'
previous=edition.get('previous',{})
def digest(b):return hashlib.sha256(b).hexdigest()
def manifest(data):
    if digest(data)!=edition['files']['pro/index.json']:raise ValueError('扩展库索引校验失败')
    rows=json.loads(data)
    if len(rows)!=600 or {s['id'] for s in rows}!=set(range(1,63))|set(range(1001,1539)):raise ValueError('编号异常')
    files=dict(base,**edition['files'])
    for x in rows:
        name=x['file']
        if x['id']<63:
            if name!=f"{x['id']:02d}.wav" or base[name]!=x['sha256']:raise ValueError('原版不匹配')
        else:
            if name in files or not name.startswith('pro/') or not name.endswith('.wav') or any(v in name for v in ('..',':','\\')):raise ValueError('非法文件名')
            files[name]=x['sha256']
    return files
def read_url(url,path,cap):
    for n in range(3):
        try:
            with urllib.request.urlopen(url,timeout=90) as r, path.open('wb') as f:
                size=0
                while b:=r.read(256*1024):
                    size+=len(b)
                    if size>cap:raise ValueError('下载文件过大')
                    f.write(b)
                if r.headers.get('Content-Length') and int(r.headers['Content-Length'])!=size:raise OSError('下载不完整')
            return
        except OSError:
            if n==2:raise
            time.sleep(2+n)
def filename(root,name):
    f=root/name
    if not f.resolve().is_relative_to(root.resolve()) or f.is_symlink():raise ValueError('无效路径 '+name)
    return f
def missing(root,files,upgrade=False):
    result=[]
    for n,sha in files.items():
        f=filename(root,n)
        if not f.is_file():result.append(n)
        else:
            actual=soundlib.digest(f)
            if actual==sha:continue
            if actual in previous.get(n,()):
                if upgrade:result.append(n)
                else:raise ValueError('检测到上一版音效库。运行 bank.py --fetch 或 --from-zip 更新。'+n)
            else:raise ValueError('已保留本地不同版本，请改用单独的 MULIGHT_SOUND_BANK 目录。'+n)
    return result
def install(root,files,get):
    idx=filename(root,'pro/index.json')
    if 'pro/index.json' not in files and idx.is_file() and soundlib.digest(idx)!=edition['files']['pro/index.json']:
        raise ValueError('已有扩展库，请使用完整包升级，以免索引版本不一致。')
    todo=missing(root,files,upgrade=True)
    if not todo:return
    root.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(dir=root,prefix='.bank-') as tmp:
        cache=Path(tmp)
        for n in todo:
            b=get(n)
            if digest(b)!=files[n]:raise ValueError('来源文件校验失败 '+n)
            q=cache/n
            q.parent.mkdir(parents=True,exist_ok=True)
            q.write_bytes(b)
        backups=cache.parent/('.previous-'+uuid.uuid4().hex)
        for n in sorted(todo,key=lambda x:x=='pro/index.json'):
            q=cache/n
            f=filename(root,n)
            f.parent.mkdir(exist_ok=True,parents=True)
            try:
                with f.open('xb') as dst, q.open('rb') as src:shutil.copyfileobj(src,dst)
            except FileExistsError:
                actual=soundlib.digest(f)
                if actual==files[n]:continue
                if actual not in previous.get(n,()):raise ValueError('检测到其他写入 '+n)
                old=backups/(n+'.bak')
                old.parent.mkdir(parents=True,exist_ok=True)
                shutil.copy2(f,old)
                if soundlib.digest(old)!=actual or soundlib.digest(f)!=actual:raise ValueError('更新时文件发生变化 '+n)
                # A file moved from TemporaryDirectory on Windows can retain its private ACL.
                # Create the replacement beside the target so ordinary library readers can open it.
                part=f.with_name('.'+f.name+'.'+uuid.uuid4().hex+'.part')
                with part.open('xb') as dst, q.open('rb') as src:shutil.copyfileobj(src,dst)
                try:
                    if soundlib.digest(part)!=files[n] or soundlib.digest(f)!=actual:raise ValueError('写入前校验失败 '+n)
                    part.replace(f)
                finally:
                    part.unlink(missing_ok=True)
        if backups.is_dir():print('旧版备份已保存至',backups)
def from_zip(root,path):
    with zipfile.ZipFile(path) as z:
        if len(z.infolist())>3000:raise ValueError('压缩包目录异常')
        entries=[f for f in z.namelist() if f=='pro/index.json' or f.endswith('/pro/index.json')]
        if len(entries)!=1:raise ValueError('请选择沐光 600 条音效包')
        prefix=entries[0][:-len('pro/index.json')]
        def get(n):
            info=z.getinfo(prefix+n)
            if info.file_size>8*1024*1024:raise ValueError('文件大小异常')
            return z.read(info)
        files=manifest(get('pro/index.json'))
        install(root,files,get)
def verify(root):
    pro=root/'pro/index.json'
    files=manifest(pro.read_bytes()) if pro.is_file() else base
    todo=missing(root,files)
    if todo:raise FileNotFoundError('缺少 '+todo[0]+'，用 --fetch 补齐，或指定 --from-dir / --from-zip')
    b=soundlib.load(root)
    count=soundlib.verify(root,b)
    if count!=(600 if pro.is_file() else 62):raise ValueError('数量异常')
    print('通过 ·',count,'条 WAV，48 kHz 双声道，文件、PCM 和同步点已校验')
    return count
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--fetch',action='store_true',help='从音效仓库下载 600 条版')
    mode.add_argument('--from-dir',type=Path,help='从本地 62 条或 600 条目录安装')
    mode.add_argument('--from-zip',type=Path,help='从 600 条压缩包离线安装')
    parser.add_argument('--base-only',action='store_true',help='与 --fetch 或 --from-dir 合用，仅补齐 62 条基础库')
    parser.add_argument('--welcome',action='store_true',help='校验后重新生成欢迎页和五份清单，不指定 --fetch 时无需下载')
    parser.add_argument('--welcome-dir',type=Path,help='在指定目录下生成新版使用指南，默认在当前工作目录的 outputs 下')
    a=parser.parse_args()
    if a.base_only and not (a.fetch or a.from_dir):parser.error('--base-only 搭配 --fetch 或 --from-dir')
    if a.from_dir:
        src=a.from_dir.resolve()
        idx=filename(src,'pro/index.json')
        files=manifest(idx.read_bytes()) if not a.base_only and idx.is_file() else base
        install(target,files,lambda n:filename(src,n).read_bytes())
    elif a.from_zip:from_zip(target,a.from_zip)
    elif a.fetch:
        idx=filename(target,'pro/index.json')
        if a.base_only:
            with tempfile.TemporaryDirectory() as tmp:
                f=Path(tmp)/'sound'
                def get(n):
                    read_url(legacy_url+urllib.parse.quote(n),f,8388608)
                    return f.read_bytes()
                install(target,base,get)
        elif not idx.is_file() or soundlib.digest(idx) in previous.get('pro/index.json',()) or missing(target,manifest(idx.read_bytes()),upgrade=True):
            print('正在下载沐光音效库，约 102 MB。',flush=True)
            with tempfile.TemporaryDirectory() as tmp:
                f=Path(tmp)/'sounds.zip'
                read_url(edition['archive'],f,200*1024*1024)
                from_zip(target,f)
    count=verify(target)
    if (a.from_zip or (a.fetch and not a.base_only)) and count!=600:raise ValueError('扩展包缺失')
    if a.fetch or a.from_zip or a.from_dir or a.welcome or a.welcome_dir:
        import welcome
        welcome.generate(target,a.welcome_dir)
if __name__=='__main__':
    try:
        main()
    except PermissionError as e:
        print('目录读写受限，请检查报错路径。若个人目录不可写，可使用获准的项目目录。不要覆盖原有安装。',file=sys.stderr)
        print('离线安装 https://heymulight.com/mulight-editor/#offline',file=sys.stderr)
        raise SystemExit(str(e))
    except (urllib.error.URLError,TimeoutError,ConnectionError) as e:
        print('无法下载音效包。可用浏览器下载并保留 ZIP，再运行 scripts/bank.py --from-zip "音效包路径"。',file=sys.stderr)
        print(edition['archive'],file=sys.stderr)
        raise SystemExit(str(e))
