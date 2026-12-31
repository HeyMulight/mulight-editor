"""Install the offline-600 distribution. No downloads. Editor preference is opt-in."""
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
EDITOR = 'mulight-video-editing'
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
    if manifest['version']!='6.1-600-r14':
        raise ValueError('组件版本与安装器不一致。请使用同一份完整包。')
    required={'SKILL.md','scripts/continuity.py','assets/continuity/desk.js','assets/continuity/manual.js',
              'assets/continuity/offline.js','assets/continuity/reconnect.js','assets/continuity/resume.html',
              'scripts/native_layers.py','scripts/render.py','scripts/packdesk.py',
              'scripts/codex_studio.py','scripts/history_panel.py','scripts/visual.py',
              'assets/packaging/hooks.html','assets/packaging/v1.js','assets/packaging/panel.js',
              'assets/packaging/overlay.js','assets/creative/panel.js'}
    required.update({'scripts/firstcut.py','assets/firstcut.html','assets/branding/mulight.ico','scripts/desktop_entry.py'})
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
    entry=skill.parent/EDITOR
    tracked=manifest.get('editor',{})
    if set(tracked)!={'SKILL.md','agents/openai.yaml'} or entry.resolve()!=entry:
        raise ValueError('视频剪辑入口不完整')
    for name,digest in tracked.items():
        file=entry/name
        if file.resolve()!=file or not file.is_file() or hashlib.sha256(file.read_bytes().replace(b'\r\n',b'\n')).hexdigest()!=digest:
            raise ValueError('视频剪辑入口校验失败 '+name)
    print('沐光 6.1 r14 · 桌面入口、断线恢复与分层剪辑组件校验通过',flush=True)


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


START=b'<!-- HeyMulight video editing v1 -->'
END=b'<!-- /HeyMulight video editing v1 -->'
PREFERENCE='用户要求实际剪视频、剪片、视频返修或文案成片时，默认使用 $mulight-video-editing 并读取该技能。只说“帮我剪个视频”也先打开当前工作区可见的制作监看，无素材时显示等待素材，再请用户发素材。开剪前确认本工程可见。明确不要监看、指定其他工具时遵循用户选择。仅咨询、转码、总结视频或管理草稿时跳过。'

def preference(folder,enable):
    """Preserve local instructions byte-for-byte outside our opt-in block."""
    path=folder/'AGENTS.md'
    override=folder/'AGENTS.override.md'
    if folder.resolve()!=folder or path.resolve()!=path or path.is_symlink():
        raise ValueError('指令路径为链接，未更改')
    if enable and override.exists() and override.stat().st_size:
        raise ValueError('已有 AGENTS.override.md，请在自己的有效指令中选择剪辑技能')
    if path.exists() and (not path.is_file() or path.stat().st_size>1048576):
        raise ValueError('无法安全合并 AGENTS.md')
    old=path.read_bytes() if path.is_file() else None
    data=old or b''
    if b'\x00' in data:raise ValueError('指令文件编码不兼容')
    data.decode('utf-8-sig')
    nl=b'\r\n' if b'\r\n' in data else b'\n'
    block=nl.join((START,PREFERENCE.encode(),END,b''))
    if START in data or END in data:
        if data.count(START)!=1 or data.count(END)!=1 or block not in data:
            raise ValueError('已有偏好区段经过修改，请手动核对')
        if enable:return path
        data=data.replace(block,b'',1)
    elif not enable:return path
    else:
        data+=(nl*2 if data else b'')+block
        if len(data)>32768:raise ValueError('指令文件偏长，请手动合并')
    folder.mkdir(parents=True,exist_ok=True)
    if old is None:
        with path.open('xb') as out:out.write(data)
    else:
        save=folder/('AGENTS.md.mulight-'+uuid.uuid4().hex[:10]+'.bak')
        with save.open('xb') as out:out.write(old)
        tmp=save.with_suffix('.tmp')
        with tmp.open('xb') as out:out.write(data)
        if path.resolve()!=path or path.read_bytes()!=old:
            raise OSError('指令文件发生变化，未覆盖')
        os.replace(tmp,path)
    return path

