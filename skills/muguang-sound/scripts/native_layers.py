"""Add editable text and optional graphics to a clean Jianying picture track."""
from pathlib import Path
import json,re,copy,shutil
from draft import uid,read_json
def inside(folder,name):
    if not re.fullmatch(r'[\w .-]+\.(mov|mp4|png)',name,re.I):raise ValueError('包装文件名无效')
    loc=folder/name
    if loc.resolve()!=loc or not loc.is_file() or not loc.stat().st_size:raise ValueError('包装素材缺失或路径无效 '+name)
    return loc
def config(p,st):
    f=p/'包装'
    if not (f/'timing.json').is_file():return {},{}
    for name in ['timing.json','分轨.json','关联.json']:
        file=f/name
        if file.exists() and (file.resolve()!=file or file.stat().st_size>4*1024**2):raise ValueError('不可读取包装参数')
    if (f/'关联.json').exists() and read_json(f/'关联.json')['project']!=st['id']:raise ValueError('包装来自其他工程')
    job=read_json(f/'timing.json')
    if job.get('format')!='mulight.remotion/1' or any(job.get(k)!=st['video'][k] for k in ('width','height','frames','fps')):raise ValueError('包装尺寸、帧率或时长未同步')
    opt=read_json(f/'分轨.json') if (f/'分轨.json').exists() else {}
    return job,opt
def ease(seg,jy,c):
    n=c['b']-c['a']
    if n<4:return
    rise=min(int(c.get('enter',0)),n//2)
    fall=min(int(c.get('exit',0)),n//2-1)
    values={0:1.,n-1:1.}
    if rise>0:values.update({0:0.,rise:1.})
    if fall>0:values.update({n-1-fall:1.,n-1:0.})
    if rise<=0 and fall<=0:return
    points=[dict(id=uid(),curveType='Line',graphID='',left_control=dict(x=0.,y=0.),right_control=dict(x=0.,y=0.),time_offset=jy.us(j),values=[v])for j,v in sorted(values.items())]
    seg['common_keyframes']=[dict(id=uid(),material_id='',property_type='KFTypeAlpha',keyframe_list=points)]
def write(jy,p,job,opt):
    folder=p/'包装'
    if not job:return 0,0
    def span(c):
        a,b=c['a'],c['b']
        if type(a)!=int or type(b)!=int or not 0<=a<b<=jy.length:raise ValueError('包装时间超出底片')
        return a,b
    art=opt.get('graphics',[])
    if art:jy.track('V2 独立包装','video')
    last=0
    for i,g in enumerate(sorted(art,key=lambda e:e['a'])):
        a,b=span(g)
        if a<last:raise ValueError('同层包装时间重叠')
        last=b
        asset=inside(folder,g['file'])
        name=f'FX-{i+1:02}'+asset.suffix.lower()
        shutil.copyfile(asset,jy.stage/'Media'/name)
        jy.clip(name,a,b,0.)
        seg=jy.tracks[-1]['segments'][-1]
        seg['source_timerange']['start']=0
        seg['render_index']=15000+i
        dur=seg['target_timerange']['duration']
        mat=jy.materials['videos'][-1]
        mat['duration']=dur
        if asset.suffix.lower()=='.png':mat['type']='photo'
        mat['material_name']=str(g.get('name') or name)
        jy.meta['draft_materials'][0]['value'][-1]['duration']=dur
        ease(seg,jy,g)
    count=0
    for key,label in [('titles','文字包装'),('lines','字幕')]:
        lanes=[]
        for c in sorted(job.get(key,[]),key=lambda e:e['a']):
            a,b=span(c)
            text=c['text'].strip()
            if not text:continue
            if len(text)>500:raise ValueError('请先拆分长字幕')
            ix=next((i for i,x in enumerate(lanes) if x[0]<=a),len(lanes))
            if ix==len(lanes):
                jy.track('T'+str(1+sum(t['type']=='text' for t in jy.tracks))+' '+label,'text')
                lanes.append([b,jy.tracks[-1]])
            lanes[ix][0]=b
            is_sub=key=='lines'
            color=c.get('color','#ffffff')
            if not re.fullmatch('#[0-9a-fA-F]{6}',color):raise ValueError('文字颜色无效')
            rgb=[v/255 for v in bytes.fromhex(color[1:])]
            x,y,size=float(c.get('x',50)),float(c.get('y',88)),float(c.get('size',100))
            if not(0<=x<=100 and 0<=y<=100 and 0<size<=180):raise ValueError('文字坐标无效')
            sz=(6.4 if is_sub else 10.0)*size/100
            def style(l,r,ink):
                return dict(fill=dict(alpha=1.,content=dict(render_type='solid',solid=dict(alpha=1.,color=ink))),range=[l,r],size=sz,bold=c.get('style') in ('impact','split'),italic=False,underline=False,strokes=[],shadows=[dict(alpha=.55,diffuse=.024,distance=3,angle=-90,content=dict(solid=dict(color=[0.,0.,0.])))])
            n=len(text.encode('utf-16-le'))//2
            styles=[style(0,n,rgb)]
            if c.get('style')=='model' and text.startswith('α') and n>1:styles=[style(0,1,[.98,.47,.21]),style(1,n,rgb)]
            mid=uid()
            jy.materials.setdefault('texts',[]).append(dict(id=mid,type='text',content=json.dumps(dict(text=text,styles=styles),ensure_ascii=False),alignment=1,global_alpha=1.,letter_spacing=.03 if c.get('style')=='serif' else 0.,line_spacing=.02,font_size=sz,text_color=color,text_alpha=1.,typesetting=0,line_feed=1,line_max_width=.94,force_apply_line_max_width=False,check_flag=39,is_rich_text=True,font_path='',font_id='',font_name=''))
            seg=copy.deepcopy(jy.tracks[0]['segments'][0])
            seg.update(id=uid(),material_id=mid,source_timerange=None,target_timerange=dict(start=jy.us(a),duration=jy.us(b)-jy.us(a)),render_index=30000+count,extra_material_refs=[],common_keyframes=[],volume=1.,hdr_settings=None)
            seg['clip'].update(transform=dict(x=x/50-1,y=1-y/50),alpha=1.)
            ease(seg,jy,c)
            lanes[ix][1]['segments'].append(seg)
            count+=1
    return count,len(art)
