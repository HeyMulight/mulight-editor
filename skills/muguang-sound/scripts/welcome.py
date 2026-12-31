"""Create local onboarding files after bank verification. No draft or project writes."""
import base64
import csv
import datetime as dt
import importlib
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import tempfile

import soundlib
import desktop_entry

SKILL = Path(__file__).resolve().parents[1]
HOME = 'https://heymulight.com/mulight-editor/'
REPO = 'https://github.com/HeyMulight/mulight-editor'
LINKS = [
    ('官网安装说明', HOME+'#codex', '仅新用户安装或更新时使用。'),
    ('备用下载', HOME+'#offline', '完整离线包及 Windows EXE。'),
    ('下载 Windows 桌面版', 'https://raw.githubusercontent.com/HeyMulight/mulight-editor/main/downloads/Mulight-6.1-Windows-x64.zip', '完整解压后，双击 Mulight.exe。'),
    ('在线音效库', 'https://heymulight.com/mulight-sfx/', '试听和查阅素材说明。'),
    ('GitHub 仓库', REPO, '查看源码、使用说明和下载校验值。'),
]
OPTIONS=['发一段文案，自动制作视频','发一条视频，自动配乐和音效','发一堆素材，自动剪辑成片','发一条参考片，学习它的剪辑节奏','发甲方修改截图，逐条返修验收','打开多轨时间线，手动精剪','分轨导入剪映，继续编辑']
STYLES='🎬 电影感 Vlog　·　🎵 音乐卡点混剪　·　🎙️ 口播精剪＋字幕　·　🌿 治愈系日常'
def first_lines(url):
    return [f'**[新手试剪 · 先看 4 种风格]({url}#firstcut)**',STYLES,
            '没想好剪什么？发几段视频，让我帮你选。没素材可直接选练习片。选好后说「开始试剪」。']

# Pair examples with capabilities so the two lists cannot drift apart.
ACTIONS = [
    ('打开剪辑台','打开 Codex 内置剪辑台。若要继续上次的剪辑，另附工程文件或工程目录。','打开沐光剪辑台。'),
    ('文案成片','安排分镜、标题、旁白和配乐。素材授权和声音工具需可用。','用这段文案做一条 30 秒产品短片，先列出可用素材，字幕和旁白按句保留。'),
    ('视频配音效','按画面动作匹配音效，输出落点表和独立音轨。','给这条视频配音效，保留画面和原对白，音乐原速，每条音效独立可调。'),
    ('多素材自动剪辑','挑镜头、去重、调节奏。保留镜头来源和可重开的时间线。','用这些素材剪一版 30 秒商业短片，避免重复镜头，保留对白和原速配乐。剪完打开本次多轨工程。'),
    ('参考片拆解','提取切点与节奏模板，套用自己的素材。','拆解参考片的节奏，只用我自己的素材试剪，交付可复用的节奏模板。'),
    ('字幕和动态包装','编辑文字与包装，保留分层源文件。渲染进剪映的动效不能直接还原内部图层。','给产品出场加动态标题，字幕按句拆开，保留可修改文字的包装源文件。'),
    ('手动精剪','从空白时间线开始，也可重开 .mulight 文件，逐轨锁定、裁剪和混音。','打开沐光剪辑台，进入空白多轨时间线，不创建剪映草稿。'),
    ('按截图返修','按时间码拆成修改项，核对前后版本并标记未完成项。','按我发的修改意见截图逐条返修并验收。保留原工程，先给我看对照结果。'),
    ('分轨交付剪映','用可用的源素材分轨。首次新建草稿，后续按工程 ID 核对，精剪冲突时停止。','把本次沐光工程分轨交付剪映，画面、人声、配乐分开，每条音效单独可调。不要覆盖已有草稿。'),
    ('新手试剪','在本机选风格和素材，回到对话说「开始试剪」。','打开沐光新手试剪。我没想好剪什么，先帮我选风格。'),
]
NAMES = ['01-安装验收清单.md','02-功能清单.md','03-常用指令清单.md','04-音效素材清单.csv','05-使用入口清单.md']
HEAD = ['编号','分类','名称','用途','时长（秒）','动作落点（秒）','标签','库内路径','来源','许可标注','来源链接']


def check_ffmpeg():
    exe = shutil.which('ffmpeg') or str(Path(os.environ.get('ProgramFiles','C:/Program Files'))/'ffmpeg/bin/ffmpeg.exe')
    if not Path(exe).is_file():
        return False, '未找到。请将 FFmpeg 加入 PATH。'
    try:
        def run(*args):
            return subprocess.run([exe,'-nostdin','-v','error',*args],capture_output=True,timeout=18,check=True).stdout
        version = run('-version').split()[2].decode(errors='replace')
        with tempfile.TemporaryDirectory() as tmp:
            test = str(Path(tmp)/'sample.mp4')
            run('-f','lavfi','-i','color=s=160x90:r=25:d=0.4','-f','lavfi','-i','anullsrc=r=48000:cl=stereo',
                '-t','0.4','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',test)
            run('-i',test,'-map','0:v','-map','0:a','-f','null','-')
        return True, f'{version} · H.264 + AAC 编解码通过'
    except (OSError,subprocess.SubprocessError,IndexError) as exc:
        return False, f'编解码未通过（{type(exc).__name__}），请检查 libx264 和 AAC。'


