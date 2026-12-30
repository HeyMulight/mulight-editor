"""Create a fresh portable MLTRACK1 timeline from a frame-based source edit list."""
import argparse
import json
import math
import mimetypes
from pathlib import Path
import secrets
import shutil
import struct

def uid():
    return secrets.token_hex(10)

def number(x, low, high, whole=False):
    if type(x) not in (int,float) or not math.isfinite(x) or not low<=x<=high or (whole and int(x)!=x):
        raise ValueError('无效的帧数或参数 '+repr(x))
    return x

def creative(data, plan, rows, clips):
    """Translate approved frame cues to the same fields used by the editor."""
    cfg=data.get('creative',{})
    if not isinstance(cfg,dict):
        raise ValueError('创作模式设置无效')
    mode=cfg.get('mode')
    if mode not in (None,'promo','talk','demo'):
        raise ValueError('创作模式无效')
    words=[]
    for cue in data.get('words',[]):
        kind=cue.get('kind','captions')
        text=cue['text']
        if kind not in ('captions','pack') or not isinstance(text,str) or not 0<len(text)<=4000:
            raise ValueError('字幕或标题无效')
        frames=number(cue['frames'],1,2592000,True)
        at=number(cue['start'],0,2592000-frames,True)/30
        label=kind=='pack'
        words.append(dict(text=text,kind=kind,at=at,d=frames/30,color='#ffffff',
                          size=6.8 if label else 4.6,y=20 if label else 85))
    if len(words)>15000:
        raise ValueError('字幕数量超出上限')
    end=round(max(x['at']+x['d'] for x in clips+words)*30)
    key=cfg.get('ending','none')
    names={'editor':'沐光剪辑台','lab':'沐光实验室','sfx':'沐光音效库'}
    meta=dict(mode=mode,at=0,body=end/30,ending=key,endingFile='')
    if cfg.get('caseId'):meta['caseId']=cfg['caseId']
    if key=='none':
        return words,meta
    if key=='custom':
        card=cfg['card']
        source=(plan.parent/card['file']).resolve(strict=True)
        if not source.is_file() or source.suffix.lower() not in ('.mov','.mp4','.m4v','.webm'):
            raise ValueError('请选择本地片尾视频')
        frames=number(card['frames'],1,2592000,True)
        sound=card['audio']
        if type(sound) is not bool:
            raise ValueError('请标注片尾是否有声音')
        name=meta['endingFile']=source.name
    elif key in names:
        source=(Path(__file__).resolve().parents[1]/'assets'/'creative'/(key+'.mp4')).resolve(strict=True)
        frames,sound,name=120,True,names[key]+' · 品牌片尾.mp4'
    else:
        raise ValueError('片尾选项无效')
    if end+frames>2592000 or source in rows:
        raise ValueError('请核对时长，片尾素材无需在正文重复指定')
    rows[source]=dict(id=uid(),name=name,size=source.stat().st_size,
                      type=mimetypes.guess_type(name)[0] or 'video/mp4')
    for track in ([0,3] if sound else [0]):
        clips.append(dict(id=uid(),file=rows[source]['id'],l=track,at=end/30,d=frames/30,
                          off=0,db=0,fi=0,fo=0,brandEnd=True,endKey=key))
    return words,meta

def build(plan, target, data=None):
    if data is None:data=json.loads(plan.read_text('utf-8-sig'))
    rows={}
    clips=[]
    title=data['title']
    if not isinstance(title,str) or not title or len(title)>80:
        raise ValueError('工程名长度需为 1 至 80')
    last=0
    for item in data['clips']:
        track=['V1','A1','A2','A3'].index(item['track'])
        path=(plan.parent/item['file']).resolve(strict=True)
        if not path.is_file() or path.suffix.lower() not in ('.mp4','.mov','.webm','.m4v','.wav','.mp3','.m4a','.ogg','.flac','.aac'):
            raise ValueError('仅支持本地音视频文件')
        if path not in rows:
            rows[path]=dict(id=uid(),name=path.name,size=path.stat().st_size,
                            type=mimetypes.guess_type(path.name)[0] or 'application/octet-stream')
        frames=number(item['frames'],1,2592000,True)
        start=number(item['start'],0,2592000-frames,True)
        rate=number(item.get('rate',1),.25,4)
        if track>=2 and rate!=1:
            raise ValueError('配乐、音效保持原速')
        if track==0:
            if start<last:
                raise ValueError('请按时间排列 V1 镜头，不可重叠')
            last=start+frames
        linked=track==0 and item.get('original_audio') is True
        c=dict(id=uid(),file=rows[path]['id'],l=track,at=start/30,d=frames/30,rate=rate,
               off=number(item.get('in_seconds',0),0,86400),db=number(item.get('db',0),-60,12),
               fi=number(item.get('fade_in',0),0,frames/30),fo=number(item.get('fade_out',0),0,frames/30),
               link=uid() if linked else '')
        clips.append(c)
        if linked:
            clips.append(dict(c,id=uid(),l=1))
    if not last:
        raise ValueError('需要至少一段画面')
    ratio=data.get('ratio','auto')
    if ratio not in ('auto','16:9','9:16','4:5','1:1'):
        raise ValueError('不支持此画幅')
    words,meta=creative(data,plan,rows,clips)
    if len(rows)>4000 or len(clips)>50000:
        raise ValueError('需要至少一段画面，素材上限 4000，片段上限 50000')
    doc=dict(pid=uid(),title=title,ratio=ratio,quality=1080,clips=clips,words=words,notes=[],
             tracks=[dict(lock=False,solo=False,mute=False) for _ in range(4)])
    if 'creative' in data:
        doc['creative']=meta
    raw=json.dumps(dict(format='MULIGHT-TIMELINE-1',doc=doc,rows=list(rows.values()),pos=0,zoom=1),
                   separators=(',',':'),allow_nan=False,ensure_ascii=False).encode()
    if len(raw)>16777216:
        raise ValueError('工程记录过大')
    with target.open('xb') as f:
        f.write(b'MLTRACK1'+struct.pack('<I',len(raw))+raw)
        for path,row in rows.items():
            with path.open('rb') as source:
                start=f.tell()
                shutil.copyfileobj(source,f,1024*1024)
                if f.tell()-start!=row['size']:
                    raise ValueError('素材已变，请重新生成')
    return doc['pid']

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plan',type=Path)
    parser.add_argument('target',type=Path)
    args=parser.parse_args()
    print(build(args.plan,args.target))

