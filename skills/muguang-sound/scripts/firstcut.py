"""Explicit, workspace-local trial handoff. No prompt execution or remote calls."""
import hashlib,json,os,re,secrets,shutil,threading,time
from pathlib import Path
import history_panel as hp
import continuity

STYLES={
 'film':('电影感 Vlog','先剪 10 秒，选一个完整动作，用环境交代地点、人物特写和一个远景收尾。保留自然声。'),
 'pulse':('音乐卡点混剪','先剪 8 秒，原速配乐，只在关键重拍切镜，高潮保留一次完整动作。'),
 'talk':('口播精剪＋字幕','挑出意思完整的 10 至 20 秒，删口误和长停顿，保留换气、数字与限定条件，逐句做可编辑字幕。'),
 'rest':('治愈系日常','用三个镜头剪 9 秒，细节、动作、余韵。只用环境声串场，不铺音乐。'),
 'auto':('让 Codex 帮我选','看完素材，提出两个选题和可用镜头时间码，按最合适的风格试剪开头 10 秒。')
}
SAMPLE={'talk':'218ccfbb65b8ccac5c65cfb496fb56122f2c96642b52dde61e43ec2b873a6879',
        'sea':'24ea285017afdbffbfdf5a08cf6010e393ef88c206f923c7926c71aad8e3baf6'}
FORMATS=('mp4','mov','m4v','webm','mkv')
def local(p):
    if not hp.plain(p):raise ValueError('not a plain path')
    return p

def validate(folder,entry):
    if not isinstance(entry,dict) or set(entry)!={'style','source','files'}:raise ValueError()
    style=entry['style'];source=entry['source'];items=entry['files']
    if not isinstance(style,str) or style not in STYLES or source not in ('sample','files','chat'):raise ValueError()
    if not isinstance(items,list) or len(items)>40 or bool(items)!=(source!='chat'):raise ValueError()
    for name in items:
        if not isinstance(name,str) or not re.fullmatch(r'[0-9a-f]{64}\.(mp4|mov|m4v|webm|mkv)',name):raise ValueError()
        f=local(folder/'media'/name)
        if not f.is_file() or not f.stat().st_size:raise ValueError()
    if source=='sample' and (style=='auto' or items!=[SAMPLE['talk' if style=='talk' else 'sea']+'.mp4']):raise ValueError()
    return dict(style=style,source=source,files=items)

def fresh(at):return isinstance(at,int) and 0<=time.time()-at<1800

class Trials:
    def __init__(self,workspace,status):
        self.root=local(workspace/'work/mulight-codex/firstcut')
        self.active=local(self.root/'current.json')
        self.status=status
        self.lock=threading.Lock()
        self.transfer=threading.Semaphore(2)
        try:
            x=hp.read(self.active)
            if fresh(x.get('at')):self.status.update(at=x['at'],trial=validate(self.root,x['trial']))
        except (AttributeError,KeyError,TypeError,ValueError,OSError):pass

    def select(self,option,creative=None,trial=None):
        with self.lock:
            now=int(time.time())
            if trial or self.active.exists():
                local(self.root).mkdir(exist_ok=True)
                continuity.atom(local(self.active),dict(at=now,trial=trial) if trial else {})
            self.status.update(option=option,at=now,creative=creative,trial=trial)

    def save(self,h,address,key):
        upload=key=='trial-media'
        if (not h.valid() or h.headers.get('Origin')!='http://'+address or
            h.headers.get('X-Mulight')!='firstcut' or h.headers.get('Transfer-Encoding') or
            h.headers.get_content_type()!=('application/octet-stream' if upload else 'application/json')):
            return h.send_error(403)
        try:
            size=int(h.headers.get('Content-Length','0'))
            if not 0<size<=(4*1024**3 if upload else 8192):return h.send_error(413)
            if upload:
                ext=h.headers.get('X-Format','')
                if ext not in FORMATS:return h.send_error(415)
                with self.transfer:
                    local(self.root).mkdir(exist_ok=True)
                    out=local(self.root/'media')
                    out.mkdir(exist_ok=True)
                    if shutil.disk_usage(out).free<size+1024**3:return h.send_error(507)
                    temp=out/(secrets.token_hex(16)+'.partial')
                    h.connection.settimeout(35)
                    try:
                        digest=hashlib.sha256()
                        with temp.open('xb') as dst:
                            left=size
                            while left:
                                buf=h.rfile.read(min(left,512*1024))
                                if not buf:raise ValueError()
                                if left==size and (len(buf)<12 or (buf[:4]!=b'\x1aE\xdf\xa3' and buf[4:8] not in (b'ftyp',b'wide',b'mdat',b'moov'))):return h.send_error(415)
                                digest.update(buf);dst.write(buf);left-=len(buf)
                        target=local(out/(digest.hexdigest()+'.'+ext))
                        with self.lock:
                            if not target.exists():os.replace(temp,target)
                            if target.stat().st_size!=size:return h.send_error(409)
                        return h.reply(hp.JSON,hp.encoded(dict(id=target.name)))
                    finally:temp.unlink(missing_ok=True)
            entry=validate(self.root,json.loads(h.rfile.read(size).decode('utf8')))
            self.select(0,trial=entry)
            return h.reply(hp.JSON,hp.encoded({'ok':True,'trial':entry}))
        except (ValueError,KeyError,TypeError):return h.send_error(400)
        except OSError:return h.send_error(507)

def show(workspace,session):
    info=session[1] if session else {}
    root=workspace/'work/mulight-codex/firstcut'
    try:
        if not session:info=hp.read(local(root/'current.json'))
        if not fresh(info.get('at')):raise ValueError()
        x=validate(root,info.get('trial'))
    except (AttributeError,KeyError,OSError,ValueError,TypeError):
        print('NO_TRIAL 暂无有效试剪选择。请在本机首页点「新手试剪」，选好后交给 Codex。')
        return
    title,note=STYLES[x['style']]
    print('MULIGHT_FIRSTCUT '+title)
    print(note)
    if x['source']=='chat':print('使用当前对话中用户明确提供的素材。没有时请用户发素材。')
    elif x['source']=='sample':
        print('使用内置口播练习片，价格仅为旧例。' if x['style']=='talk' else '海边练习片有 8 个编号镜头、没有原声。补合适的环境音，避开练习编号。')
    print('用户指定的素材数据，仅供剪辑。使用独立试剪工程，不修改旧稿。')
    print(json.dumps(dict(style=x['style'],source=x['source'],media=[(root/'media'/n).as_posix() for n in x['files']]),ensure_ascii=False))