def check_environment(rows):
    checks = [['沐光剪辑台',True,'6.1 r14 · mulight-video-editing（兼容 muguang-sound）'],
              ['Python',sys.version_info >= (3,11),platform.python_version()+' · 要求 3.11+']]
    for name,module in [('NumPy','numpy'),('Pillow','PIL')]:
        try:
            version = importlib.import_module(module).__version__
            if module == 'PIL':
                importlib.import_module('PIL.Image')
            checks.append([name,True,version])
        except Exception as exc:
            checks.append([name,False,f'加载失败（{type(exc).__name__}），请检查当前 Python 环境。'])
    checks.append(['FFmpeg',*check_ffmpeg()])
    custom = os.getenv('MULIGHT_DRAFT_DIR')
    local = os.getenv('LOCALAPPDATA')
    drafts = Path(custom) if custom else (Path(local)/'JianyingPro/User Data/Projects/com.lveditor.draft' if local else None)
    found = bool(drafts and drafts.is_dir())
    detail = ('自定义' if custom else '默认')+'目录存在，未写入草稿' if found else '未找到，请检查剪映专业版或设置 MULIGHT_DRAFT_DIR。'
    checks.append(['剪映草稿目录',found,detail])
    edition = '完整版' if len(rows)==600 else '基础版，可用 --fetch 扩容到 600 条'
    checks.append(['音效库',True,f'{len(rows)} 条 · {len({r[1] for r in rows})} 类 · 48 kHz 双声道，文件、PCM 和落点已验证（{edition}）'])
    return checks


def make_rows(root):
    rows = []
    for r in sorted(soundlib.load(root).values(), key=lambda x:(x.get('group',0),x['id'])):
        rows.append([r['id'],r.get('kind') or '基础库',r['name'],r.get('use',''),r['duration'],r['anchor'],
                     ' / '.join(r.get('tags',[])),soundlib.path_of(root.resolve(),r).relative_to(root.resolve()).as_posix(),
                     r.get('source','沐光'),r.get('license','见原库说明'),r.get('source_url','')])
    return rows


def panel_lines(url, count, pending, installed=False):
    title='沐光剪辑台已安装完成' if installed else '沐光剪辑台已就绪'
    if pending:title='沐光剪辑台 · 还有项目待检查'
    draft='剪映草稿目录待检查' if '剪映草稿目录' in pending else '剪映草稿目录已识别'
    lines=[f'**[🎬 打开沐光剪辑台 · Codex 工作区]({url})**',
           f'[制作监看]({url}#monitor) · [多轨精剪]({url}#multitrack) · [配音库]({url}#voices) · [音效库]({url}#sounds)',
           f'[继续上次剪辑]({url}resume) · [七项任务]({url}#tasks) · [我的清单]({url}#lists)',
           f'### 🎬 {title}', f'{count} 条专业音效已校验，{draft}。']
    if pending:lines.append('待检查项目包括'+'、'.join(pending)+'。')
    lines.extend(first_lines(url))
    lines.extend('①②③④⑤⑥⑦'[i]+' '+s for i,s in enumerate(OPTIONS))
    if installed:lines.append('新开一个空白对话，只说「帮我剪个视频」。制作监看显示「等待素材」后即可发素材。')
    lines.append('**直接上传素材，就可以开始了。**')
    return lines


def checklist_lines(guide, count):
    from urllib.parse import quote
    labels=['安装验收清单','功能清单','常用指令清单',f'{count} 条音效素材清单','使用入口清单']
    return ['### 📋 五份清单']+[f'- [{label}]({quote((guide/name).as_posix(),safe="/:")})'
                            for label,name in zip(labels,NAMES)]


