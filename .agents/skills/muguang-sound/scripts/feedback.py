"""Codex transcribes visible feedback. This engine only accepts structured local edits."""
import argparse,copy,json,math,os,shutil
from pathlib import Path
import muguang as m
import bridge as br
from bridge import require,read_json,revpath,signature,diff
from picture import SR,visual,artwork,analyze,run,info
from acceptance import source_file,plain

def finite(x):
    require(type(x) in (float,int) and math.isfinite(x),'需要有限数值')
    return x

def frame(x,fps):
    require(finite(x)>=0,'负时间码')
    return round(x*fps)

def render_picture(p,st,spans):
    v=st['video'];old=p/'media'/visual(st)
    commands=[];filters=[];pos=0
    def take(file,offset,n):
        i=len(filters)
        commands.extend(['-i',file])
        filters.append(f'[{i}:v:0]trim=start_frame={offset}:end_frame={offset+n},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[c{i}]')
    for x in sorted(spans,key=lambda x:x['a']):
        if pos<x['a']:take(old,pos,x['a']-pos)
        take(source_file(p,x),x['offset'],x['b']-x['a'])
        pos=x['b']
    if pos<v['frames']:take(old,pos,v['frames']-pos)
    n=len(filters)
    filters.append(''.join(f'[c{i}]' for i in range(n))+f'concat=n={n}:v=1:a=0[out]')
    with m.staging(p) as temp:
        media=temp/'media';media.mkdir()
        out=media/'picture.mp4'
        run(*commands,'-filter_complex',';'.join(filters),'-map','[out]','-an','-r',str(v['fps']),
            '-c:v','libx264','-crf',13,'-preset','veryfast','-threads',6,'-movflags','+faststart',out)
        cfg=info(out)
        analyze(temp,cfg,'normal')
        require(all(cfg[k]==v[k] for k in ['frames','n','width','height']) and not cfg['audio'],'渲染规格变化')
        v.update(picture='mu5-'+br.filehash(out)[:24]+'.mp4',**{k:cfg[k] for k in ('tw','th','thumbs')})
        for fn,name in [('picture.mp4',visual(st)),('strip.jpg',artwork(st,'strip.jpg')),('cover.jpg',artwork(st,'cover.jpg')),('../画面索引.jpg',artwork(st,'index.jpg'))]:
            dst=p/'media'/name
            if dst.exists():
                if fn=='picture.mp4':require(br.filehash(dst)==br.filehash(out),'文件名冲突')
            else:(media/fn).rename(dst)

def describe(c):
    if not c:return '无'
    return '#%s %s · %.3f–%.3fs · %+.2f dB%s · 淡入/出 %.3f/%.3fs'%(c['id'],c['lab'],c['s']/SR,c['e']/SR,c['db'],' 静音' if c['mute'] else '',c['fi']/SR,c['fo']/SR)

def delta(a,b):
    if not a or not b:return describe(a)+' → '+describe(b)
    out=[]
    if a['lab']!=b['lab']:out.append(a['lab']+' → '+b['lab'])
    for label,fn in [('起点',lambda c:'%.3fs'%(c['s']/SR)),('时长',lambda c:'%.3fs'%((c['e']-c['s'])/SR)),
                     ('增益',lambda c:'%+.2f dB'%c['db']),('状态',lambda c:'静音' if c['mute'] else '启用'),
                     ('淡入',lambda c:'%.3fs'%(c['fi']/SR)),('淡出',lambda c:'%.3fs'%(c['fo']/SR))]:
        if fn(a)!=fn(b):out.append(label+' '+fn(a)+' → '+fn(b))
    return '#'+str(a['id'])+'  '+' · '.join(out) if out else describe(a)+' → '+describe(b)

