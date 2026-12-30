"""Install the offline-600 distribution. No downloads, privilege changes or project writes."""
import argparse
import datetime
import os
from pathlib import Path
import shutil
import subprocess
import sys
import uuid

ROOT = Path(__file__).resolve().parent
NAME = 'muguang-sound'
SOURCE = ROOT/'.agents'/'skills'/NAME


def same(a, b):
    return a.stat().st_size == b.stat().st_size and a.read_bytes() == b.read_bytes()


def inventory(root):
    for f in root.rglob('*'):
        if f.is_symlink() or getattr(f, 'is_junction', lambda: False)():
            raise ValueError('请保留并单独检查链接目录或文件 '+str(f))
        if f.is_file() and '__pycache__' not in f.parts:
            yield f.relative_to(root)


def check_layers(skill):
    import hashlib, json
    manifest=json.loads((skill/'release.json').read_text('utf8'))
    if manifest['version']!='6.1-600-r9':
        raise ValueError('组件版本与安装器不一致。请使用同一份完整包。')
    required={'SKILL.md','scripts/continuity.py','assets/continuity/desk.js','assets/continuity/manual.js',
              'assets/continuity/offline.js','assets/continuity/reconnect.js','assets/continuity/resume.html',
              'scripts/native_layers.py','scripts/render.py','scripts/packdesk.py',
              'scripts/codex_studio.py','scripts/history_panel.py','scripts/visual.py',
              'assets/packaging/hooks.html','assets/packaging/v1.js','assets/packaging/panel.js',
              'assets/packaging/overlay.js','assets/creative/panel.js'}
    required.update({'assets/branding/mulight.ico','scripts/desktop_entry.py'})
    if not required.issubset(manifest['files']):
        raise ValueError('缺少分层剪辑组件清单。')
    for name,digest in manifest['files'].items():
        path=(skill/name).resolve()
        if not path.is_relative_to(skill.resolve()) or not path.is_file():
            raise ValueError('缺少组件 '+name)
        data=path.read_bytes()
        if path.suffix in ('.md','.txt','.html','.js','.css','.json','.jsx','.py','.yaml','.cjs'):
            data=data.replace(b'\r\n',b'\n')
        if hashlib.sha256(data).hexdigest()!=digest:
            raise ValueError('组件损坏或版本不一致 '+name)
    print('沐光 6.1 r9 · 桌面入口、断线恢复与分层剪辑组件校验通过',flush=True)


def check(skill, workspace, welcome=False, *, quiet=False):
    check_layers(skill)
    env = os.environ.copy()
    for key in ('MULIGHT_SOUND_BANK','PYTHONPATH','PYTHONHOME'):
        env.pop(key,None)
    cmd=[sys.executable,'-B','-X','utf8',str(skill/'scripts/bank.py')]
    if welcome:
        cmd.extend(['--welcome-dir',str(workspace/'outputs')])
    result=subprocess.run(cmd,cwd=workspace,env=env,check=True,stdout=subprocess.PIPE,encoding='utf8')
    if not quiet:print(result.stdout.rstrip())
    if '600 条 WAV' not in result.stdout:raise SystemExit('完整包须通过 600 条音效校验，安装中止')


def install_at(target, workspace):
    if target.is_symlink() or getattr(target,'is_junction',lambda:False)():
        raise ValueError('目标为链接，未改动。请使用项目模式。')
    if target.resolve().is_relative_to(SOURCE) or SOURCE.is_relative_to(target.resolve()):
        raise ValueError('请在临时目录解压，勿在原有技能中直接安装。')
    files = list(inventory(SOURCE))
    previous = list(inventory(target)) if target.exists() else []
    if target.exists():
        if not (target/'SKILL.md').is_file():
            raise ValueError('已有同名非技能目录，未改动。')
        if all((target/f).is_file() and same(SOURCE/f,target/f) for f in files):
            return '现有版本完整，已复用'
    target.parent.mkdir(parents=True,exist_ok=True)
    stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S-')+uuid.uuid4().hex[:6]
    stage = target.parent/('.mulight-stage-'+stamp)
    backup = target.parent.parent/'mulight-backups'/stamp/NAME
    for f in previous:
        if f.parts[:2]==('assets','sounds') and (SOURCE/f).is_file() and not same(SOURCE/f,target/f):
            raise ValueError('发现不同的同名本地音效，保留原库。'+str(f))
    shutil.copytree(SOURCE,stage,ignore=shutil.ignore_patterns('__pycache__','*.pyc'))
    for f in previous:
        if not (stage/f).exists():
            (stage/f).parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(target/f,stage/f)
    if not all(same(SOURCE/f,stage/f) for f in files):
        raise OSError('复制校验未通过，原安装未变更')
    old=target.exists()
    if old:
        backup.parent.mkdir(parents=True)
        target.rename(backup)
    try:
        stage.rename(target)
    except Exception:
        if old:backup.rename(target)
        raise
    return '已完整备份旧版本至 '+str(backup)+'，保留额外自定义文件' if old else '新安装'


