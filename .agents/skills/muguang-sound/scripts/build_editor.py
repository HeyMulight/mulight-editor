"""Rebuild only the embedded multitrack app, preserving the host's own navigation."""
from pathlib import Path
from multi import mount

def build(path):
    html=path.read_text('utf8')
    start='<script id="ml-new-project">'
    if html.count(start)!=1:
        raise ValueError('独立版入口不匹配')
    left,block=html.split(start)
    _,right=block.split('</script>',1)
    new=mount(left+right)
    path.write_text(new,encoding='utf8',newline='\n')

if __name__=='__main__':
    build(Path(__file__).resolve().parents[3]/'studio.html')
