"""Build Windows x64 self-extracting backup from the offline ZIP + desktop ZIP."""
from pathlib import Path
import hashlib, sys, zipfile, subprocess, tempfile, os
import numpy as np
here=Path(__file__).resolve().parent

def encode(data):
    if data[:4]!=b'RIFF' or data[36:40]!=b'data' or data[20:24]!=b'\x01\x00\x02\x00' or data[34:36]!=b'\x10\x00':
        return 'raw',data
    size=int.from_bytes(data[40:44],'little')
    v=np.frombuffer(data,dtype='<i2',count=size//2,offset=44).reshape(-1,2)
    channels=[v[:,0]]
    if not np.array_equal(v[:,0],v[:,1]):
        channels.append(v[:,1]-v[:,0])
    def delta(plane):
        return np.diff(plane,prepend=np.zeros(1,dtype='<i2')).astype('<i2').view('u1').reshape(-1,2).T.tobytes()
    return str(len(channels)),data[:44]+b''.join(map(delta,channels))+data[44+size:]

def build(full,out):
    with tempfile.TemporaryDirectory(dir=out.parent) as temp:
        archive=Path(temp)/'payload.zip'
        lines=[]
        with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
            for file,root in [(full,False),(here.parent/'downloads/Mulight-6.1-Windows-x64.zip',True)]:
                with zipfile.ZipFile(file) as src:
                    for name in src.namelist():
                        if name.endswith('/'):continue
                        n=name if root else name.split('/',1)[1]
                        if not root and not n.startswith('.agents/') and n not in ['install.py','先读我.txt']:continue
                        data=src.read(name)
                        kind,delta=encode(data) if n.endswith('.wav') else ('raw',data)
                        lines.append(kind+'\t'+hashlib.sha256(data).hexdigest()+'\t'+n)
                        z.writestr(n,delta)
            z.writestr('files.tsv','\n'.join(lines))
        print('Contents',len(lines),archive.stat().st_size,flush=True)
        assert sum(x.endswith('.wav') for x in lines)==600 and archive.stat().st_size<104700000
        csc=Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
        subprocess.run([str(csc),'/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001','/r:Microsoft.CSharp.dll','/r:System.IO.Compression.dll','/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/win32icon:'+str(here/'mulight.ico'),'/out:'+str(out),'/resource:'+str(archive)+',payload.zip',str(here/'Setup.cs')],check=True)
        print(out.name,hashlib.sha256(out.read_bytes()).hexdigest())
if __name__=='__main__':
    build(Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve())
