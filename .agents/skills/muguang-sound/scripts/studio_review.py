"""Offline screening of delivered media. Hints are not aesthetic or semantic approval."""
import argparse, html, json, math, os, re, struct, subprocess, sys
from fractions import Fraction
from pathlib import Path
import numpy as np

HOME=Path(__file__).resolve().parents[1]/'assets'/'creative'
CASES={c['id']:c for c in json.loads((HOME/'cases.json').read_text('utf8'))}
W,H=64,36
RATE=12000
def run(*args):
    proc=subprocess.run([str(a) for a in args],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    if proc.returncode:
        raise ValueError(proc.stderr.decode('utf8','replace')[-400:] or '无法解码媒体')
    return proc
def intro(p):
    return ['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-xerror','-threads','4',
            '-protocol_whitelist','file,pipe','-i',p.resolve(strict=True)]
def probe(p):
    meta=json.loads(run('ffprobe','-v','error','-protocol_whitelist','file,pipe','-of','json',
                        '-show_streams','-show_format',p.resolve(strict=True)).stdout)
    vs=next((x for x in meta['streams'] if x['codec_type']=='video' and not x.get('disposition',{}).get('attached_pic')),None)
    sound=next((x for x in meta['streams'] if x['codec_type']=='audio'),{})
    d=float(meta['format'].get('duration',0))
    if not (0<d<=900):raise ValueError('请提供时长明确且不超过 15 分钟的单段媒体')
    rate=float(Fraction(vs['avg_frame_rate'])) if vs else 0
    if vs and not 1<=rate<=120:raise ValueError('视频帧率异常')
    return vs,sound,rate,d
def pictures(path):
    buf=run(*intro(path),'-an','-map','0:V:0','-vf',f'scale={W}:{H}:flags=area','-fps_mode','passthrough',
            '-frames:v','72001','-pix_fmt','gray','-f','rawvideo','pipe:1').stdout
    frames=np.frombuffer(buf,'u1').reshape(-1,W*H)
    if len(frames)>72000 or len(frames)<2:raise ValueError('请分段检查，每段 2 到 72000 帧')
    return frames
def samples(path):
    return np.frombuffer(run(*intro(path),'-vn','-ac','1','-ar',RATE,'-t','901','-f','f32le','pipe:1').stdout,'<f4')
def db(x):return 20*math.log10(max(1e-6,float(x)))
def energy(x):return db(np.sqrt(np.mean(x*x))) if len(x) else -120
def spans(a,n):
    edge=np.diff(np.r_[False,a,False].astype('i1'))
    return [(int(i),int(j)) for i,j in zip(np.where(edge==1)[0],np.where(edge==-1)[0]) if j-i>=n]
def project_data(p):
    with p.open('rb') as f:
        if f.read(8)!=b'MLTRACK1':raise ValueError('请选择多轨工程')
        size,=struct.unpack('<I',f.read(4))
        if size>16777216:raise ValueError('工程头异常')
        info=json.loads(f.read(size))
        if info.get('format')!='MULIGHT-TIMELINE-1' or sum(x['size'] for x in info['rows'])+12+size!=p.stat().st_size:
            raise ValueError('工程不完整')
        ids={x['id'] for x in info['rows']}
        if any(c['file'] not in ids for c in info['doc']['clips']):raise ValueError('工程缺素材记录')
        return info['doc']
def srt_words(path):
    def sec(h):return sum(float(v)*k for v,k in zip(h.replace(',','.').split(':'),(3600,60,1)))
    out=[]
    for block in re.split(r'\n[ \t]*\n',path.read_text('utf-8-sig').strip()):
        m=re.search(r'(\d+:\d+:\d+[,.]\d+)\s*-->\s*(\d+:\d+:\d+[,.]\d+).*?\n([\s\S]*)',block)
        if not m:raise ValueError('无法读取 SRT 时间码')
        out.append(dict(at=sec(m[1]),d=sec(m[2])-sec(m[1]),text=m[3].strip(),kind='captions'))
    return out
def scan_video(a,fps,flag,stats):
    # Small luma images are kept in bytes. Work in batches for long material.
    count=len(a)
    def dist(gap):
        out=[np.abs(a[i:i+480].astype('i2')-a[i-gap:min(i+480,count)-gap]).mean(1) for i in range(gap,count,480)]
        return np.concatenate(out) if out else np.array([])
    move=dist(1)
    for x,y in spans(a.max(1)<14,max(2,round(fps*.10))):
        flag('black',x/fps,'黑场',f'持续 {(y-x)/fps:.2f} 秒，确认是否计划内留黑。',y/fps)
    for x,y in spans(move<.19,round(max(2,fps*1.25))):
        flag('freeze',x/fps,'画面近乎静止','核对是否为定格、静止界面或片尾。',(y+1)/fps)
    blink=(move[:-1]>23)&(move[1:]>23)&(dist(2)<np.minimum(move[:-1],move[1:])*.39)
    for i in np.where(blink)[0]+1:flag('flash',i/fps,'疑似单帧闪烁','前后画面相似，中间一帧突变。逐帧看是否误插或闪白。')
    # Fit short, nearly linear blends between two different frames.
    for x,y in spans((move>1.8)&(move<38),2):
        if y-x>max(3,round(fps*.8)):continue
        left=a[x].astype('f');v=a[y]-left
        if np.abs(v).mean()<21 or left.std()<10 or a[y].std()<10:continue
        q=a[x+1:y].astype('f')-left
        alpha=(q*v).sum(1)/(v*v).sum()
        if ((alpha>=.15)&(alpha<=.85)).any() and (np.diff(np.r_[0,alpha,1])>0).all() and np.abs(q-alpha[:,None]*v).mean()<3.8:
            flag('blend',x/fps,'疑似短叠化','两幅画面之间出现混合帧，确认是否需要硬切。',y/fps)
    # Repeated moving sequences. Skip flat frames and single recurring UI layouts.
    step=max(1,round(fps/6));n=max(4,round(fps*.65));seen={};next_at=0
    for i in range(0,count-n,step):
        if i<next_at or a[i].std()<12 or move[i:i+n].mean()<1.25:continue
        tiny=a[i].reshape(H,W).reshape(3,12,4,16).mean((1,3)).ravel()
        key=tuple((tiny>tiny.mean()).tolist())
        for j in reversed(seen.get(key,[])[-10:]):
            if i-j<=n:continue
            k=min(range(max(0,j-step),min(count-n,j+step+1)),key=lambda t:np.abs(a[i].astype('i2')-a[t]).mean())
            if i-k>n and np.abs(a[i:i+n].astype('i2')-a[k:k+n]).mean()<4.8:
                flag('repeat',i/fps,'疑似重复镜头',f'与 {k/fps:.2f} 秒处相似。声音对照和回放可有意复用。')
                next_at=i+n*2;break
        seen.setdefault(key,[]).append(i)
    stats['cuts']=[round((i+1)/fps,4) for i in np.where(move>30)[0][:800]]
def scan_sound(x,label,flag,stats,dialogue=False):
    if len(x)==0:raise ValueError('音频流解码为空')
    stats[label+'RMS']=round(energy(x),1)
    if len(x)<RATE//10:return
    blocks=x[:len(x)//1200*1200].reshape(-1,1200)
    levels=10*np.log10(np.maximum(1e-12,(blocks**2).mean(1)))
    for i,j in spans(levels<-63,8):
        flag('silence',i/10,label+'长静音',f'约 {(j-i)/10:.1f} 秒。核对留白或断音。',j/10)
    # Speech pauses and intentional tails need a longer context than a music stem.
    window=17 if dialogue else 10
    last=-30
    for i in range(window,len(levels)-window-4):
        if i-last<window*2:continue
        before=levels[i-window:i];after=levels[i:i+window]
        prev=float(np.percentile(before,65));post=float(np.percentile(after,85))
        if prev>-43 and prev-post>=(15 if dialogue else 10) and np.median(levels[i:i+3])<prev-7 and np.percentile(before,30)>prev-9 and post>-63:
            flag('drop',i/10,label+'电平突降',f'前后约降 {prev-post:.1f} dB。核对重拍、转场或刻意避让。')
            last=i
def signals(path,flag,stats):
    log=run(*intro(path),'-loglevel','info','-vn','-af','ebur128=peak=true','-f','null','-').stderr.decode('utf8','replace')
    for k,pat in [('LUFS',r'\bI:\s*([-\d.]+)\s*LUFS'),('truePeak',r'Peak:\s*([-\d.]+)\s*dBFS')]:
        v=re.findall(pat,log)
        if v:stats[k]=float(v[-1])
    if stats.get('truePeak',-100)>-1:
        flag('peak',0,'全片真峰值偏高',f"全片最大 {stats['truePeak']} dBTP。核对限幅和编码后的破音风险。")
def text_checks(words,d,flag):
    last=-1
    for w in sorted(words,key=lambda c:c['at']):
        t=w['at'];span=w['d'];s=w['text']
        if t<0 or span<=0 or t+span>d+.06:flag('range',max(0,t),'文字时间越界','检查文字的起止时间。',level='error')
        if w.get('kind')=='pack':continue
        if t<last-.01:flag('overlap',t,'字幕叠在一起','同一时刻还有上一句字幕。')
        if span<.5 or len(re.sub(r'\s','',s))>span*8 or max(map(len,s.split('\n')))>24:
            flag('reading',t,'字幕阅读压力','复核断句、每行字数和停留时间。')
        last=t+span
def check_cues(events,fx,d,flag):
    for ev in events:
        t=float(ev['at']);a=float(ev.get('tolerance',.085))
        if not 0<=t<d or not 0<a<=1:raise ValueError('声音落点或容差超出范围')
        if ev.get('actual') is not None:
            delta=float(ev['actual'])-t
        elif fx is not None:
            start=max(0,int((t-.35)*RATE));chunk=fx[start:int((t+.35)*RATE)]
            if energy(chunk)<-65:
                flag('absent',t,'动作附近没有明显声响','检查独立音效轨是否静音或漏配。');continue
            env=chunk[:len(chunk)//60*60].reshape(-1,60)
            if not len(env):continue
            delta=(start+np.argmax((env**2).mean(1))*60+30)/RATE-t
        else:
            flag('no-fx',t,'缺少可比对的落点','提供音效干轨或实测 actual，不能从总混音判定单条音效。');continue
        if not math.isfinite(delta):raise ValueError('无效落点')
        if abs(delta)>a:
            flag('offset',t,'音效落点待复核',f"{str(ev.get('label','动作'))[:70]} 与参考点相差 {delta*1000:+.0f} 毫秒。核对起音和主体声。")
def check_compare(other,a,fps,start,flag,stats):
    _,_,rate,_=probe(other)
    if abs(fps-rate)>.01:raise ValueError('前后两个版本帧率不一致，不能逐帧比较')
    b=pictures(other);limit=min(len(a),len(b));k=round(start*fps)
    if not 0<=k<limit:raise ValueError('后段锁定时间超出范围')
    if len(a)!=len(b):flag('length',limit/fps,'两版总帧数不同','核对是否改变了交付时长。',level='error')
    diff=np.array([np.abs(x.astype('i2')-y).mean() for x,y in zip(a,b)])
    stats['changed']=[[round(i/fps,4),round(j/fps,4)] for i,j in spans(diff>3,1)][:100]
    stats['lockFrom']=start
    for i,j in spans(diff[k:]>3,1):
        flag('drift',(k+i)/fps,'锁定区间有画面差异','核对后续镜头、画面包装和切点。',(k+j)/fps)
def tail_samples(path):
    # Preserve product color. Normalize 4K and HD through the same intermediate raster.
    cmd=intro(path)
    cmd[cmd.index('-i'):cmd.index('-i')]=['-sseof','-4']
    data=run(*cmd,'-an','-vf','fps=4,scale=640:360:flags=bicubic,scale=160:90:flags=area',
             '-frames:v','16','-pix_fmt','rgb24','-f','rawvideo','pipe:1').stdout
    return np.frombuffer(data,'u1').reshape(-1,90,160,3).astype('f')
def match_end(key,a,fps,flag,stats,film):
    if not key or key in ('none','custom'):return
    if key not in ('editor','sfx','lab'):raise ValueError('片尾不在内置清单内')
    j=len(a)-round(fps*4)
    if j<0:
        flag('brand',0,'片尾不足 4 秒','无法完整容纳所选片尾。',level='error');return
    p=HOME/(key+'.mp4')
    x=tail_samples(film);ref=tail_samples(p)
    if min(len(x),len(ref))<14:
        flag('brand',j/fps,'片尾取样不足','核对最后四秒和音画结尾。');return
    err=np.abs(x[6:14]-ref[6:14])
    errors=err.mean((1,2,3))+err[:,59:68,62:98].mean((1,2,3))
    stats['ending']=key;stats['tailError']=round(float(np.median(errors)),2)
    if stats['tailError']>10:
        flag('brand',j/fps,'片尾与模板有差异','核对品牌、中文名、裁幅和片尾时长。竖屏留边也可能触发。')
def inspect(q):
    video=q.file.resolve(strict=True)
    vs,sound,fps,d=probe(video)
    if not vs:raise ValueError('请选择视频')
    doc=project_data(q.project) if q.project else {}
    creative=doc.get('creative') or {}
    mode=q.mode or creative.get('mode') or 'promo'
    case=q.case or creative.get('caseId')
    if mode not in ('promo','talk','demo') or (case and (case not in CASES or CASES[case]['mode']!=mode)):
        raise ValueError('案例与模式不对应')
    a=pictures(video);secs=len(a)/fps
    stats=dict(width=vs['width'],height=vs['height'],duration=round(d,4),frames=len(a),fps=round(fps,5))
    flags=[];counts={}
    def flag(code,t,title,note,end=None,level='review'):
        counts[code]=counts.get(code,0)+1
        if counts[code]<=20:
            flags.append(dict(code=code,at=round(float(t),4),end=None if end is None else round(float(end),4),
                              title=title,note=note,level=level))
    manual=['检查主体、字幕和角标有没有互相遮挡，抽看首尾与转场。','打开交付工程，确认可继续编辑。检查封面在目标平台的裁切。']
    manual.append({'promo':'静音看能否认出产品。再闭眼试听重拍、动作和结尾。','talk':'完整听一遍人声，复核重音、停顿、口型和字幕，别让字幕抢先揭晓答案。','demo':'核对真实操作、敏感信息和结果。区分写入草稿、实际打开和能够继续剪辑。'}[mode])
    if case:manual.append(CASES[case]['check'])
    if abs(secs-d)>.12:flag('duration',min(d,secs),'媒体时长存在偏差','按平均帧率计算的时长与封装时长不一致。')
    if vs.get('r_frame_rate')!=vs.get('avg_frame_rate'):
        manual.append('标称和平均帧率不一致。提示时间按平均帧率估算，精确定位请对照原片。')
    scan_video(a,fps,flag,stats)
    if case in ('one-shot','guess','rewind','repair'):
        for issue in flags:
            if issue['code']=='repeat':
                issue['title']='核对有意回放'
                issue['note']+=' 当前案例允许对照段复用，检查实际范围。'
    if sound:
        x=samples(video)
        if abs(len(x)/RATE-secs)>.12:flag('sync',min(secs,len(x)/RATE),'音画时长有差异','检查结尾是否截断或多出静音。')
        scan_sound(x,'总混音',flag,stats,mode in ('talk','demo') or bool(q.music));signals(video,flag,stats)
        if energy(x)<-65:flag('silent',0,'声轨近乎无声','检查音量和音频导出。',level='error')
    else:flag('audio',0,'未检测到音轨','如需有声版本，请检查导出。',level='error')
    if q.music:scan_sound(samples(q.music),'配乐干轨',flag,stats)
    else:manual.append('未提供配乐干轨。总混音电平变化不能直接归因于音乐。')
    words=srt_words(q.srt) if q.srt else doc.get('words',[])
    stats['words']=len(words);text_checks(words,d,flag)
    if not words:manual.append('未提供可编辑字幕或 SRT，未识别压入画面的文字。')
    if doc:
        clips=doc['clips'];stats['tracks']=[sum(c['l']==i for c in clips) for i in range(4)]
        if abs(max((c['at']+c['d'] for c in clips),default=0)-secs)>.1:
            flag('timeline',0,'工程与成片长度不符','核对文件版本和片尾范围。')
        for c in clips:
            if c['l']>=2 and c.get('rate',1)!=1:flag('speed',c['at'],'音频变速','检查配乐或音效是否意外变速。')
        tags=[c for c in clips if c.get('brandEnd') and c['l']==0]
        if len(tags)>1:flag('many',tags[-1]['at'],'多个片尾片段','排除意外重复添加。')
    events=json.loads(q.events.read_text('utf-8-sig')) if q.events else []
    stats['events']=len(events)
    if events:check_cues(events,samples(q.effects) if q.effects else None,d,flag)
    else:manual.append('没有动作落点表。逐项核对画面动作与声音种类、起音及同步点。')
    if q.compare:
        if q.lock_from is None:raise ValueError('对照检查请指定 --lock-from 秒数')
        check_compare(q.compare,a,fps,q.lock_from,flag,stats)
        old_sound=probe(q.compare)[1]
        if sound and old_sound:
            y=samples(q.compare)
            k=int(q.lock_from*RATE);n=min(len(x),len(y))
            if n>k:
                residual=energy(x[k:n]-y[k:n])
                stats['lockAudioDifferenceDB']=round(residual,1)
                if residual>-40:flag('audio-diff',q.lock_from,'锁定区间音频有差异','复核后段节奏和音量。编码与重新混音也会出现差异。')
        elif bool(sound)!=bool(old_sound):flag('audio-diff',q.lock_from,'两版声轨数量不同','检查是否漏导音频。')
    ending=q.ending or creative.get('ending')
    match_end(ending,a,fps,flag,stats,video)
    if ending in ('editor','sfx','lab'):manual.append('片尾按压缩画面特征比对，需目检原标、产品名并试听片尾声。')
    flags.sort(key=lambda v:v['at'])
    return dict(format='MULIGHT-REVIEW-1',film=video.name,mode=mode,caseId=case,
                status='error' if any(f['level']=='error' for f in flags) else 'review' if flags else 'manual',
                stats=stats,issues=flags,counts=counts,manual=manual)
def write(result,video,out):
    out.mkdir(parents=True,exist_ok=False)
    (out/'审片.json').write_text(json.dumps(result,indent=2,ensure_ascii=False),'utf8')
    data=json.dumps(result,ensure_ascii=False).replace('<',r'\u003c')
    from urllib.parse import quote
    try:uri=quote(Path(os.path.relpath(video.resolve(),out.resolve())).as_posix(),safe='/')
    except ValueError:uri=video.resolve().as_uri()
    template=(HOME/'review.html').read_text('utf8')
    (out/'审片.html').write_text(template.replace('__FILM__',html.escape(uri)).replace('__DATA__',data),'utf8')
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('file',type=Path);p.add_argument('--out',type=Path,required=True)
    p.add_argument('--mode',choices=['promo','talk','demo']);p.add_argument('--case',choices=CASES)
    p.add_argument('--ending',choices=['none','editor','lab','sfx','custom'])
    for name in ['project','srt','music','effects','events','compare']:p.add_argument('--'+name,type=Path)
    p.add_argument('--lock-from',type=float)
    q=p.parse_args()
    try:
        if q.out.exists():raise ValueError('审片文件夹已存在，请指定新目录')
        r=inspect(q);write(r,q.file,q.out)
        print(q.out/'审片.html',r['status'],r['stats']['frames'],r['counts'])
        return 2 if r['status']=='error' else 0
    except (ValueError,OSError,TypeError,KeyError,IndexError,struct.error,ZeroDivisionError) as e:
        print('审片未完成',str(e)[:300],file=sys.stderr);return 1
if __name__=='__main__':raise SystemExit(main())
