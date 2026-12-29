"""MuLight 5.0. Verify the rendered transaction before publishing the revision."""
import json, re
import numpy as np
from picture import run, SR, pcm, visual
from draft import read_json, write_json
from bridge import require, revpath, filehash, signature, diff

def samples(path,a=None,b=None):
    trim='' if a is None else f'trim=start_frame={a}:end_frame={b},'
    raw=run('-i',path,'-an','-vf',trim+'scale=64:36:flags=area','-vsync',0,
            '-pix_fmt','rgb24','-f','rawvideo','pipe:1')
    return np.frombuffer(raw,'u1').reshape(-1,64*36*3)

def source_file(p,x):
    name=x['file']
    require(isinstance(name,str) and re.fullmatch(r'[^\\/:*?"<>|\x00-\x1f]{1,170}\.(mp4|mov|mkv|m4v)',name,re.I),'换镜仅使用工程内返修素材的本地视频')
    f=p/'返修素材'/name
    require(f.is_file() and f.resolve().parent==p.resolve()/'返修素材' and not f.is_symlink(),'返修素材缺失或路径异常')
    return f

def verify(p,tmp,st,report):
    job=st['review']
    base=revpath(p,job['base'])
    before=read_json(base/'工程.json')
    require(before['id']==st['id'] and st['rev']==before['rev']+1,'验收基准错误')
    a,b=signature(before),signature(st)
    changed=diff(a,b)
    require(changed==set(job['audio']) and all(b.get(k)==v for k,v in job['audio'].items()),'音频实际变更与修改单不符')
    require(report['rebuildMaxPCM']<=1.1 and report['peakDB']<0,'混音重建或峰值异常')
    oldmix=pcm(base/'混音.wav');newmix=pcm(tmp/'混音.wav')
    require(len(newmix)==len(oldmix)==st['video']['n'],'总时长变化')
    mask=np.zeros(len(newmix),dtype=bool)
    for key in changed:
        for group in (a,b):
            if key in group:mask[slice(*group[key][:2])]=True
    gain=read_json(base/'校验.json')['gain']
    peakchange=report['gain']/gain
    outside=0.
    for i in range(0,len(mask),SR*30):
        s=slice(i,i+SR*30);d=np.abs(oldmix[s].astype('f4')*peakchange-newmix[s])
        outside=max(outside,float(d[~mask[s]].max(initial=0)))
    require(outside<=max(1.1,.55*(1+peakchange)),'未指定的声音区间发生变化')
    media=p/'media'/visual(st)
    require(filehash(tmp/report['draft']/'Media'/'V1.mp4')==filehash(media),'输出主画面不一致')
    spans=job['spans']
    warnings=[]
    if spans:
        expected=samples(p/'media'/visual(before)).copy()
        require(len(expected)==st['video']['frames'],'原时间线帧数错误')
        for x in spans:
            path=source_file(p,x)
            require(x['sha']==filehash(path),'返修时素材已变动')
            lo,hi=x['a'],x['b']
            ref=samples(path,x['offset'],x['offset']+hi-lo)
            require(len(ref)==hi-lo,'换镜素材帧数不足')
            require(np.any(expected[lo:hi]!=ref),'换镜内容和原镜头一致，请重核来源')
            expected[lo:hi]=ref
        actual=samples(tmp/'预览.mp4')
        require(len(expected)==len(actual),'换镜后帧数不符')
        worst=max(float(np.abs(expected[i:i+150].astype('i2')-actual[i:i+150]).mean(axis=1).max()) for i in range(0,len(actual),150))
        require(worst<=6,'渲染结果与预期镜头偏差异常')
        dark=actual.mean(axis=1)<4
        for i in np.flatnonzero(dark & ~np.r_[False,dark[:-1]])[:10]:
            warnings.append('%.3fs 疑似黑场，请核对是否为设计'% (i/st['video']['fps']))
        picture=f"{len(actual)} 帧缩略图核对 · 最大单帧平均色差 {worst:.2f}/255"
    else:
        require(visual(st)==visual(before),'不应修改画面')
        picture='主画面文件哈希一致'
    seen={}
    for c in sorted(st['data']['clips'],key=lambda x:x['s']):
        if c['tr']!=2 or c['mute'] or not c['lab'].startswith('SFX'):continue
        at=(c['s']+c['mark'])/SR
        if at-seen.get(c['lab'],-100)<3:warnings.append(f"{at:.3f}s · {c['lab']} 三秒内重复，请试听")
        seen[c['lab']]=at
    receipt=dict(project=st['id'],base=job['base'],rev=st['rev'],items=job['items'],picture=picture,
        audio=f"分轨重建误差 {report['rebuildMaxPCM']:.3f} PCM · 峰值 {report['peakDB']:.2f} dBFS",
        extra=f"未指定区间误差 {outside:.3f} PCM · 母线增益比 {peakchange:.5f}",warnings=warnings)
    report['review']=receipt
    write_json(tmp/'校验.json',report)
    write_json(tmp/'返修验收.json',receipt)
    (tmp/'返修验收.txt').write_text(plain(receipt),encoding='utf-8-sig')

def plain(r):
    lines=[f"沐光剪辑台   R{r['base']} → R{r['rev']}   本地验收",r['picture'],r['audio'],r['extra']]
    for item in r['items']:
        lines+=['',item['id']+'  '+item['status']+'  '+item['text'],*item['proof']]
    return '\n'.join([*lines,'',*r['warnings'],'技术验收与剪映写回分开记录。审美及事实需单独确认。'])