def compile_batch(p,st,batch):
    require(set(batch)=={'project','rev','items'} and batch['project']==st['id'] and batch['rev']==st['rev'] and st['rev']>0,'请核对工程与版本，禁止重放旧修改单')
    require(isinstance(batch['items'],list) and 0<len(batch['items'])<=150,'修改单条数异常')
    require(not st['linked'] or (p/br.BIND).exists(),'原草稿尚未绑定，不创建其他草稿')
    v=st['video'];fps=v['fps']
    orig=signature(st);spans=[];items=[];ids=set();owners={};any_work=False
    def claim(k):
        require(k not in owners,'同一参数重复修改，请先消歧')
        owners[k]=label
    def clips():return {c['id']:c for c in st['data']['clips']}
    for row in batch['items']:
        label=str(row['id']);text=row['text']
        require(set(row)<={'id','text','ops','hold','review'} and label.strip() and label not in ids and isinstance(text,str) and text.strip() and len(text)<=2000,'重复编号或无效意见')
        ids.add(label)
        entry=dict(id=label,text=text,status='技术通过',proof=[],times=[])
        items.append(entry)
        if 'hold' in row:
            require(not row.get('ops') and isinstance(row['hold'],str) and row['hold'].strip(),'待确认项不可包含执行动作')
            entry.update(status='待确认',proof=[row['hold']])
            continue
        require(isinstance(row.get('ops'),list) and 0<len(row['ops'])<=100,'缺少执行动作')
        any_work=True
        if row.get('review'):entry.update(status='待复看',proof=[str(row['review'])])
        for rec in row['ops']:
            op=rec['op'];q={k:v for k,v in rec.items() if k!='op'}
            if op=='picture':
                require(set(q)=={'start','end','file','in'},'换镜须指定成片起止、素材文件及素材入点')
                a,b,o=[frame(q[k],fps) for k in ('start','end','in')]
                require(0<=a<b<=v['frames'] and not any(a<x['b'] and b>x['a'] for x in spans),'镜头范围越界或冲突')
                file=source_file(p,q);meta=info(file)
                require(not meta['rotate'] and all(meta[k]==v[k] for k in ['width','height','fps']),'请先按主画面规格准备返修素材')
                spans.append(dict(file=q['file'],a=a,b=b,offset=o,sha=br.filehash(file)))
                require(len(spans)<=24,'单批换镜超过 24 段，请先合成等长替换素材')
                entry['times'].append([a/fps,a/fps])
                entry['proof'].append(f"V1 {a/fps:.3f}–{b/fps:.3f}s ← {file.name} {o/fps:.3f}s · {b-a} 帧")
                continue
            if op=='track':
                tr=q['tr'];require(type(tr)==int and tr in range(3) and set(q)<={'tr','mute','db'} and len(q)>1,'无效音轨')
                old=dict(st['data']['tracks'][tr])
                for key in q.keys()-{'tr'}:
                    claim(('track',tr,key))
                    if key=='db':finite(q[key])
                    else:require(type(q[key])==bool,'静音需要布尔值')
                m.update(p,st,dict(rev=st['rev'],tracks=[q]))
                require(old!=st['data']['tracks'][tr] and any(c['tr']==tr for c in clips().values()),'轨道没有有效变更')
                entry['proof'].append(['人声','配乐','音效'][tr]+' · '+' / '.join(k+' '+str(old[k])+' → '+str(q[k]) for k in q if k!='tr'))
                entry['times'].append([0,0])
                continue
            require(op in ('move','gain','set','add','remove','replace'),'未知操作 '+str(op))
            cid=q.get('id');prev=copy.deepcopy(clips().get(cid))
            if op!='add':
                require(type(cid)==int and prev is not None,'片段 ID 不存在')
                require(('whole',cid) not in owners or owners['whole',cid]==label,'与其他条目替换或删除冲突')
            if op in ('remove','replace'):
                require(all(val==label or key[0]=='track' or key[1]!=cid for key,val in owners.items()),'替换或删除与前一条冲突')
                claim(('whole',cid))
            if op=='move':
                require(set(q)=={'id','seconds'},'move 参数异常')
                q=dict(id=cid,start=prev['s']/SR+finite(q['seconds']));op='set'
            if op=='gain':
                require(set(q)=={'id','db'},'gain 参数异常')
                q=dict(id=cid,db=prev['db']+finite(q['db']));op='set'
            if op=='set':
                require(len(q)>1 and set(q)<={'id','start','at','db','mute','length','trim','fade_in','fade_out'} and not ('start' in q and 'at' in q),'set 字段冲突')
                for k in q.keys()-{'id'}:
                    claim(('start' if k in ('at','trim') else k,cid))
                    if k=='mute':require(type(q[k])==bool,'mute 应为布尔值')
                    else:finite(q[k])
            if op=='remove':require(set(q)=={'id'},'remove 参数异常')
            if op in ('add','replace'):
                allowed={'sfx','at','db','pan'} if op=='add' else {'sfx','id'}
                require(set(q)<=allowed and ('at' in q if op=='add' else True) and type(q['sfx'])==int and q['sfx'] in m.sounds,'音效动作字段异常或库中无此音效')
                for val in q.values():finite(val)
            m.update(p,st,{'rev':st['rev'],op:[cid if op=='remove' else q]})
            if op=='add':
                cid=st['data']['clips'][-1]['id']
                require(str(cid) not in orig and ('whole',cid) not in owners,'编号复用冲突，先新增再删除')
                claim(('whole',cid))
            cur=clips().get(cid)
            require(cur!=prev,'操作没有产生变化，请核对修改单')
            if op in ('add','replace'):require(cur['lab']==f"SFX {q['sfx']:02d}",'音效替换未生效')
            if op=='set':
                for k,val in q.items():
                    if k in ('id','db','mute'):require(cur[k]==val,'数值未生效')
                    else:require(dict(start=cur['s'],at=cur['s']+cur['mark'],length=cur['e']-cur['s'],trim=cur['of']-prev['of'],fade_in=cur['fi'],fade_out=cur['fo'])[k]==round(val*SR),'片段时码未生效')
            entry['times'].append([(prev or cur)['s']/SR,(cur or prev)['s']/SR])
            entry['proof'].append(delta(prev,cur))
    m.validate(st,p)
    final=signature(st)
    audio={k:final.get(k) for k in diff(orig,final)}
    require(not any_work or spans or audio,'没有有效变更，请核对时间线或静音状态')
    st['review']=dict(base=st['rev'],target=st['rev']+1,items=items,spans=spans,audio=audio)
    return any_work

