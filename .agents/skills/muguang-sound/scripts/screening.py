"""Build a self-contained local review interface. Large media stay next to the project."""
import base64,json,os,math,sys,io
from pathlib import Path
from PIL import Image
from picture import run,artwork,TEMPLATES
from bridge import atomic
from draft import read_json
from studio import page
def enc(b):return base64.b64encode(b).decode('ascii')
def jpg(b):return 'data:image/jpeg;base64,'+enc(b)
def still(f,t,w):
    return jpg(run('-threads',3,'-ss',round(t,5),'-i',f,'-frames:v',1,'-vf',f'scale={w}:-2','-q:v',2,'-f','image2pipe','-vcodec','mjpeg','pipe:1'))
def shell(data=None):
    payload=data or dict(project='local',versions=[],desk='')
    from multi import mount
    s=mount((TEMPLATES/'screening.html').read_text('utf8'))
    return s.replace('/*CANVAS*/',enc(page().encode('utf8'))).replace('/*DATA*/',json.dumps(payload,ensure_ascii=False,separators=(',',':'),allow_nan=False).replace('<',r'\u003c'))
def edition(p,st,rel='',hero=None,names=None):
    v=st['video'];fps=v['fps'];duration=v['frames']/fps
    rev='v%03d'%st['rev'];sub=f'revisions/{rev}/预览.mp4'
    photo=p/'media'/artwork(st,'strip.jpg')
    sheet=Image.open(photo) if photo.exists() else None
    cuts=[0,*v.get('shots',[])]
    rough=len(cuts)==1
    if rough:cuts=[int(i*v['frames']/min(18,max(1,math.ceil(duration/2)))) for i in range(min(18,max(1,math.ceil(duration/2))))]
    if len(cuts)>250:cuts=cuts[::math.ceil(len(cuts)/250)];rough=True
    shots=[]
    for j,(a,b) in enumerate(zip(cuts,cuts[1:]+[v['frames']])):
        time=(a+b)*.5/fps;item=dict(t=a/fps,name=names[j] if names and j<len(names) else '')
        if sheet and v.get('thumbs'):
            w=sheet.width//v['thumbs'];x=round((v['thumbs']-1)*(time/duration))*w
            buf=io.BytesIO();sheet.crop((x,0,x+w,sheet.height)).save(buf,format='JPEG',quality=88)
            item['img']=jpg(buf.getvalue())
        shots.append(item)
    stamp=hero if hero is not None else min(duration*.33,5.)
    poster=still(p/sub,min(stamp,max(0,duration-1/fps)),min(1920,v['width']))
    return dict(name=st['title'],label='版本 '+str(st['rev']),id=rev,poster=poster,duration=duration,fps=fps,shots=shots,rough=rough,file=rel+sub)
def write(p,st):
    versions=[edition(p,st)]
    prev=p/'revisions'/('v%03d'%(st['rev']-1))
    if (prev/'工程.json').is_file() and (prev/'预览.mp4').is_file():
        before=read_json(prev/'工程.json')
        if before['id']==st['id']:versions.append(edition(p,before))
    body=shell(dict(project=st['id'],desk='沐光剪辑台.html',versions=versions))
    atomic(p/'审片台.html',body.encode('utf8'))
if __name__=='__main__':
    p=Path(sys.argv[1]).resolve(strict=True)
    write(p,read_json(p/'工程.json'))
