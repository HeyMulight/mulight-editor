"""Multi-field catalogue and auditable cue lookup for MuLight SFX. Standard library only."""
from pathlib import Path
import argparse,hashlib,json,os,re,wave,math
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def path_of(root,x):
    p=(root/x.get('file',f"{x['id']:02d}.wav")).resolve()
    if not p.is_relative_to(root.resolve()) or p.suffix.lower()!='.wav':
        raise ValueError('音效路径越界')
    return p
def load(root):
    bank={s['id']:s for s in json.loads((root/'index.json').read_text('utf8'))}
    catalog=root/'pro/index.json'
    if not catalog.is_file():return bank
    extras=json.loads(catalog.read_text('utf8'))
    used=set()
    for x in extras:
        i=x['id']
        if type(i)!=int or i in used or (i not in bank and i<1001):raise ValueError('音效编号冲突 '+str(i))
        used.add(i)
        p=path_of(root,x)
        if i in bank:
            if p!=path_of(root,bank[i]) or abs(x['duration']-bank[i]['duration'])>.0001 or any(x[k]!=bank[i][k] for k in ['name','anchor']):raise ValueError('基础库版本不一致 '+str(i))
        elif not p.is_relative_to((root/'pro').resolve()):raise ValueError('扩展音效路径异常')
        if not 0<=x['anchor']<x['duration']:raise ValueError('同步点超出范围')
        bank[i]=x
    return bank
def verify(root,bank):
    pcm=set()
    for i,x in bank.items():
        f=path_of(root,x)
        if 'sha256' in x and digest(f)!=x['sha256']:raise ValueError('音效校验失败 '+str(i))
        with wave.open(str(f)) as w:
            n=w.getnframes()
            if (w.getframerate(),w.getnchannels(),w.getsampwidth())!=(48000,2,2) or not 0<=round(x['anchor']*48000)<n or abs(n/48000-x['duration'])>.001:raise ValueError('音频格式或同步点错误 '+str(i))
            b=w.readframes(n)
            code=hashlib.sha256(b).hexdigest()
            if len(b)!=n*4 or code in pcm or not any(b) or code!=x.get('pcm_sha256',code):raise ValueError('静音、损坏或重复 '+str(i))
            pcm.add(code)
    return len(pcm)
def terms(x):
    return ' '.join(str(x.get(k,'')) for k in ('id','name','use','kind','role','category','subcategory','catid','layer','family','license','source','source_name','keywords','tags','event')).lower()
def search(bank,q,max_sec=999):
    words=q.casefold().split()
    def score(x):
        t=terms(x)
        return sum(100*(str(x['id'])==a)+30*(a==x.get('catid','').lower())+20*(a in x['name'].lower())+10*(a in x['use'].lower())+5*(a in x.get('keywords',[])) for a in words)
    return sorted((i for i,x in bank.items() if x['duration']<=max_sec and all(a in terms(x) for a in words)),key=lambda i:(-score(bank[i]),i))
def text_ids(bank,line,prior=()):
    matches=[]
    for i,x in bank.items():
        if x['duration']>2 or x.get('layer')=='持续底声':continue
        w=max((len(k) for k in x.get('keywords',[]) if len(k)>=3 and k in line),default=0)
        if w:
            matches.append((-w,i in prior,'轻柔' not in x['name'],i))
    return [v[-1] for v in sorted(matches)]
def pick(bank,fallback,event,style,idx,at,remain):
    # Prefer a new family per event before using a sibling take, keep the old bank as fallback.
    pool=[x for i,x in bank.items() if i>=1001 and event in x.get('event',[]) and x['anchor']<=at and x['duration']-x['anchor']<=remain+0.05]
    if not pool:return fallback[idx%len(fallback)]
    def priority(x):
        n=x['name']
        pref={'quiet':'轻柔 细微 轻量 轻型 慢','normal':'适中 中速 扎实 轻量','impact':'强劲 快 重型 重量 深沉'}[style].split()
        return (-sum(w in n for w in pref),abs(x['duration']-.38),x['id'])
    pool.sort(key=priority)
    first={};more=[]
    for x in pool:
        fam=x['family_id']
        if fam in first:more.append(x['id'])
        else:first[fam]=x['id']
    sequence=list(first.values())+fallback+more
    return sequence[idx%len(sequence)]
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('query',nargs='?',default='')
    p.add_argument('--max-sec',type=float,default=999)
    p.add_argument('--limit',type=int,default=10)
    p.add_argument('--at',type=float,help='将选定的音效同步点放在画面指定秒数')
    p.add_argument('--check',action='store_true')
    p.add_argument('--bank',type=Path,default=Path(os.environ.get('MULIGHT_SOUND_BANK',str(Path(__file__).resolve().parents[1]/'assets/sounds'))))
    a=p.parse_args()
    b=load(a.bank)
    if a.check:print('通过 ·',verify(a.bank,b),'条 WAV · 48 kHz / 16 bit / 立体声 · PCM 唯一')
    if a.query or not a.check:
        ids=search(b,a.query,a.max_sec)
        if a.at is not None and (not math.isfinite(a.at) or a.at<0):p.error('请输入合理的同步时间')
        for i in ids[:a.limit]:
            x=b[i]
            print(i,x['name'],x.get('catid',''),x['use'],'%.3f s'%x['duration'],'同步点 %.3f s'%x['anchor'],x.get('anchor_type',''),x.get('source',''))
            if a.at is not None:
                print(json.dumps([dict(sfx=i,at=a.at,db=x.get('db',-19),why=x['use'])],ensure_ascii=False))
                if a.at<x['anchor']:print('注意，片头容纳不下全部前奏')