def main():
    if hasattr(sys.stdout,'reconfigure'):sys.stdout.reconfigure(errors='replace')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workspace',type=Path,default=Path.cwd(),help='输出指南的工作区根目录')
    scope=parser.add_mutually_exclusive_group()
    scope.add_argument('--global',dest='user_only',action='store_true',help='全局安装到当前用户的技能目录，失败时不改装到项目')
    scope.add_argument('--project',action='store_true',help='仅安装到工作区，不访问个人安装目录')
    parser.add_argument('--codex',action='store_true',help='为 Codex 内置浏览器启动本机面板')
    panel=parser.add_mutually_exclusive_group()
    panel.add_argument('--serve',action='store_true',help='在当前持续命令会话中保持本机面板')
    panel.add_argument('--prepare-only',action='store_true',help=argparse.SUPPRESS)
    opts=parser.parse_args()
    if (opts.serve or opts.prepare_only) and not opts.codex:parser.error('此选项需要 --codex')
    workspace=opts.workspace.resolve()
    if sys.version_info < (3,11):parser.error('请用 Python 3.11+，可使用 Codex 自带的 Python')
    if not (SOURCE/'assets/sounds/pro/index.json').is_file():
        parser.error('请使用完整的 offline-600 分支 ZIP，保留 .agents 文件夹。')
    if not workspace.is_dir():parser.error('工作区目录不存在')
    check(SOURCE,workspace,quiet=opts.codex)
    dest=workspace/'.agents'/'skills'/NAME
    targets=[]
    if not opts.project:
        codex=Path(os.environ.get('CODEX_HOME') or Path.home()/'.codex')/'skills'/NAME
        standard=Path.home()/'.agents'/'skills'/NAME
        user=codex if os.environ.get('CODEX_HOME') or codex.exists() else standard
        targets.append(('全局（当前用户）' if opts.user_only else '个人',user))
    if not opts.user_only and (not targets or targets[0][1].resolve()!=dest.resolve()):
        targets.append(('项目',dest))
    for label,path in targets:
        try:
            if path.resolve()==SOURCE and label=='项目':
                state='复用当前完整工作区'
            else:
                state=install_at(path,workspace)
        except (ValueError,OSError) as exc:
            print(label+'目录未替换。',path,exc)
            if isinstance(exc,PermissionError):
                print('请为本次安装申请目标目录的写入权限。未更改系统权限。')
            continue
        check(path,workspace,not opts.codex,quiet=opts.codex)
        break
    else:
        if opts.user_only:
            print('全局安装未完成。未改装到当前项目。请检查以上错误，处理后重试。如只需当前项目，可另选 --project。')
            return 2
        if opts.project:
            print('项目安装未完成。未修改个人技能目录。')
            return 2
        print('个人和项目技能目录均未安装，当前仅可直接读取离线工作区',SOURCE/'SKILL.md')
        check(SOURCE,workspace,True)
        return 2
    if os.name=='nt':
        try:
            subprocess.run([sys.executable,'-I','-B','-X','utf8',str(path/'scripts/desktop_entry.py'),'--install',str(workspace)],
                           cwd=path,check=True,timeout=35)
        except (OSError,subprocess.SubprocessError):
            print('DESKTOP_SKIPPED 未能创建桌面快捷方式。可在工作区 outputs 里双击「打开沐光剪辑台.cmd」。',flush=True)
    if opts.prepare_only or opts.serve:
        print(label+'版',path,state,flush=True)
        if opts.prepare_only:return 0
    if opts.codex:
        env=os.environ.copy()
        for k in ('MULIGHT_SOUND_BANK','PYTHONPATH','PYTHONHOME'):env.pop(k,None)
        result=subprocess.run([sys.executable,'-B','-X','utf8',str(path/'scripts/codex_studio.py'),'--serve' if opts.serve else '--start','--installed','--workspace',str(workspace)],env=env,cwd=workspace)
        if result.returncode:
            print(label+'版',path,state)
            print('Skill 已就位，但本机面板未启动。请检查上方错误。')
            return result.returncode
    if not opts.serve:print(label+'版',path,state)
    if opts.codex:
        print('在 Codex 内置浏览器打开 CODEX_PANEL。回复从本机链接开始，保留七项任务和五份清单的链接。')
    return 0


if __name__=='__main__':
    raise SystemExit(main())
