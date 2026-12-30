"""Build a private case index from explicitly chosen media. Original media stay in place."""
from pathlib import Path
import argparse, base64, hashlib, json, math, mimetypes, os, re, subprocess, tempfile
import numpy as np
from studio_review import probe, intro, run, project_data, srt_words
FORMAT='MULIGHT-CASEBOOK-1'
VIDEO={'.mp4','.mov','.m4v','.webm','.mkv'}
EXTRA={'.srt','.vtt','.mulight','.mu6','.wav','.mp3','.aac','.flac','.m4a','.ogg','.blend','.jsx','.tsx','.js','.ts','.py','.csv','.json','.txt','.md','.mov'}
MODES=['promo','talk','demo']
def fingerprint(path):
    # Include the size and first/middle/last samples for matching browser imports.
    n=path.stat().st_size
    h=hashlib.sha256(str(n).encode())
    with path.open('rb') as f:
        for off in (0,max(0,n//2-32768),max(0,n-65536)):
            f.seek(off);h.update(f.read(65536))
    return h.hexdigest()
def inspect_extra(path):
    p=path.resolve(strict=True)
    ext=p.suffix.lower()
    if ext not in EXTRA or not p.is_file():raise ValueError('请提供字幕、工程、说明、源文件或独立音轨')
    x={'name':p.name,'size':p.stat().st_size,'url':p.as_uri()}
    if ext=='.srt' and x['size']<=3000000:
        try:
            words=srt_words(p)
            x.update(lines=len(words),first=words[0]['text'][:95],chars=sum(len(i['text']) for i in words),
                     spoken=round(sum(i['d'] for i in words),2),starts=[round(i['at'],3) for i in words[:150]])
        except (ValueError,IndexError):x['warning']='未识别时间码'
    if ext=='.mulight':
        try:
            doc=project_data(p)
            x.update(tracks=[sum(c['l']==i for c in doc['clips']) for i in range(4)],words=len(doc['words']))
        except (ValueError,KeyError,IndexError,TypeError):x['warning']='未识别多轨结构'
    return x
def analyze(path,mode='promo',area='mine',extras=(),title='',series='',version='',memo='',archive=False):
    p=path.resolve(strict=True)
    if not p.is_file() or p.suffix.lower() not in VIDEO:raise ValueError('只接收本地视频')
    if mode not in MODES or area not in ('mine','reference'):raise ValueError('分类无效')
    stat=p.stat()
    with p.open('rb') as f:key=hashlib.file_digest(f,'sha256').hexdigest()
    vs,sound,fps,d=probe(p)
    if not vs:raise ValueError('没有视频流')
    rate=min(8,max(1,1800/d))
    data=run(*intro(p),'-an','-map','0:V:0','-vf',f'fps={rate},scale=64:36:flags=fast_bilinear',
             '-frames:v','1801','-pix_fmt','rgb24','-f','rawvideo','pipe:1').stdout
    if not data:raise ValueError('未解码到画面')
    rgb=np.frombuffer(data,'uint8').reshape(-1,36,64,3)
    y=rgb.astype('f')@np.array([.299,.587,.114],'f')
    diff=np.abs(np.diff(y,axis=0)).mean((1,2))
    level=y.mean((1,2));texture=y.std((1,2))
    delta=np.abs(np.diff(rgb.mean((1,2)),axis=0)).mean(1)
    cuts=[]
    for j,v in enumerate(diff):
        t=(j+1)/rate
        if t>=d-.1 or t<.1:continue
        base=np.median(diff[max(0,j-4):j+5]) if len(diff)>4 else 0
        if v>=max(18,base*1.65) and (delta[j]>7 or v>34) and v>=max(diff[max(0,j-1):j+2]):
            if not cuts or t-cuts[-1]>.23:cuts.append(round(t,3))
    # Prefer a textured, legible frame inside the body over a shared ident or end slate.
    pos=np.arange(len(y))/len(y)
    detail=np.abs(np.diff(y,axis=2)).mean((1,2))
    color=(rgb.max(axis=3)-rgb.min(axis=3)).mean((1,2))
    score=np.minimum(texture,53)*.8-abs(level-100)*.19+np.minimum(detail,22)+np.minimum(color,66)*.28
    idx=int(np.argmax(score-abs(pos-.38)*15-((pos<.1)|(pos>.82))*46))
    poster_at=round(idx/rate,3)
    cover=run(*intro(p),'-ss',poster_at,'-frames:v','1','-vf',
              'scale=288:162:force_original_aspect_ratio=decrease,pad=288:162:(ow-iw)/2:(oh-ih)/2:black',
              '-q:v','5','-c:v','mjpeg','-f','image2pipe','pipe:1').stdout
    wave=[];peaks=[];pauses=[]
    if sound:
        a=np.frombuffer(run(*intro(p),'-vn','-ac','1','-ar','8000','-t','901','-f','f32le','pipe:1').stdout,'<f4')
        if len(a)>=400:
            e=np.sqrt((a[:len(a)//400*400].reshape(-1,400)**2).mean(1))
            wave=[round(100*float(v.max()/max(1e-6,e.max()))) for v in np.array_split(e,min(len(e),140))]
            for j in np.argsort(-e):
                t=round(int(j)*.05,3)
                if e[j]<.006:break
                if t<d and all(abs(t-k)>.65 for k in peaks):peaks.append(t)
                if len(peaks)>=10:break
            changes=np.diff(np.r_[0,e<.004,0].astype('i1'))
            pauses=[[round(int(i)/20,2),round(int(j)/20,2)] for i,j in zip(np.flatnonzero(changes==1),np.flatnonzero(changes==-1)) if j-i>=7][:32]
    if stat.st_size!=p.stat().st_size or stat.st_mtime_ns!=p.stat().st_mtime_ns:raise ValueError('分析期间文件发生变化')
    return dict(id='local-'+key,fingerprint=fingerprint(p),area=area,mode=mode,title=title or p.stem,series=series or key,
                name=p.name,url=p.as_uri(),size=stat.st_size,version=version,archive=archive,
                duration=round(d,4),width=vs['width'],height=vs['height'],fps=round(fps,3),audio=bool(sound),
                sampleRate=round(rate,3),cuts=cuts,light=round(float(level.mean())),
                motion=round(float(diff.mean()),2) if len(diff) else 0,
                poster='data:image/jpeg;base64,'+base64.b64encode(cover).decode('ascii'),posterAt=poster_at,
                wave=wave,peaks=sorted(peaks),pauses=pauses,memo=memo,files=[inspect_extra(Path(q)) for q in extras])
def catalog(path):
    if not path.exists():return {'format':FORMAT,'items':[]}
    obj=json.loads(path.read_text('utf-8-sig'))
    if obj['format']!=FORMAT or not isinstance(obj['items'],list):raise ValueError('案例索引格式不兼容')
    return obj
def save(path,data):
    path.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.NamedTemporaryFile(mode='w',encoding='utf8',dir=path.parent,delete=False) as f:
        json.dump(data,f,ensure_ascii=False,separators=(',',':'),allow_nan=False)
        f.flush();os.fsync(f.fileno())
    os.replace(f.name,path)
def embed(page,book):
    if 'id="ml-casebook"' in page:raise ValueError('已嵌入片库，请用独立版原文件')
    content=json.dumps(book,ensure_ascii=False,separators=(',',':'),allow_nan=False).replace('<',r'\u003c')
    marker='<script id="ml-new-project">'
    if page.count(marker)!=1:raise ValueError('剪辑台入口不匹配')
    return page.replace(marker,'<script type="application/json" id="ml-casebook">'+content+'</script>'+marker)
def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('files',type=Path,nargs='+')
    cli.add_argument('--index',type=Path,required=True)
    cli.add_argument('--mode',choices=MODES,default='promo')
    cli.add_argument('--area',choices=['mine','reference'],default='mine')
    cli.add_argument('--attach',action='append',default=[],type=Path)
    cli.add_argument('--memo',default='')
    cli.add_argument('--series',default='')
    cli.add_argument('--version',default='')
    cli.add_argument('--editor',type=Path,help='Optional clean studio.html')
    cli.add_argument('--output',type=Path,help='New private HTML with embedded index')
    q=cli.parse_args()
    if q.index.suffix.lower()!='.json' or q.index.is_symlink():cli.error('请指定独立的本机 JSON 索引')
    if len(q.files)>1 and q.attach:cli.error('关联附件时请一次指定一个成片')
    if bool(q.editor)!=bool(q.output) or q.output and (q.output.exists() or q.output.suffix.lower()!='.html'):cli.error('请同时指定原版剪辑台和新的私有 HTML 路径')
    data=catalog(q.index)
    for p in q.files:
        record=analyze(p,q.mode,q.area,q.attach,series=q.series,version=q.version,memo=q.memo)
        if any(old['id']==record['id'] for old in data['items']):
            print('相同文件已存在',p.name);continue
        data['items'].insert(0,record);save(q.index,data)
        print('已收录',p.name,len(record['cuts']),'个候选切点')
    if q.output:
        with q.output.open('x',encoding='utf8') as dst:dst.write(embed(q.editor.read_text('utf8'),data))
if __name__=='__main__':main()