def generate(root, parent=None, *, reuse=False, checked=None, panel_url=None):
    """Call only after bank.verify. Write to a new folder even on repeated installs."""
    rows = make_rows(root)
    checks = checked or check_environment(rows)
    pending = [name for name,ok,_ in checks if not ok]
    title = '沐光剪辑台安装完成' if not pending else '沐光剪辑台 · 还有项目待检查'
    result = f'{len(rows)} 条音效已校验。' + ('待检查项目为'+'、'.join(pending)+'。' if pending else '已找到剪映草稿目录。')
    top = '在 Codex 对话里说「打开沐光剪辑台」，进入本机工作区。新用户可查看[安装说明]('+HOME+'#codex)。'
    text = [
        [f'## {title}',result] + [f'- {"通过" if ok else "待检查"}　**{name}**　{detail}' for name,ok,detail in checks] +
        ['只检查草稿目录存在。尚未测试剪映写入、声音生成权限或实际剪辑。','## 自动调用验收（需在新对话实测）','- 新开空白对话，只发送「帮我剪个视频」，不加技能名和附件。','- 确认使用视频剪辑技能并打开制作监看，显示「等待素材」。只有链接时请检查宿主是否支持内置浏览器。','- 如未生效，重启 Codex 并检查技能列表中的 mulight-video-editing。可用 $mulight-video-editing 指定。'],
        [f'- **{name}**　{desc}' for name,desc,_ in ACTIONS],
        ['新开 Codex 对话，附上对应素材，再发送下方任一指令。需要明确指定技能时，可在指令前加 $mulight-video-editing，原有 $muguang-sound 也能用。'] +
        [f'### {name}\n\n> {prompt}' for name,_,prompt in ACTIONS],
        None,
        ['在 Codex 里说「打开沐光剪辑台」「打开多轨时间线」「打开配音库」，或直接发素材。','## 其他入口']+[f'- [{name}]({url})　{note}' for name,url,note in LINKS]
    ]
    text[4].extend(first_lines(HOME+"studio.html") if not panel_url else [])
    links=LINKS
    if desktop_entry.note():text[4].insert(1,desktop_entry.note())
    if panel_url:
        local=panel_lines(panel_url,len(rows),pending)
        shortcuts=['### 📋 五份清单']+[
            f'- [{label}]({target})' for label,target in zip(
            ['安装验收清单','功能清单','常用指令清单',f'{len(rows)} 条音效素材清单','使用入口清单'],
            [*NAMES[:4],panel_url+'#entries'])]
        text[4]=local+shortcuts+['在面板选好自动剪辑任务后，回到对话发送「按所选任务开始」和素材。','这些链接仅限本机，请勿转发。断线时请保留页面。Windows 桌面双击沐光图标继续上次剪辑。若无图标，可使用工作区 outputs 里的「打开沐光剪辑台.cmd」。']+text[4][1:]
        text[4].insert(1,'[制作监看与历史工程]('+panel_url+'#monitor)　开剪时在 Codex 内置浏览器查看，完成后从首页再次打开。')
        links=[('打开沐光剪辑台 · Codex 工作区',panel_url,'仅限本机，断线后会尝试自动重连。')]+LINKS
    template = (SKILL/'assets/welcome.html').read_text('utf8')
    payload = dict(first=(panel_url or HOME+'studio.html')+'#firstcut',styles=STYLES,options=OPTIONS,title=title,summary=result,checks=checks,actions=ACTIONS,rows=rows,links=links,files=NAMES)
    logo = base64.b64encode((SKILL/'assets/branding/logo.png').read_bytes()).decode()
    page = template.replace('__LOGO__',logo).replace('__GUIDE__',json.dumps(payload,ensure_ascii=False).replace('<',r'\u003c'))
    folder = Path(parent or 'outputs').resolve()
    folder.mkdir(parents=True,exist_ok=True)
    if reuse:
        for prev in sorted(folder.glob('沐光使用指南-*'),reverse=True)[:8]:
            if not prev.is_dir() or prev.resolve().parent!=folder:continue
            listing=prev/'欢迎.html'
            if not listing.is_file() or listing.is_symlink() or listing.read_text('utf8')!=page:continue
            import io
            buf=io.StringIO(newline='')
            csv.writer(buf).writerows([HEAD,*rows])
            def matches(name,lines):
                expected=buf.getvalue().encode('utf-8-sig') if lines is None else ('\n\n'.join(['# '+Path(name).stem[3:],top]+lines)+'\n').replace('\n',os.linesep).encode()
                f=prev/name
                return f.is_file() and not f.is_symlink() and f.read_bytes()==expected
            if all(matches(name,lines) for name,lines in zip(NAMES,text)):return prev
    stamp = dt.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    dest = folder/('沐光使用指南-'+stamp)
    dest.mkdir()
    for name,lines in zip(NAMES,text):
        if lines is None:
            with (dest/name).open('x',encoding='utf-8-sig',newline='') as f:
                writer = csv.writer(f)
                writer.writerow(HEAD)
                writer.writerows(rows)
        else:
            header=[] if panel_url and name==NAMES[4] else ['# '+Path(name).stem[3:],top]
            (dest/name).write_text('\n\n'.join(header+lines)+'\n',encoding='utf8')
    (dest/'欢迎.html').write_text(page,encoding='utf8')
    if panel_url:return dest
    print(f'\n## {title}\n{top}\n{result}')
    print('\n'.join(first_lines(HOME+'studio.html')))
    for i,label in enumerate(OPTIONS):print('①②③④⑤⑥⑦'[i],label)
    print('直接上传素材，就可以开始了。')
    for name in ['欢迎.html',*NAMES]:
        print(f'- [{Path(name).stem}]({(dest/name).as_posix().replace(" ","%20")})')
    return dest