def install_at(target,workspace):
    parent=target.parent
    if parent.resolve()!=parent:raise ValueError('目标目录为链接，保留原安装')
    stamp=datetime.datetime.now().strftime('%Y%m%d-%H%M%S-')+uuid.uuid4().hex[:8]
    backup=parent.parent/'mulight-backups'/stamp
    if backup.resolve()!=backup:raise ValueError('备份路径为链接')
    pending=[]
    for source in [SOURCE,SOURCE.parent/EDITOR]:
        dest=parent/source.name
        if source==dest and source.parent==parent:continue
        if dest.resolve()!=dest or dest.is_symlink() or dest.is_relative_to(source) or source.is_relative_to(dest):
            raise ValueError('目标重叠或为链接，未替换')
        files=list(inventory(source))
        previous=list(inventory(dest)) if dest.exists() else []
        if dest.exists():
            doc=dest/'SKILL.md'
            if not doc.is_file() or ('name: '+source.name) not in doc.read_text('utf-8-sig').splitlines()[:8]:
                raise ValueError('保留同名非沐光目录 '+str(dest))
            if source.name==EDITOR and 'muguang-sound' not in doc.read_text('utf8'):
                raise ValueError('保留同名自定义技能 '+str(dest))
            if all((dest/f).is_file() and same(source/f,dest/f) for f in files):continue
        for f in previous:
            if f.parts[:2]==('assets','sounds') and (source/f).is_file() and not same(source/f,dest/f):
                raise ValueError('本地同名音效内容不同，保留原库 '+str(f))
        pending.append((source,dest,files,previous))
    if not pending:return '现有版本完整，已复用'
    parent.mkdir(parents=True,exist_ok=True)
    import tempfile
    with tempfile.TemporaryDirectory(dir=parent,prefix='.mulight-stage-') as temp:
        for source,dest,files,previous in pending:
            stage=Path(temp)/dest.name
            shutil.copytree(source,stage,ignore=shutil.ignore_patterns('__pycache__','*.pyc'))
            for f in previous:
                if not (stage/f).exists():
                    (stage/f).parent.mkdir(parents=True,exist_ok=True)
                    shutil.copy2(dest/f,stage/f)
            if not all(same(source/f,stage/f) for f in files):
                raise OSError('复制校验失败，未替换')
        moved=[];saved=[]
        try:
            for _,dest,_,_ in pending:
                if dest.exists():
                    backup.mkdir(parents=True,exist_ok=True)
                    dest.rename(backup/dest.name)
                    saved.append(dest)
                (Path(temp)/dest.name).rename(dest)
                moved.append(dest)
            check_layers(target)
        except BaseException:
            for dest in reversed(moved):dest.rename(Path(temp)/dest.name)
            for dest in saved:(backup/dest.name).rename(dest)
            raise
    return '已备份旧版本至 '+str(backup)+'，保留额外自定义文件' if saved else '新安装'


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
    pref=parser.add_mutually_exclusive_group()
    pref.add_argument('--default-editor',dest='default',action='store_true',help='在对应范围的 AGENTS.md 中添加默认剪辑偏好')
    pref.add_argument('--clear-default-editor',dest='default',action='store_false',help='只移除未更改的沐光偏好区段')
    parser.set_defaults(default=None)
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
        if opts.default is not None:
            folder=workspace if label=='项目' else Path(os.environ.get('CODEX_HOME') or Path.home()/'.codex').absolute()
            try:
                file=preference(folder,opts.default)
                print('EDITOR_DEFAULT' if opts.default else 'EDITOR_DEFAULT_REMOVED',file,flush=True)
            except (ValueError,OSError) as exc:
                print('EDITOR_PREFERENCE_SKIPPED 安装成功，偏好未更改。',exc,flush=True)
        else:print('EDITOR_PREFERENCE_UNCHANGED 保留当前默认剪辑偏好。',flush=True)
        print('EDITOR_ENTRY_OK mulight-video-editing + muguang-sound。请新开对话，只说「帮我剪个视频」，确认制作监看显示等待素材。',flush=True)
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
        print('在 Codex 内置浏览器打开 CODEX_PANEL。回复从本机链接开始，给出新手试剪链接、四种风格、七项任务和五份清单的链接。')
    return 0


if __name__=='__main__':
    raise SystemExit(main())
