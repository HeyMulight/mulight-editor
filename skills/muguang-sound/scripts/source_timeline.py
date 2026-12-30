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

def build(plan, target):
    data=json.loads(plan.read_text('utf-8-sig'))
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
    if not last or len(rows)>4000 or len(clips)>50000:
        raise ValueError('需要至少一段画面，素材上限 4000，片段上限 50000')
    doc=dict(pid=uid(),title=title,ratio='auto',quality=1080,clips=clips,words=[],notes=[],
             tracks=[dict(lock=False,solo=False,mute=False) for _ in range(4)])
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