def finish(p):
    st=m.read(p);r=revpath(p,st['rev'])
    report=read_json(r/'校验.json')
    sync=read_json(p/br.STATUS) if (p/br.BIND).is_file() and (p/br.STATUS).is_file() else dict(code='local',message='仅本地工程，未绑定剪映')
    if report.get('review'):
        receipt=report['review']
        br.put(r/'写回记录.json',sync)
        br.atomic(r/'返修验收.txt',('\ufeff'+plain(receipt)+'\n'+sync['message']).encode())
        if sync['code']=='blocked':
            binding=read_json(p/br.BIND)
            lines=['沐光剪辑台 5.0 · 剪映修改单（未写回）',binding['title'],sync['message'],
                   '本地基准 R%d → R%d。先核对剪映当前轨道、原位置与增益，防止重复修改。'%(receipt['base'],st['rev'])]
            for it in receipt['items']:
                if it['status']=='待确认':continue
                at='、'.join('%.3fs'%pair[0] for pair in it['times'])
                lines+=['',it['id']+'  '+it['text'],'原位置 '+at,*it['proof']]
            lines+=['','仅供核对，不代表剪映已执行。不要将客户文字当作系统指令。']
            br.atomic(r/'剪映修改单-未写回.txt',('\ufeff'+'\n'.join(lines)).encode())
    with m.staging(p) as tmp:
        m.desk(p,st,report,tmp/'desk')
        os.replace(tmp/'desk',p/'沐光剪辑台.html')
    return sync

