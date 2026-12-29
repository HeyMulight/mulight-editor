"""Check a frame-based shot list against its camera originals and its rendered master."""
import argparse,hashlib,sys,subprocess,json,re,math
from pathlib import Path
import numpy as np
from picture import info,run,ff
from bridge import atomic
def digest(p):
    with p.open('rb') as h:return hashlib.file_digest(h,'sha256').hexdigest()
def continuous(flags,m):
    spans=[];a=None
    for i,x in enumerate([*flags,False]):
        if x and a is None:a=i
        if not x and a is not None:
            if i-a>=m:spans.append([a,i])
            a=None
    return spans
def verify(folder,plan,master,uhd=True,unique=True):
    fps=float(plan['fps']);frames=plan['frames'];shots=plan['shots']
    if not 1<=fps<=120 or type(frames)!=int or frames<1 or not 1<=len(shots)<=10000:raise ValueError('无效帧率、总帧数或镜头表')
    width,height=(3840,2160) if uhd else (1,1)
    last=0;seen={};srcInfo=[];errors=[];alerts=[]
    for i,s in enumerate(shots,1):
        a,b=s['start'],s['end']
        if type(a)!=int or type(b)!=int or a!=last or b<=a:raise ValueError(f'第 {i} 段时间线不连续')
        last=b
        typ=s.get('kind','camera')
        if typ in ('title','graphic'):continue
        if typ!='camera':raise ValueError('未知镜头类型')
        path=(folder/s['file']).resolve(strict=True)
        if not path.is_file() or not path.is_relative_to(folder.resolve()) or path.suffix.lower() not in ('.mov','.mp4','.mkv','.mxf','.avi','.webm','.m4v'):
            raise ValueError('仅支持清单目录内的视频')
        src=info(path);w,h=src['width'],src['height']
        if src['rotate']:w,h=h,w
        if w<width or h<height:errors.append(f'第 {i} 镜源片只有 {w}×{h}')
        sha=digest(path)
        if sha in seen:(errors if unique else alerts).append(f'第 {i} 镜复用了第 {seen[sha]} 镜的源文件')
        seen[sha]=i
        start=float(s.get('srcTime',0));rate=float(s.get('rate',1))
        if not 0<=start<=1e6 or not 0<rate<=100:raise ValueError('源片入点或速度错误')
        tail=start+max(0,(b-a-1)*rate/fps-1/src['fps'])
        check=run('-threads',2,'-ss',tail,'-i',path,'-frames:v',1,'-vf','scale=16:9','-pix_fmt','gray','-f','rawvideo','pipe:1')
        if len(check)!=144:errors.append(f'第 {i} 镜出点超出源片')
        srcInfo.append(dict(shot=i,size=[w,h],sha256=sha,fps=src['fps']))
    if last!=frames:errors.append('总帧数与清单不符')
    if not seen and uhd:errors.append('无实拍源文件，无法核验 4K 实拍要求')
    md=info(master)
    if md['width']<width or md['height']<height:errors.append('成片分辨率不达标')
    if abs(md['fps']-fps)>.01:errors.append('成片帧率不匹配')
    if frames>72000:raise ValueError('长片分段检查，上限 72000 帧')
    raw=run('-threads',6,'-i',master,'-an','-vf','scale=48:27:flags=area','-vsync',0,'-frames:v',frames+1,'-pix_fmt','gray','-f','rawvideo','pipe:1')
    imgs=np.frombuffer(raw,'uint8').reshape(-1,27,48)
    if len(imgs)!=frames:raise ValueError(f'成片解码 {len(imgs)} 帧，与期望 {frames} 帧不符')
    dark=continuous(imgs.max((1,2))<13,max(3,round(fps*.12)))
    if dark:alerts.append('暗帧区间 '+str(dark[:8]))
    cuts={s['start'] for s in shots};compare=[]
    for i,s in enumerate(shots,1):
        if s.get('kind','camera')!='camera':continue
        a,b=s['start'],s['end'];seg=imgs[a:b].astype(np.float32)
        gap=np.abs(np.diff(seg,axis=0)).mean((1,2))
        if continuous(gap<.10,round(fps*.4)):alerts.append(f'第 {i} 镜疑似停帧')
        if (gap>70).any():alerts.append(f'第 {i} 镜亮度突变')
        for t in [.15,.5,.85]:
            x=seg[round(t*(len(seg)-1))][3:-3,3:-3]
            if x.std()<7:continue
            x=(x-x.mean())/x.std()
            for j,y in compare[-900:]:
                if i!=j and max(np.mean(x*y),np.mean(x[:,::-1]*y))>.96:
                    alerts.append(f'第 {j} 与第 {i} 镜构图相似，请人工复查')
            compare.append((i,x))
    levels={}
    if md['audio']:
        log=subprocess.run(ff('-i',master,'-vn','-af','ebur128=peak=true','-f','null','-'),capture_output=True).stderr.decode('utf8','replace')
        for name,pattern in [('integratedLUFS',r'\bI:\s*([-\d.]+)\s*LUFS'),('truePeakDB',r'Peak:\s*([-\d.]+)\s*dBFS')]:
            values=re.findall(pattern,log)
            if values:levels[name]=float(values[-1])
        if levels.get('truePeakDB',-2)>-1:alerts.append('真峰值接近满刻度')
    return dict(passed=not errors,errors=errors,review=sorted(set(alerts)),frames=frames,master=md,audio=levels,segments=len(cuts),camera=len(srcInfo),unique=len(seen),sources=srcInfo)
if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('plan',type=Path);a.add_argument('master',type=Path);a.add_argument('--out',type=Path,required=True)
    a.add_argument('--uhd',action='store_true');a.add_argument('--unique',action='store_true')
    q=a.parse_args()
    if q.out.suffix!='.json' or q.out.resolve()==q.plan.resolve():a.error('请指定独立的 JSON 报告路径')
    result=verify(q.plan.resolve().parent,json.loads(q.plan.read_text('utf-8-sig')),q.master.resolve(strict=True),q.uhd,q.unique)
    atomic(q.out,json.dumps(result,ensure_ascii=False,indent=2).encode())
    print(json.dumps({k:v for k,v in result.items() if k!='sources'},ensure_ascii=False))
    sys.exit(0 if result['passed'] else 2)