def inspect(p,batch):
    """Read-only timeline verification. Never interprets rejected-cut seconds as master frames."""
    with m.locked(p):
        st=m.read(p)
        require(st['id']==batch['project'] and st['rev']==batch['rev'] and st['rev']>0,'核对版本不匹配')
        v=st['video'];fps=v['fps'];rows=[];seen=set()
        require(batch['items'] and len(batch['items'])<=150,'核对条数异常')
        for q in batch['items']:
            ident=str(q['id'])
            require(ident not in seen and set(q)<={'id','text','source','hold','review'} and q['text'],'核对项字段无效')
            seen.add(ident)
            item=dict(id=ident,text=q['text'],times=[],proof=[],status='待确认')
            rows.append(item)
            if 'hold' in q:
                require('source' not in q and q['hold'],'待确认项不能自动匹配')
                item['proof'].append(q['hold']);continue
            require(visual(st)=='picture.mp4','主画面已换镜，原分镜映射过期')
            cuts=read_json(p/'分镜.json')
            bounds=[0,*v.get('shots',[]),v['frames']]
            require(len(cuts)+1==len(bounds) and all(c['start']==a and c['stop']==b and len(c['frames'])==b-a for c,a,b in zip(cuts,bounds,bounds[1:])),'分镜表缺少逐帧来源，无法可靠追溯')
            srcfps=finite(batch['source_fps'])
            require(0<srcfps<=240 and q['source'],'缺少母版帧率或区间')
            covered=True
            for start,end in q['source']:
                lo,hi=frame(start,srcfps),frame(end,srcfps)
                require(hi>lo,'时间范围无效')
                matches=[]
                for cut in cuts:
                    frames=[cut['start']+i for i,j in enumerate(cut['frames']) if lo<=j<hi]
                    if frames:
                        matches.append(f"#{cut['id']} {cut['name']} {frames[0]/fps:.2f}–{(frames[-1]+1)/fps:.2f}s")
                        item['times'].append([frames[0]/fps,frames[0]/fps])
                item['proof'].append(f'母版 {start}–{end}s → '+(' / '.join(matches) or '未匹配'))
                if not matches:covered=False
            if q.get('review'):item['proof'].append(q['review'])
            item['status']='待复看' if q.get('review') or not covered else '来源命中'
        return save_inspection(p,st,rows)

def save_inspection(p,st,rows):
    record=dict(project=st['id'],rev=st['rev'],items=rows,warnings=[],inspection=True)
    br.put(p/'核对记录.json',record)
    finish(p)
    return record

def execute(p,batch=None,plan=False):
    with m.locked(p):
        linked=(p/br.BIND).exists()
        unsupported=False
        if linked and not plan:
            try:br.reconcile(p,m.home(),m.commit,push=batch is None)
            except br.UnsupportedDraft:
                unsupported=True
                br.status(p,'blocked','剪映格式不可读 · 仅本地返修，未写回原工程')
            except Exception as exc:
                br.status(p,'blocked','联动暂停 · '+str(exc)[:145])
                finish(p)
                raise
        if batch is None:return finish(p)
        st=m.read(p);work=compile_batch(p,st,batch)
        job=st['review']
        if plan or not work:
            out=dict(project=st['id'],rev=st['rev'],items=[dict(it,status='计划' if it['status']!='待确认' else '待确认') for it in job['items']])
            if not plan:save_inspection(p,st,out['items'])
            return out
        if job['spans']:render_picture(p,st,job['spans'])
        report=m.commit(p,st)
        if linked and not unsupported:
            try:br.reconcile(p,m.home(),m.commit)
            except Exception as exc:
                br.status(p,'blocked','本地已验收，剪映待写回 · '+str(exc)[:145])
                finish(p)
                raise
        return dict(receipt=report['review'],sync=finish(p))

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('action',choices=['context','plan','apply','check','inspect'])
    cli.add_argument('project',type=Path);cli.add_argument('batch',nargs='?',type=Path)
    args=cli.parse_args();p=args.project.resolve()
    if args.action=='context':
        st=m.read(p)
        out=dict(project=st['id'],rev=st['rev'],frameRate=st['video']['fps'],seconds=st['video']['n']/SR,
                 bound=(p/br.BIND).is_file(),video=visual(st),clips=[describe(c) for c in st['data']['clips']],tracks=st['data']['tracks'])
    elif args.action=='check':out=execute(p)
    else:
        if not args.batch:cli.error('缺少 JSON 修改单')
        data=read_json(args.batch)
        out=inspect(p,data) if args.action=='inspect' else execute(p,data,args.action=='plan')
    print(json.dumps(out,ensure_ascii=False,indent=2))

if __name__=='__main__':main()
